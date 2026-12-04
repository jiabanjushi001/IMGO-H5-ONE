using System.Globalization;
using System.IO;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Data;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Imgo.Desktop;

public partial class AdminWorkspace
{
    private const string WalletEndpoint = "/manage/wallet/";

    private static bool CanManageMemberFunds(AccountSession session, JsonElement member)
    {
        var userId = ImgoApi.Number(member, "user_id");
        return userId > 0 && (session.IsSuperAdmin || session.IsAgent && session.UserId != userId);
    }

    private async void OpenMemberFinance(object sender, RoutedEventArgs e)
    {
        if (mutating || page?.Title != "成员管理" || account is not { Expired: false } session ||
            sender is not Button { Tag: string operation, DataContext: AdminRow row } ||
            !CanManageMemberFunds(session, row.Data)) return;

        var member = row.Data;
        var userId = ImgoApi.Number(member, "user_id");
        var username = ImgoApi.Field(member, "account");
        var recharge = operation == "recharge";
        var debit = operation == "debit";
        var label = recharge ? "充值" : debit ? "扣款" : "提现";
        var action = recharge ? "确认充值并到账" : debit ? "确认直接扣款" : "确认提现并冻结";
        var title = $"{label} · {username}（ID {userId}）";
        var (dialog, body, buttons) = FinanceDialog(title, 700);
        var balanceText = FinanceText("正在读取钱包余额…");
        var refresh = new Button { Content = "刷新余额和记录", Margin = new Thickness(0) };
        var balanceBar = new DockPanel { Margin = new Thickness(0, 0, 0, 8) };
        DockPanel.SetDock(refresh, Dock.Right);
        balanceBar.Children.Add(refresh);
        balanceBar.Children.Add(balanceText);
        body.Children.Add(balanceBar);

        var amount = Input("", 12);
        var note = Input("", 500, true);
        note.MinHeight = 58;
        var bonusMode = new ComboBox { ItemsSource = new[] { "不赠送", "百分比", "固定金额" }, SelectedIndex = 0 };
        var bonus = Input("", 12);
        var bonusField = new StackPanel();
        var bonusLabel = FinanceText("赠送金额");
        bonusField.Children.Add(bonusLabel);
        bonusField.Children.Add(bonus);
        AddFinanceField(body, label + "金额（元）", amount);
        if (recharge)
        {
            AddFinanceField(body, "赠送方式", bonusMode);
            bonusField.Margin = new Thickness(0, 8, 0, 0);
            body.Children.Add(bonusField);
        }
        AddFinanceField(body, recharge || debit ? label + "原因（至少 2 字）" : "备注（选填）", note);
        var preview = FinanceText("");
        preview.Margin = new Thickness(0, 10, 0, 6);
        body.Children.Add(preview);
        var error = FinanceError();
        body.Children.Add(error);

        var recharges = AddFinanceHistory(body, "最近充值订单",
            C("订单号", "order_id", "rechargeId"), C("本金", "amount_cents", "money"),
            C("赠送", "bonus_cents", "money"), C("合计", "total_cents", "money"), C("备注", "note"),
            C("时间", "created_at", "date"));
        var withdrawals = AddFinanceHistory(body, "最近提现订单",
            C("订单号", "withdrawal_id", "withdrawalId"), C("金额", "amount_cents", "money"),
            C("状态", "status", "withdrawal"), C("时间", "created_at", "date"));
        var entries = AddFinanceHistory(body, "最近余额账变",
            C("类型", "event", "event"), C("可用变化", "available_delta", "delta"),
            C("冻结变化", "pending_delta", "delta"), C("备注", "note"), C("时间", "created_at", "date"));

        var close = new Button { Content = "关闭", IsCancel = true };
        var submit = FinanceButton(action);
        buttons.Children.Add(close);
        buttons.Children.Add(submit);
        var busy = false;
        var changed = false;
        JsonElement balance = default;
        var requestIds = new Dictionary<(string Amount, string Note, string Mode, string Bonus), string>();
        dialog.Closing += (_, args) => args.Cancel = busy;

        long BonusCents(long principal)
        {
            var value = ParseFinanceAmount(bonus.Text, bonusMode.SelectedIndex == 1 ? 4 : 9);
            return bonusMode.SelectedIndex switch
            {
                1 when value is > 0 and <= 100_000 => (principal * value + 5_000) / 10_000,
                2 => value,
                _ => 0
            };
        }

        void UpdatePreview()
        {
            bonusField.Visibility = bonusMode.SelectedIndex > 0 ? Visibility.Visible : Visibility.Collapsed;
            bonusLabel.Text = bonusMode.SelectedIndex == 1 ? "赠送百分比（最多 1000%）" : "赠送金额（元）";
            var cents = ParseFinanceAmount(amount.Text);
            var gift = BonusCents(cents);
            preview.Text = recharge ? $"本金 {Money(cents)} + 赠送 {Money(gift)} = 立即到账 {Money(cents + gift)}" :
                debit ? $"确认后直接扣减 {Money(cents)}，无须绑定银行卡。" :
                $"提交后冻结 {Money(cents)}，等待管理员线下打款并审核。";
        }

        void SetBusy(bool value)
        {
            busy = value;
            close.IsEnabled = refresh.IsEnabled = amount.IsEnabled = note.IsEnabled = bonusMode.IsEnabled = bonus.IsEnabled = !value;
            submit.IsEnabled = !value && !session.Expired && balance.ValueKind == JsonValueKind.Object;
        }

        async Task ReadWalletAsync()
        {
            SetBusy(true);
            error.Text = "";
            try
            {
                var payload = new { user_id = userId, page = 1, limit = 10 };
                var balanceTask = session.PostAsync(WalletEndpoint + "account", new { user_id = userId });
                var rechargeTask = session.PostPageAsync(WalletEndpoint + "recharges", payload);
                var withdrawalTask = session.PostPageAsync(WalletEndpoint + "index", payload);
                var entriesTask = session.PostPageAsync(WalletEndpoint + "entries", payload);
                await Task.WhenAll(balanceTask, rechargeTask, withdrawalTask, entriesTask);
                SetHistory(recharges, rechargeTask.Result.Data);
                SetHistory(withdrawals, withdrawalTask.Result.Data);
                SetHistory(entries, entriesTask.Result.Data);
                balance = balanceTask.Result;
                balanceText.Text = $"可用余额 {Money(ImgoApi.Number(balance, "available_cents"))}   ·   冻结中 {Money(ImgoApi.Number(balance, "pending_cents"))}";
            }
            catch (Exception ex) when (IsRequestFailure(ex))
            {
                balance = default;
                balanceText.Text = "钱包余额或资金记录读取失败";
                ShowFinanceError(session, error, ex);
            }
            finally { SetBusy(false); }
        }

        amount.TextChanged += (_, _) => UpdatePreview();
        bonus.TextChanged += (_, _) => UpdatePreview();
        bonusMode.SelectionChanged += (_, _) => { bonus.Clear(); UpdatePreview(); };
        refresh.Click += async (_, _) => await ReadWalletAsync();
        dialog.Loaded += async (_, _) => await ReadWalletAsync();
        submit.Click += async (_, _) =>
        {
            if (busy || session != account || session.Expired || balance.ValueKind != JsonValueKind.Object) return;
            var amountValue = amount.Text.Trim();
            var cents = ParseFinanceAmount(amountValue);
            var reason = note.Text.Trim();
            var mode = recharge ? bonusMode.SelectedIndex switch { 1 => "percent", 2 => "fixed", _ => "none" } : "none";
            var bonusValue = mode == "none" ? "" : bonus.Text.Trim();
            var gift = BonusCents(cents);
            error.Text = cents <= 0 ? "请输入正确金额，最多可以输入两位小数。" :
                (recharge || debit) && reason.Length < 2 ? $"{label}原因至少需要 2 个字。" :
                mode != "none" && gift <= 0 ? "请填写有效的赠送金额或百分比（最多 1000%）。" :
                debit && cents > ImgoApi.Number(balance, "available_cents") ? "扣款金额不能超过当前可用余额。" : "";
            if (error.Text.Length > 0) return;

            var message = recharge ? $"为 {username} 充值 {Money(cents)}，赠送 {Money(gift)}，合计 {Money(cents + gift)} 立即增加可用余额。" :
                debit ? $"从 {username} 的可用余额直接扣减 {Money(cents)}。此操作不会生成提现订单。" :
                $"为 {username} 创建 {Money(cents)} 的提现订单，立即冻结对应的可用余额，等待线下打款审核。";
            if (!ConfirmFinance(dialog, action, message)) return;

            var key = (amountValue, reason, mode, bonusValue);
            if (!requestIds.TryGetValue(key, out var requestId))
                requestIds[key] = requestId = "admin-" + Guid.NewGuid().ToString("N");
            var payload = new Dictionary<string, object>
            {
                ["user_id"] = userId, ["amount"] = amountValue, ["note"] = reason, ["request_id"] = requestId
            };
            if (recharge)
            {
                payload["bonus_mode"] = mode;
                payload["bonus_value"] = bonusValue;
            }
            SetBusy(true);
            try
            {
                var result = await session.PostAsync(WalletEndpoint + operation, payload);
                changed = true;
                requestIds.Clear();
                amount.Clear();
                note.Clear();
                bonusMode.SelectedIndex = 0;
                var orderId = ImgoApi.Number(result, recharge ? "order_id" : "withdrawal_id");
                balanceText.Text = debit ? "扣款成功，正在刷新资金记录…" : $"订单 {(recharge ? "CZ" : "TX")}-{orderId:D8} 已生成";
                MessageBox.Show(dialog, balanceText.Text, title, MessageBoxButton.OK, MessageBoxImage.Information);
                await ReadWalletAsync();
            }
            catch (Exception ex) when (IsRequestFailure(ex)) { ShowFinanceError(session, error, ex); }
            finally { SetBusy(false); }
        };

        SetBusy(false);
        UpdatePreview();
        dialog.ShowDialog();
        if (changed && session == account) await LoadAsync();
    }

