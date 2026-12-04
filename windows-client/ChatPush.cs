using System.Text.Json;
using System.Windows;

namespace Imgo.Desktop;

public partial class MainWindow
{
    private readonly HashSet<(AccountSession Session, string ConversationId)> pendingReadReceipts = [];

    private void ReceiveChatEvent(AccountSession session, string type, JsonElement packet)
    {
        _ = Dispatcher.InvokeAsync(() =>
        {
            if (!accounts.Contains(session) || session.Expired || session.SigningOut) return;
            if (type == "readAll")
            {
                if (visibleAccount == session && visibleConversation is { Group: 0 } conversation &&
                    conversation.Id == ImgoApi.Field(packet, "toContactId"))
                    RenderMessages(visibleMessages.Select(message => message.IsMine && message.Receipt == "未读"
                        ? message with { Receipt = "已读" } : message).ToList(), false);
                return;
            }
            ApplyChatMessage(session, packet);
        });
    }

    private void ApplyChatMessage(AccountSession session, JsonElement packet)
    {
        if (!accounts.Contains(session) || session.Expired || session.SigningOut) return;
        var id = ImgoApi.Number(packet, "msg_id");
        var conversationId = ImgoApi.Field(packet, "toContactId");
        var index = session.Conversations.FindIndex(conversation => conversation.Id == conversationId);
        if (id <= 0 || index < 0)
        {
            // The contact may have been added elsewhere, or an older server may omit the payload.
            session.Invalidate();
            return;
        }

        var contact = session.Conversations[index];
        if (!session.RememberMessage(id)) return;
        var message = ReadChatMessage(packet, session, contact.Group);
        var isCurrent = visibleAccount == session && visibleConversation?.Id == contact.Id;
        var isReading = isCurrent && IsActive && WindowState != WindowState.Minimized &&
            !IsDirectoryVisible && LoginPanel.Visibility != Visibility.Visible;
        var alreadySynced = contact.SyncedMessageId >= id;
        var newer = id > contact.LastMessageId;
        var existingMessage = isCurrent && visibleMessages.Any(item => item.Id == id);

        if (isCurrent && !existingMessage &&
            (!alreadySynced || messageRevision < 0 || visibleMessages.Count == 0 || id >= visibleMessages[0].Id))
        {
            var followLatest = IsAtBottom();
            RenderMessages(visibleMessages.Append(message).OrderBy(item => item.Id).ToList(), followLatest);
        }

        if (!alreadySynced)
        {
            var mentions = ImgoApi.Property(packet, "at");
            var mentioned = !message.IsMine && mentions.ValueKind == JsonValueKind.Array &&
                mentions.EnumerateArray().Any(user => user.ToString() == "0" || user.ToString() == session.UserId.ToString());
            session.Conversations[index] = contact with
            {
                LastMessageId = Math.Max(id, contact.LastMessageId),
                Preview = newer ? ImgoApi.MessageText(packet, "content") : contact.Preview,
                Timestamp = newer ? message.Timestamp : contact.Timestamp,
                Mentioned = contact.Mentioned || mentioned,
                Unread = isReading && !message.IsMine ? 0 :
                    !message.IsMine && !existingMessage ? contact.Unread + 1 : contact.Unread
            };
            session.Conversations = session.Conversations.OrderByDescending(item => item.Pinned)
                .ThenByDescending(item => item.Timestamp).ThenByDescending(item => item.LastMessageId).ToList();
            session.UpdateUnread();
            if (visibleAccount == session) ApplyContacts(session);
            else UpdateButtons();
        }

        if (isReading && !message.IsMine && (!alreadySynced || contact.HasUnread))
            _ = SendReadReceiptAsync(session, contact.Id, contact.Group);
    }

    private async Task SendReadReceiptAsync(AccountSession session, string conversationId, long group)
    {
        var key = (session, conversationId);
        if (!pendingReadReceipts.Add(key)) return;
        try
        {
            long revision;
            do
            {
                revision = session.PushRevision;
                await session.PostAsync("/enterprise/im/setmsgisread", new { toContactId = conversationId, is_group = group });
            }
            while (session.PushRevision != revision && visibleAccount == session &&
                visibleConversation?.Id == conversationId && IsActive && WindowState != WindowState.Minimized &&
                !IsDirectoryVisible && LoginPanel.Visibility != Visibility.Visible);
        }
        catch (Exception error) when (IsRequestFailure(error))
        {
            if (error is ApiException { SessionExpired: true }) session.Expire();
            else session.Invalidate();
        }
        finally { pendingReadReceipts.Remove(key); }
    }
}
