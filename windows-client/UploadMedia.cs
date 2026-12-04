using System.Buffers.Binary;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Imgo.Desktop;

internal sealed class UploadMedia(string path, string fileName, bool optimized = false) : IDisposable
{
    private const long MiB = 1024 * 1024;
    private static readonly SemaphoreSlim VideoSlot = new(1, 1);

    public string Path { get; } = path;
    public string FileName { get; } = fileName;
    public bool Optimized { get; } = optimized;

    public static async Task<UploadMedia> PrepareAsync(string source, string? kind, CancellationToken cancellationToken)
    {
        var original = new UploadMedia(source, System.IO.Path.GetFileName(source));
        var extension = System.IO.Path.GetExtension(source).ToLowerInvariant();
        var size = new FileInfo(source).Length;
        string? temporary = null;
        try
        {
            if ((kind is null or "avatar" or "image") && (extension is ".jpg" or ".jpeg" or ".png") &&
                size >= (kind == "avatar" ? 24 : 256) * 1024 && size <= 50 * MiB)
            {
                temporary = Temporary(extension);
                var output = temporary;
                if (await Task.Run(() => ResizeImage(source, output, extension, kind == "avatar"), cancellationToken) &&
                    new FileInfo(temporary).Length < size * 0.9)
                    return TakeTemporary(original.FileName);
            }
            else if ((kind is null or "video") && (extension is ".mp4" or ".mov" or ".webm" or ".m4v") &&
                     size >= 4 * MiB && size <= 150 * MiB && VideoSlot.Wait(0))
            {
                try
                {
                    var ffmpeg = LocalEncoder("IMGO_CLIENT_FFMPEG");
                    var ffprobe = LocalEncoder("IMGO_CLIENT_FFPROBE");
                    if (ffmpeg is null || ffprobe is null) return original;

                    var probe = await RunAsync(ffprobe, ["-v", "error", "-show_entries", "format=duration",
                        "-of", "default=noprint_wrappers=1:nokey=1", source], TimeSpan.FromSeconds(5), cancellationToken);
                    if (!double.TryParse(probe, NumberStyles.Float, CultureInfo.InvariantCulture, out var duration) ||
                        !double.IsFinite(duration) || duration <= 0 || duration > 180.1 || size * 8 / duration < 1_900_000)
                        return original;

                    temporary = Temporary(".mp4");
                    await RunAsync(ffmpeg, ["-nostdin", "-v", "error", "-i", source, "-map", "0:v:0", "-map", "0:a?",
                        "-vf", "scale=w='min(iw,if(gte(iw,ih),1280,720))':h='min(ih,if(gte(iw,ih),720,1280))':force_original_aspect_ratio=decrease:force_divisible_by=2",
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "fast", "-b:v", "1450k",
                        "-c:a", "aac", "-movflags", "+faststart", temporary],
                        TimeSpan.FromSeconds(Math.Clamp(duration * 0.5, 12, 60)), cancellationToken);
                    var bytes = new FileInfo(temporary).Length;
                    if (bytes > 0 && bytes < size * 0.85)
                        return TakeTemporary(System.IO.Path.ChangeExtension(original.FileName, ".mp4"));
                }
                finally { VideoSlot.Release(); }
            }
            return original;
        }
        catch (Exception error) when (!cancellationToken.IsCancellationRequested &&
            (error is IOException or UnauthorizedAccessException or NotSupportedException or FormatException or
                ArgumentException or InvalidOperationException or OperationCanceledException or System.ComponentModel.Win32Exception))
        {
            return original;
        }
        finally { Delete(temporary); }

        UploadMedia TakeTemporary(string name)
        {
            var result = new UploadMedia(temporary!, name, true);
            temporary = null;
            return result;
        }
    }

    private static bool ResizeImage(string source, string output, string extension, bool avatar)
    {
        using var input = File.OpenRead(source);
        if (extension == ".png")
        {
            Span<byte> chunk = stackalloc byte[8];
            input.Position = 8;
            while (input.Position + chunk.Length <= input.Length)
            {
                input.ReadExactly(chunk);
                var type = BinaryPrimitives.ReadUInt32BigEndian(chunk[4..]);
                if (type == 0x6163544c) return false; // APNG animation control.
                if (type == 0x49444154) break;
                var length = BinaryPrimitives.ReadUInt32BigEndian(chunk);
                if (length + 4L > input.Length - input.Position) return false;
                input.Position += length + 4L;
            }
            input.Position = 0;
        }

        var decoder = BitmapDecoder.Create(input, BitmapCreateOptions.DelayCreation, BitmapCacheOption.OnDemand);
        var frame = decoder.Frames[0];
        if ((long)frame.PixelWidth * frame.PixelHeight > 40_000_000) return false;
        var scale = Math.Min(1, (avatar ? 256d : 1600d) / Math.Max(frame.PixelWidth, frame.PixelHeight));
        BitmapSource image = scale < 1 ? new TransformedBitmap(frame, new ScaleTransform(scale, scale)) : frame;
        BitmapEncoder encoder = extension == ".png"
            ? new PngBitmapEncoder() : new JpegBitmapEncoder { QualityLevel = avatar ? 82 : 80 };
        encoder.Frames.Add(BitmapFrame.Create(image));
        using var stream = File.Create(output);
        encoder.Save(stream);
        return true;
    }

    private static string? LocalEncoder(string variable)
    {
        var value = Environment.GetEnvironmentVariable(variable);
        return value is not null && System.IO.Path.IsPathFullyQualified(value) && File.Exists(value) ? value : null;
    }

    private static async Task<string> RunAsync(string executable, string[] arguments, TimeSpan timeout, CancellationToken cancellationToken)
    {
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        deadline.CancelAfter(timeout);
        var start = new ProcessStartInfo(executable)
        {
            UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true
        };
        foreach (var argument in arguments) start.ArgumentList.Add(argument);
        using var process = Process.Start(start) ?? throw new IOException("无法启动媒体编码器。");
        var stdout = process.StandardOutput.ReadToEndAsync(deadline.Token);
        var stderr = process.StandardError.ReadToEndAsync(deadline.Token);
        try
        {
            await Task.WhenAll(process.WaitForExitAsync(deadline.Token), stdout, stderr);
            if (process.ExitCode != 0) throw new IOException("媒体编码失败。");
            return await stdout;
        }
        finally
        {
            if (!process.HasExited) process.Kill(entireProcessTree: true);
        }
    }

    private static string Temporary(string extension) =>
        System.IO.Path.Combine(System.IO.Path.GetTempPath(), $"imgo-upload-{Guid.NewGuid():N}{extension}");

    public void Dispose()
    {
        if (Optimized) Delete(Path);
    }

    private static void Delete(string? path)
    {
        if (path is null) return;
        try { File.Delete(path); }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException) { }
    }
}