    private async void OpenWithdrawal(object sender, RoutedEventArgs e)
    {
        if (mutating || page?.Title != "提现订单" || account is not { Expired: false } session ||
            !session.HasPermission("manage.finance") ||
            sender is not Button { DataContext: AdminRow row }) return;
        var withdrawalId = ImgoApi.Number(row.Data, "withdrawal_id");
        if (withdrawalId <= 0) return;
        var stamp = generation;
        var (dialog, body, buttons) = FinanceDialog($"提现订单 TX-{withdrawalId:D8}", 565);
        var error = FinanceError();
        var close = new Button { Content = "关闭", IsCancel = true };
        buttons.Children.Add(close);
        body.Children.Add(FinanceText("正在读取提现详情…"));
        dialog.Loaded += async (_, _) =>
        {
            try
            {
                var detail = await session.PostAsync(WalletEndpoint + "detail", new { withdrawal_id = withdrawalId });
                if (!dialog.IsVisible || stamp != generation) return;
                var status = ImgoApi.Field(detail, "status");
                var payment = ImgoApi.Field(detail, "payment_type");
                body.Children.Clear();
                body.Children.Add(FinanceText($"TX-{withdrawalId:D8}  ·  {Format(detail, C("", "status", "withdrawal"))}", true));
                AddDetail(body, "成员", $"{ImgoApi.Field(detail, "account")}（ID {ImgoApi.Number(detail, "user_id")}）");
                AddDetail(body, "金额", Money(ImgoApi.Number(detail, "amount_cents")));
                AddDetail(body, "申请时间", Format(detail, C("", "created_at", "date")));
                AddDetail(body, "收款方式", PaymentType(payment));
                AddDetail(body, "收款姓名", ImgoApi.Field(detail, "receipt_name"));
                var qr = payment is "wechat" or "alipay";
                var qrPanel = new StackPanel();
                TextBox? cardNumber = null;
                if (qr) AddFinanceField(body, "收款码", qrPanel);
                else
                {
                    AddDetail(body, "收款银行", ImgoApi.Field(detail, "bank_name"));
                    AddDetail(body, "支行名称", ImgoApi.Field(detail, "branch_name"));
                    if ((payment is "" or "bank") && (status is "0" or "3"))
                    {
                        cardNumber = Input(ImgoApi.Field(detail, "receipt_account"), 30);
                        cardNumber.IsReadOnly = true;
                        AddFinanceField(body, "收款卡号", cardNumber);
                    }
                    else AddDetail(body, "收款卡号", ImgoApi.Field(detail, "receipt_account"));
                }
                var remark = Input(ImgoApi.Field(detail, "remark"), 500, true);
                remark.MinHeight = 76;
                remark.IsReadOnly = status != "0";
                AddFinanceField(body, status == "3" ? "冻结原因" : "处理备注 / 冻结或拒绝原因", remark);
                body.Children.Add(error);
                var applying = false;
                dialog.Closing += (_, args) => args.Cancel = applying;

                void AddOperation(string action, string path, int nextState, string confirmation, bool primary = false)
                {
                    var button = FinanceButton(action, primary);
                    buttons.Children.Add(button);
                    button.Click += async (_, _) =>
                    {
                        if (applying || session != account || session.Expired) return;
                        var reason = remark.Text.Trim();
                        if ((path == "review" && nextState == 2 || path == "freeze" && nextState == 1) && reason.Length < 2)
                        {
                            error.Text = "请填写至少 2 个字的原因。";
                            return;
                        }
                        if (!ConfirmFinance(dialog, action, confirmation)) return;
                        var payload = new Dictionary<string, object>
                        {
                            ["withdrawal_id"] = withdrawalId, ["card_version"] = ImgoApi.Number(detail, "card_version"), ["remark"] = path == "freeze" && nextState == 0 ? "" : reason,
                            [path == "review" ? "status" : "frozen"] = nextState
                        };
                        applying = true;
                        buttons.IsEnabled = remark.IsEnabled = false;
                        error.Text = "";
                        try
                        {
                            await session.PostAsync(WalletEndpoint + path, payload);
                        }
                        catch (Exception ex) when (IsRequestFailure(ex))
                        {
                            ShowFinanceError(session, error, ex);
                            return;
                        }
                        finally
                        {
                            applying = false;
                            buttons.IsEnabled = remark.IsEnabled = true;
                        }
                        dialog.DialogResult = true;
                    };
                }

                if (status == "0")
                {
                    AddOperation("冻结订单", "freeze", 1, "冻结后订单不能打款或拒绝，提现金额仍保留在冻结余额中。");
                    AddOperation("拒绝并退款", "review", 2, "确认拒绝并将冻结金额退回成员钱包？");
                    AddOperation("确认已线下打款", "review", 1, "请先完成线下转账。此操作只记录线下结果，不会自动转账。", true);
                }
                if (status == "3")
                    AddOperation("解除冻结", "freeze", 0, "订单将恢复待处理，提现金额仍保持冻结，等待打款或拒绝。", true);
                if (cardNumber is { } card)
                {
                    var operations = buttons.Children.OfType<Button>().Where(button => button != close).ToArray();
                    var edit = FinanceButton("修改卡号");
                    var cancel = FinanceButton("取消修改");
                    cancel.Visibility = Visibility.Collapsed;
                    buttons.Children.Insert(1, edit);
                    buttons.Children.Insert(2, cancel);

                    void SetCardEditing(bool editing)
                    {
                        card.IsReadOnly = !editing;
                        remark.IsEnabled = !editing;
                        edit.Content = editing ? "保存卡号" : "修改卡号";
                        cancel.Visibility = editing ? Visibility.Visible : Visibility.Collapsed;
                        foreach (var button in operations)
                            button.Visibility = editing ? Visibility.Collapsed : Visibility.Visible;
                        if (editing) { card.Focus(); card.SelectAll(); }
                        else card.Text = ImgoApi.Field(detail, "receipt_account");
                        error.Text = "";
                    }

                    cancel.Click += (_, _) => SetCardEditing(false);
                    edit.Click += async (_, _) =>
                    {
                        if (applying || session != account || session.Expired) return;
                        if (card.IsReadOnly) { SetCardEditing(true); return; }
                        var value = string.Concat(card.Text.Where(ch => !char.IsWhiteSpace(ch)));
                        if (value.Length is < 12 or > 30 || value.Any(ch => !char.IsAsciiDigit(ch)))
                        {
                            error.Text = "卡号须为 12 至 30 位数字。";
                            return;
                        }
                        applying = true;
                        buttons.IsEnabled = card.IsEnabled = false;
                        error.Text = "";
                        try
                        {
                            await session.PostAsync(WalletEndpoint + "editCard", new
                            {
                                withdrawal_id = withdrawalId, card_number = value,
                                card_version = ImgoApi.Number(detail, "card_version")
                            });
                        }
                        catch (Exception ex) when (IsRequestFailure(ex))
                        {
                            ShowFinanceError(session, error, ex);
                            return;
                        }
                        finally
                        {
                            applying = false;
                            buttons.IsEnabled = card.IsEnabled = true;
                        }
                        dialog.DialogResult = true;
                    };
                }
                if (qr) await ShowPaymentQrAsync(session, dialog, qrPanel, ImgoApi.Field(detail, "payment_qr_image"));
            }
            catch (Exception ex) when (IsRequestFailure(ex))
            {
                if (!dialog.IsVisible) return;
                body.Children.Clear();
                body.Children.Add(error);
                ShowFinanceError(session, error, ex);
            }
        };
        if (dialog.ShowDialog() == true && stamp == generation) await LoadAsync();
    }

