using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Imgo.Desktop;

internal sealed class ApiException(string message, long code) : Exception(message)
{
    public long Code => code;
    public bool SessionExpired => code is -1 or 401;
}

internal static class ImgoApi
{
    private static readonly HttpClient Http = new(new HttpClientHandler
    {
        UseCookies = false,
        AllowAutoRedirect = false
    }) { Timeout = TimeSpan.FromSeconds(15) };

    public static Uri ServerUri(string value)
    {
        if (!Uri.TryCreate(value.Trim(), UriKind.Absolute, out var uri) ||
            (uri.Scheme != "https" && !(uri.Scheme == "http" && uri.IsLoopback)) ||
            uri.UserInfo.Length > 0 || uri.AbsolutePath != "/" || uri.Query.Length > 0 || uri.Fragment.Length > 0)
            throw new ArgumentException("请输入 HTTPS 服务地址。本机调试可用 http://127.0.0.1:8088。");
        return uri;
    }

    public static async Task<JsonElement> PostAsync(
        Uri server, string path, object payload, string? token, CancellationToken cancellationToken) =>
        (await PostPageAsync(server, path, payload, token, cancellationToken)).Data;

    public static async Task<ApiPage> PostPageAsync(
        Uri server, string path, object payload, string? token, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(server, path))
        {
            Content = JsonContent.Create(payload)
        };
        if (token is not null)
            request.Headers.TryAddWithoutValidation("Authorization", token);