    private static async Task ShowPaymentQrAsync(AccountSession session, Window owner, Panel panel, string path)
    {
        var state = FinanceText(path.Length == 0 ? "收款码图片不可用" : "正在读取收款码…");
        panel.Children.Add(state);
        if (path.Length == 0) return;
        using var cancellation = new CancellationTokenSource();
        EventHandler cancel = (_, _) => cancellation.Cancel();
        owner.Closed += cancel;
        try
        {
            using var bytes = new MemoryStream();
            await session.CopyAttachmentAsync(path, bytes, 8L * 1024 * 1024, cancellation.Token);
            if (!owner.IsVisible) return;
            bytes.Position = 0;
            var bitmap = new BitmapImage();
            bitmap.BeginInit();
            bitmap.CacheOption = BitmapCacheOption.OnLoad;
            bitmap.StreamSource = bytes;
            bitmap.EndInit();
            bitmap.Freeze();
            var enlarge = new Button
            {
                Content = new Image { Source = bitmap, Width = 180, Height = 180 },
                HorizontalAlignment = HorizontalAlignment.Left, ToolTip = "点击放大收款码"
            };
            enlarge.Click += (_, _) => new Window
            {
                Title = "收款码", Owner = owner, Width = 480, Height = 480, ShowInTaskbar = false,
                WindowStartupLocation = WindowStartupLocation.CenterOwner,
                Content = new Image { Source = bitmap, Margin = new Thickness(18) }
            }.ShowDialog();
            panel.Children.Clear();
            panel.Children.Add(enlarge);
        }
        catch (Exception ex) when (IsRequestFailure(ex) || ex is IOException or NotSupportedException or ArgumentException or FormatException)
        {
            if (owner.IsVisible) state.Text = "收款码图片无法加载";
        }
        finally { owner.Closed -= cancel; }
    }

    private (Window Dialog, StackPanel Body, StackPanel Buttons) FinanceDialog(string title, double width)
    {
        var owner = Window.GetWindow(this);
        var root = new DockPanel { Margin = new Thickness(22) };
        var buttons = new StackPanel
        {
            Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, Margin = new Thickness(0, 15, 0, 0)
        };
        DockPanel.SetDock(buttons, Dock.Bottom);
        root.Children.Add(buttons);
        var heading = FinanceText(title, true);
        heading.FontSize = 21;
        heading.Margin = new Thickness(0, 0, 0, 13);
        DockPanel.SetDock(heading, Dock.Top);
        root.Children.Add(heading);
        var body = new StackPanel { Margin = new Thickness(0, 0, 6, 0) };
        root.Children.Add(new ScrollViewer { Content = body, VerticalScrollBarVisibility = ScrollBarVisibility.Auto });
        var dialog = new Window
        {
            Title = title, Owner = owner, Width = width, MaxHeight = SystemParameters.WorkArea.Height - 24,
            SizeToContent = SizeToContent.Height, WindowStartupLocation = WindowStartupLocation.CenterOwner,
            FontFamily = FontFamily, FontSize = 13, Background = Brushes.White, Foreground = (Brush)FindResource("Ink"),
            ShowInTaskbar = false, ResizeMode = ResizeMode.NoResize, Content = root
        };
        return (dialog, body, buttons);
    }