        using var response = await Http.SendAsync(request, cancellationToken);
        return await ReadPageAsync(response, cancellationToken);
    }

    public static async Task UploadChatAttachmentAsync(Uri server, string token, string path,
        Conversation conversation, string id, CancellationToken cancellationToken, string? type = null,
        bool preserveOriginal = false)
    {
        var result = await UploadAsync(server, token, path, "uploadfile", cancellationToken, new
        {
            toContactId = conversation.Id,
            is_group = conversation.Group,
            id,
            type,
            fileName = Path.GetFileName(path)
        }, mediaKind: type, preserveOriginal: preserveOriginal);
        if (Field(result, "id") != id || Number(result, "file_id") <= 0)
            throw new ApiException("服务器未确认附件消息，请检查会话后再试。", 0);
    }

    public static async Task<JsonElement> UploadAsync(Uri server, string token, string path, string action,
        CancellationToken cancellationToken, object? message = null, string? mediaKind = null, bool preserveOriginal = false)
    {
        using var transfer = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        transfer.CancelAfter(TimeSpan.FromMinutes(30));
        using var preparedMedia = preserveOriginal
            ? new UploadMedia(path, Path.GetFileName(path))
            : await UploadMedia.PrepareAsync(path, mediaKind ?? (action == "uploadavatar" ? "avatar" : null), transfer.Token);
        await using var file = File.OpenRead(preparedMedia.Path);
        if (file.Length == 0) throw new IOException("无法上传空文件。");

        var fileName = preparedMedia.FileName;
        if (message is not null && preparedMedia.Optimized)
        {
            var fields = System.Text.Json.Nodes.JsonNode.Parse(JsonSerializer.Serialize(message))!.AsObject();
            fields["fileName"] = fileName;
            fields["fileSize"] = file.Length;
            message = fields;
        }

        var direct = await TryDirectUploadAsync(server, token, file, fileName, action, message, mediaKind, transfer.Token);
        if (direct is { } completed) return completed;

        using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(server, $"/common/upload/{action}"));
        request.Headers.TryAddWithoutValidation("Authorization", token);
        using var multipart = new MultipartFormDataContent();
        request.Content = multipart;
        // The direct-upload form owns its stream and may already have consumed it.
        await using var fallbackFile = File.OpenRead(preparedMedia.Path);
        var content = new StreamContent(fallbackFile);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        multipart.Add(content, "file", fileName);
        if (message is not null) multipart.Add(new StringContent(JsonSerializer.Serialize(message)), "message");
        using var response = await TransferHttp.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, transfer.Token);
        return (await ReadPageAsync(response, transfer.Token)).Data;
    }

    private static async Task<JsonElement?> TryDirectUploadAsync(Uri server, string token, Stream file,
        string fileName, string action, object? message, string? mediaKind, CancellationToken cancellationToken)
    {
        JsonElement prepared;
        try
        {
            prepared = await PostAsync(server, "/common/upload/prepareDirect", new
            {
                uploadAction = action, fileName, fileSize = file.Length,
                ext = Path.GetExtension(fileName).TrimStart('.').ToLowerInvariant(),
                messageType = mediaKind, voice = mediaKind == "voice" ? 1 : 0
            }, token, cancellationToken);
        }
        catch (ApiException error) when (error.Code is 404 or 409 or 410)
        {
            return null;
        }

        var ticket = Field(prepared, "ticket");
        var fields = Property(prepared, "fields");
        if (Field(prepared, "provider") != "aliyun" || Number(prepared, "protocol") != 1 ||
            Field(prepared, "method") != "POST" || ticket.Length == 0 || fields.ValueKind != JsonValueKind.Object ||
            !Uri.TryCreate(Field(prepared, "url"), UriKind.Absolute, out var target) ||
            target.Scheme != Uri.UriSchemeHttps || target.UserInfo.Length > 0)
            throw new IOException("OSS 上传凭证格式无效。");

        using (var form = BuildOssUploadForm(fields, file, fileName))
        {
            using var response = await TransferHttp.PostAsync(target, form, cancellationToken);
            // An explicit bad request rejects the POST before the chat message is confirmed.
            if (response.StatusCode == HttpStatusCode.BadRequest) return null;
            if (!response.IsSuccessStatusCode)
                throw new IOException($"OSS 上传失败（HTTP {(int)response.StatusCode}）。");
        }

        // The object was uploaded. Retry confirmation with the same ticket without sending the file again.
        for (var attempt = 0; ; attempt++)
        {
            try
            {
                using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(server, "/common/upload/completeDirect"))
                {
                    Content = JsonContent.Create(new { ticket, message })
                };
                request.Headers.TryAddWithoutValidation("Authorization", token);
                using var response = await TransferHttp.SendAsync(request, cancellationToken);
                return (await ReadPageAsync(response, cancellationToken)).Data;
            }
            catch (ApiException error) when (attempt == 0 && error.Code == 409 &&
                error.Message.Contains("OSS 文件尚未上传完成", StringComparison.Ordinal))
            {
                await Task.Delay(700, cancellationToken);
            }
        }
    }

    private static MultipartFormDataContent BuildOssUploadForm(JsonElement fields, Stream file, string fileName)
    {
        foreach (var field in fields.EnumerateObject())
            if (field.Value.ValueKind != JsonValueKind.String)
                throw new IOException("OSS 上传表单格式无效。");

        var boundary = "----IMGO" + Guid.NewGuid().ToString("N");
        var form = new MultipartFormDataContent(boundary);
        form.Headers.ContentType!.Parameters.Single().Value = boundary;
        foreach (var field in fields.EnumerateObject())
        {
            var part = new StringContent(field.Value.GetString()!);
            part.Headers.ContentType = null;
            part.Headers.ContentDisposition = new ContentDispositionHeaderValue("form-data") { Name = $"\"{field.Name}\"" };
            form.Add(part);
        }

        // OSS stores the ticket's object key. The original display name comes from prepareDirect.
        var filePart = new StreamContent(file);
        filePart.Headers.ContentDisposition = new ContentDispositionHeaderValue("form-data")
        {
            Name = "\"file\"",
            FileName = $"\"upload{Path.GetExtension(fileName)}\""
        };
        var mime = Field(fields, "Content-Type");
        filePart.Headers.ContentType = MediaTypeHeaderValue.TryParse(mime, out var parsed)
            ? parsed : new MediaTypeHeaderValue("application/octet-stream");
        form.Add(filePart);
        return form;
    }

    public static async Task CopyAttachmentAsync(Uri server, string token, string location, Stream output,
        long? maxBytes, CancellationToken cancellationToken)
    {
        if (!Uri.TryCreate(server, location, out var target) || target.UserInfo.Length > 0 || !SameOrigin(server, target) ||
            !(target.AbsolutePath.StartsWith("/filedown/", StringComparison.Ordinal) ||
              target.AbsolutePath.StartsWith("/storage/", StringComparison.Ordinal) ||
              target.AbsolutePath.StartsWith("/avatar/", StringComparison.Ordinal)))
            throw new IOException("附件地址无效。");

        using var transfer = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        transfer.CancelAfter(TimeSpan.FromMinutes(5));
        for (var attempt = 0; attempt < 3; attempt++)
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, target);
            if (SameOrigin(server, target)) request.Headers.TryAddWithoutValidation("Authorization", token);
            using var response = await TransferHttp.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, transfer.Token);
            if ((int)response.StatusCode is 301 or 302 or 303 or 307 or 308)
            {
                if (response.Headers.Location is not { } redirect || !Uri.TryCreate(target, redirect, out var next) ||
                    next.UserInfo.Length > 0 || (next.Scheme != "https" && !SameOrigin(server, next)))
                    throw new IOException("附件下载地址无效。");
                target = next;
                continue;
            }

            if (response.StatusCode == HttpStatusCode.Unauthorized && SameOrigin(server, target))
                throw new ApiException("登录已失效，请重新登录。", 401);
            if (!response.IsSuccessStatusCode)
                throw new IOException(response.StatusCode == HttpStatusCode.Forbidden ? "没有权限下载附件。" :
                    $"下载附件失败（HTTP {(int)response.StatusCode}）。");
            await using var input = await response.Content.ReadAsStreamAsync(transfer.Token);
            if (maxBytes is not { } limit)
            {
                await input.CopyToAsync(output, transfer.Token);
                return;
            }
            if (response.Content.Headers.ContentLength > limit)
                throw new IOException("附件超过预览大小限制，请先保存到本地查看。");
            var buffer = new byte[81920];
            long written = 0;
            while (true)
            {
                var count = await input.ReadAsync(buffer, transfer.Token);
                if (count == 0) return;
                written += count;
                if (written > limit) throw new IOException("附件超过预览大小限制，请先保存到本地查看。");
                await output.WriteAsync(buffer.AsMemory(0, count), transfer.Token);
            }
        }
        throw new IOException("附件下载跳转次数过多。");
    }

    private static bool SameOrigin(Uri server, Uri target) =>
        Uri.Compare(server, target, UriComponents.SchemeAndServer, UriFormat.SafeUnescaped, StringComparison.OrdinalIgnoreCase) == 0;

    private static readonly HttpClient TransferHttp = new(new HttpClientHandler
    {
        UseCookies = false,
        AllowAutoRedirect = false
    }) { Timeout = Timeout.InfiniteTimeSpan };

    private static async Task<ApiPage> ReadPageAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        if (!response.IsSuccessStatusCode)
            throw new ApiException($"服务返回 HTTP {(int)response.StatusCode}，请确认 API 地址。", (int)response.StatusCode);

        try
        {
            using var document = await JsonDocument.ParseAsync(
                await response.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
            var root = document.RootElement;
            var code = Number(root, "code", int.MinValue);
            if (code != 0)
            {
                var message = Field(root, "msg");
                throw new ApiException(message.Length == 0 ? "服务返回了异常结果。" : message, code);
            }
            return new ApiPage(root.GetProperty("data").Clone(), Number(root, "count"));
        }
        catch (Exception exception) when (exception is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            throw new ApiException("服务返回格式异常，请确认填写的是 IMGO API 地址。", 0);
        }
    }

    public static Uri? AvatarUri(Uri server, string value)
    {
        if (value.Length == 0 || !Uri.TryCreate(server, value, out var target) || !SameOrigin(server, target) ||
            target.UserInfo.Length > 0) return null;
        return target.AbsolutePath.StartsWith("/avatar/", StringComparison.Ordinal) ||
            target.AbsolutePath.StartsWith("/storage/avatar/", StringComparison.Ordinal) ||
            target.AbsolutePath.StartsWith("/storage/image/", StringComparison.Ordinal) ? target : null;
    }

    public static string ThumbnailPath(Uri server, string value, bool avatar = false)
    {
        if (value.Length == 0 || !Uri.TryCreate(server, value, out var target) ||
            !SameOrigin(server, target) || target.UserInfo.Length > 0) return "";

        var path = target.AbsolutePath;
        if (avatar && path.StartsWith("/avatar/group-", StringComparison.Ordinal))
            return target.PathAndQuery;
        if (!path.StartsWith("/storage/image/", StringComparison.Ordinal) &&
            !path.StartsWith("/storage/avatar/", StringComparison.Ordinal) &&
            !path.StartsWith("/storage/cover/", StringComparison.Ordinal)) return "";
        var extension = Path.GetExtension(path).ToLowerInvariant();
        if (extension is not (".jpg" or ".jpeg" or ".png" or ".webp" or ".gif" or ".bmp" or ".ico")) return "";
        if (extension is ".gif" or ".bmp" or ".ico") return target.PathAndQuery;

        var query = target.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries);
        if (query.Any(part => part.StartsWith("x-oss-signature=", StringComparison.OrdinalIgnoreCase))) return target.PathAndQuery;
        var parameters = query.Where(part => !part.StartsWith("thumb=", StringComparison.OrdinalIgnoreCase));
        return path + "?" + string.Join("&", parameters.Append(avatar ? "thumb=avatar" : "thumb=chat"));
    }

    public static string OriginalThumbnailPath(string source)
    {
        var separator = source.IndexOf('?');
        if (separator < 0 || !source.StartsWith("/storage/", StringComparison.Ordinal)) return source;
        var parameters = source[(separator + 1)..].Split('&')
            .Where(part => part is not ("thumb=avatar" or "thumb=chat")).ToArray();
        return parameters.Length == 0 ? source[..separator] : source[..(separator + 1)] + string.Join("&", parameters);
    }

    public static JsonElement Property(JsonElement value, string key) =>
        value.ValueKind == JsonValueKind.Object && value.TryGetProperty(key, out var property) ? property : default;

    public static string Field(JsonElement value, string key)
    {
        var property = Property(value, key);
        return property.ValueKind switch
        {
            JsonValueKind.String => property.GetString() ?? "",
            JsonValueKind.Number => property.GetRawText(),
            _ => ""
        };
    }

    public static long Number(JsonElement value, string key, long fallback = 0) =>
        long.TryParse(Field(value, key), NumberStyles.Integer, CultureInfo.InvariantCulture, out var number)
            ? number : fallback;

    private static readonly Regex ChatMarkup = new(
        """<(?<close>/)?(?<tag>p|div|br|span|b|strong|i|em|u|s|strike|del|ins|a|code|pre|blockquote|ul|ol|li|h[1-6]|font|small|sub|sup|hr)(?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?/?>""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.NonBacktracking);

    public static string MessageText(JsonElement data, string field) => Field(data, "type") switch
    {
        "image" => "[图片]",
        "voice" => "[语音]",
        "video" => "[视频]",
        "file" => "[文件]",
        "webrtc" => Field(data, field) is { Length: > 0 } result ? result : "[通话]",
        "text" or "" => PlainChatText(Field(data, field)),
        _ => Field(data, field)
    };

    private static readonly Regex ChatEmojiImage = new(
        """<img\b(?:[^<>"']|"[^"]*"|'[^']*')*>|&lt;img\b[^<>]*?&gt;""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.NonBacktracking);

    private static readonly Regex ChatEmojiSource = new(
        """\s+src\s*=\s*(?:"(?<url>[^"]+)"|'(?<url>[^']+)')""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.NonBacktracking);

    private static readonly Regex ChatEmojiPath = new(
        """/emoji/twitter/(?<code>[0-9a-f]{2,6}(?:-[0-9a-f]{2,6}){0,15})\.png(?:[?#].*)?\z""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.NonBacktracking);

    private static string DecodeChatEmoji(Match image)
    {
        var markup = image.Value.StartsWith('<') ? image.Value : WebUtility.HtmlDecode(image.Value);
        var source = ChatEmojiSource.Match(markup);
        var code = ChatEmojiPath.Match(source.Groups["url"].Value);
        if (!code.Success) return image.Value;

        var emoji = new System.Text.StringBuilder();
        foreach (var part in code.Groups["code"].Value.Split('-'))
        {
            if (!int.TryParse(part, NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture, out var scalar) ||
                !System.Text.Rune.TryCreate(scalar, out var rune) || System.Text.Rune.IsControl(rune))
                return image.Value;

            emoji.Append(rune.ToString());
        }
        return emoji.ToString();
    }

    private static string PlainChatText(string value)
    {
        // Decode after removing markup so escaped tags typed by the sender stay literal.
        var text = ChatMarkup.Replace(ChatEmojiImage.Replace(value, DecodeChatEmoji), match =>
        {
            var tag = match.Groups["tag"].Value.ToLowerInvariant();
            return tag is "br" or "hr" ||
                (match.Groups["close"].Success && tag is "p" or "div" or "li" or "pre" or "blockquote"
                    or "h1" or "h2" or "h3" or "h4" or "h5" or "h6")
                ? "\n" : "";
        });
        return WebUtility.HtmlDecode(text == value ? value : text.TrimEnd('\n'));
    }
}

internal sealed record Conversation(string Id, string Name, long Group, long Unread, string Preview,
    string Account = "", long Timestamp = 0, bool Mentioned = false, bool Pinned = false, bool Muted = false, long Role = 0, bool ManagerCanInvite = false, Uri? Avatar = null, bool Online = false, long LastMessageId = 0, long SyncedMessageId = 0)
{
    public string SingleLinePreview => Preview.ReplaceLineEndings(" ");
    public string Kind => Group switch { 1 => "群聊", 2 => "系统公告", 3 => "文件助手", _ => "私聊" };
    public string Badge => Unread > 99 ? "99+" : Unread > 0 ? Unread.ToString() : "";
    public bool HasUnread => Unread > 0;
    public string Initial => Name.Length > 0 ? StringInfo.GetNextTextElement(Name) : "?";
    public string LastTime
    {
        get
        {
            if (Timestamp is <= 0 or > 253402300799999) return "";
            var date = DateTimeOffset.FromUnixTimeMilliseconds(Timestamp).ToLocalTime();
            return date.ToString(date.Date == DateTime.Today ? "HH:mm" : "MM-dd");
        }
    }
}

internal sealed record ChatMessage(long Id, string Sender, string Time, string Body, bool IsMine, string Receipt = "", string Type = "text", string FileName = "", string Download = "", long ParentId = 0, string Quote = "", long FileId = 0, string Poster = "",
    long SenderId = 0, long Timestamp = 0, Uri? Avatar = null, string AvatarInitial = "",
    string TimeDivider = "", bool ShowAvatar = false, bool ShowSender = false, string ImageThumbnail = "")
{
    public bool HasAttachment => Download.Length > 0;
    public bool IsImage => Type == "image";
    public string Thumbnail => IsImage ? ImageThumbnail : Type == "video" ? Poster : "";
    public bool HasThumbnail => Thumbnail.Length > 0;
    public bool IsPlayable => Type is "voice" or "video";
    public bool HasQuote => Quote.Length > 0;
    public string AttachmentLabel => FileName.Length > 0 ? FileName : "附件";
}

internal sealed record ApiPage(JsonElement Data, long Count);