    private static void AddFinanceField(Panel body, string label, FrameworkElement field)
    {
        var caption = new Label { Content = label, Target = field, Padding = new Thickness(0, 7, 0, 4) };
        body.Children.Add(caption);
        body.Children.Add(field);
    }

    private static void AddDetail(Panel body, string label, string value)
    {
        var field = Input(value.Length > 0 ? value : "—", 0);
        field.IsReadOnly = true;
        AddFinanceField(body, label, field);
    }

    private static TextBlock FinanceText(string value, bool bold = false) => new()
    {
        Text = value, TextWrapping = TextWrapping.Wrap, VerticalAlignment = VerticalAlignment.Center,
        FontWeight = bold ? FontWeights.SemiBold : FontWeights.Normal
    };

    private static TextBlock FinanceError()
    {
        var error = FinanceText("");
        error.Foreground = Brushes.Firebrick;
        return error;
    }

    private Button FinanceButton(string label, bool primary = true)
    {
        var button = new Button { Content = label, Padding = new Thickness(10, 5, 10, 5) };
        if (primary) button.Style = (Style)FindResource("PrimaryButton");
        return button;
    }

    private static bool ConfirmFinance(Window dialog, string title, string message) =>
        MessageBox.Show(dialog, message, title, MessageBoxButton.YesNo, MessageBoxImage.Warning, MessageBoxResult.No) == MessageBoxResult.Yes;

    private static void ShowFinanceError(AccountSession session, TextBlock error, Exception ex)
    {
        if (ex is ApiException { SessionExpired: true }) session.Expire();
        error.Text = FailureText(ex);
    }

    private static (DataGrid Table, AdminColumn[] Columns) AddFinanceHistory(Panel body, string title, params AdminColumn[] columns)
    {
        var heading = FinanceText(title, true);
        heading.Margin = new Thickness(0, 13, 0, 5);
        body.Children.Add(heading);
        var table = new DataGrid
        {
            AutoGenerateColumns = false, IsReadOnly = true, CanUserAddRows = false, HeadersVisibility = DataGridHeadersVisibility.Column,
            MaxHeight = 180, RowHeight = 30, RowHeaderWidth = 0, GridLinesVisibility = DataGridGridLinesVisibility.Horizontal
        };
        for (var i = 0; i < columns.Length; i++)
            table.Columns.Add(new DataGridTextColumn { Header = columns[i].Label, Binding = new Binding($"[{i}]"), Width = DataGridLength.Auto });
        body.Children.Add(table);
        return (table, columns);
    }

    private static void SetHistory((DataGrid Table, AdminColumn[] Columns) view, JsonElement data) =>
        view.Table.ItemsSource = data.ValueKind == JsonValueKind.Array
            ? data.EnumerateArray().Select(row => view.Columns.Select(column => Format(row, column)).ToArray()).ToArray()
            : Array.Empty<string[]>();

    private static long ParseFinanceAmount(string value, int digits = 9)
    {
        var match = Regex.Match(value.Trim(), $@"\A[0-9]{{1,{digits}}}(\.[0-9]{{1,2}})?\z");
        return match.Success ? (long)(decimal.Parse(match.Value, CultureInfo.InvariantCulture) * 100) : 0;
    }

    private static string Money(long cents) => $"¥{cents / 100m:N2}";

    private static string PaymentType(string type) => type switch
    {
        "wechat" => "微信收款码", "alipay" => "支付宝", _ => "银行卡"
    };

    private static string WalletEvent(string type) => type switch
    {
        "recharge" => "充值本金", "recharge_bonus" => "充值赠送", "credit" => "人工入账",
        "debit" => "人工扣款", "withdraw" => "提现冻结", "refund" => "提现退回", "paid" => "提现打款", _ => type
    };
}
