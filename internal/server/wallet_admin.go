package server

import (
	"database/sql"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-sql-driver/mysql"
)

const withdrawalStatusFrozen int64 = 3

func (a *App) manageWalletAccount(r *request) (any, error) {
	uid := r.n("user_id")
	if uid < 1 {
		return nil, r.fail("用户ID无效")
	}
	user, err := r.one("SELECT user_id,account,realname FROM "+a.t("user")+" WHERE user_id=? AND delete_time=0", uid)
	if err != nil {
		return nil, err
	}
	balance, err := a.walletBalance(r, uid)
	if err != nil {
		return nil, err
	}
	for key, value := range balance {
		user[key] = value
	}
	return user, nil
}

func (a *App) priorWalletCredit(r *request, userID int64, requestID string, cents int64) (M, error) {
	entry, err := r.one("SELECT entry_id,available_delta FROM "+a.t("imgo_wallet_entry")+" WHERE user_id=? AND event='credit' AND request_id=?", userID, requestID)
	if err != nil {
		return nil, err
	}
	if number(entry["available_delta"]) != cents {
		return nil, clientError{"重复入账请求的金额不一致", 409}
	}
	return M{"credited": true, "entry_id": entry["entry_id"]}, nil
}

func (a *App) manageWalletCredit(r *request, scope adminScope) (any, error) {
	uid := r.n("user_id")
	cents, valid := parseWalletAmount(r.s("amount"))
	requestID := r.s("request_id")
	note := strings.TrimSpace(r.s("note"))
	if uid < 1 || !valid || !walletRequestID.MatchString(requestID) || len(note) < 2 || len(note) > 500 {
		return nil, r.fail("用户、金额、请求编号或入账说明无效")
	}
	if previous, err := a.priorWalletCredit(r, uid, requestID, cents); err == nil {
		return previous, nil
	} else if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}
	if _, err := r.one("SELECT user_id FROM "+a.t("user")+" WHERE user_id=? AND delete_time=0", uid); err != nil {
		return nil, err
	}
	ctx := r.ctx()
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	if !scope.Global {
		if err := a.requireScopedUser(ctx, tx, scope, uid); err != nil {
			return nil, err
		}
	}
	now := time.Now().Unix()
	if _, err = tx.ExecContext(ctx, "INSERT IGNORE INTO "+a.t("imgo_wallet")+" (user_id,available_cents,pending_cents,updated_at) VALUES (?,0,0,?)", uid, now); err != nil {
		return nil, err
	}
	wallet, err := one(ctx, tx, "SELECT available_cents,pending_cents FROM "+a.t("imgo_wallet")+" WHERE user_id=? FOR UPDATE", uid)
	if err != nil {
		return nil, err
	}
	if !scope.Global {
		if err := a.requireScopedUser(ctx, tx, scope, uid); err != nil {
			return nil, err
		}
	}
	if number(wallet["available_cents"]) > 9000000000000000-cents {
		return nil, clientError{"余额超出系统支持范围", 409}
	}
	if _, err = tx.ExecContext(ctx, "UPDATE "+a.t("imgo_wallet")+" SET available_cents=available_cents+?,updated_at=? WHERE user_id=?", cents, now, uid); err != nil {
		return nil, err
	}
	result, err := tx.ExecContext(ctx, "INSERT INTO "+a.t("imgo_wallet_entry")+" (user_id,event,request_id,available_delta,pending_delta,reference_id,actor_id,note,created_at) VALUES (?,'credit',?,?,0,0,?,?,?)", uid, requestID, cents, r.uid(), note, now)
	if err != nil {
		var duplicate *mysql.MySQLError
		if errors.As(err, &duplicate) && duplicate.Number == 1062 {
			_ = tx.Rollback()
			return a.priorWalletCredit(r, uid, requestID, cents)
		}
		return nil, err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return nil, err
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	a.queueSystemAlert(systemAlertEvent{Type: "balance_adjustment", OccurredAt: time.Now(), IP: a.clientIP(r.c), Actor: systemAlertUserIdentity(r.user), ActorID: r.uid(), TargetID: uid, AmountCents: cents, Detail: fmt.Sprintf("余额调整流水 #%d；%s", id, note)})
	return M{"credited": true, "entry_id": id}, nil
}

func (a *App) priorWalletDebit(r *request, userID int64, requestID string, cents int64) (M, error) {
	entry, err := r.one("SELECT entry_id,available_delta FROM "+a.t("imgo_wallet_entry")+" WHERE user_id=? AND event='debit' AND request_id=?", userID, requestID)
	if err != nil {
		return nil, err
	}
	if number(entry["available_delta"]) != -cents {
		return nil, clientError{"重复扣款请求的金额不一致", 409}
	}
	return M{"debited": true, "entry_id": entry["entry_id"]}, nil
}

// manageWalletDebit corrects an excessive administrator credit without
// creating a withdrawal order. Only available balance can be deducted; bank
// cards and payment methods are intentionally unrelated to this operation.
func (a *App) manageWalletDebit(r *request, scope adminScope) (any, error) {
	uid := r.n("user_id")
	cents, valid := parseWalletAmount(r.s("amount"))
	requestID := r.s("request_id")
	note := strings.TrimSpace(r.s("note"))
	if uid < 1 || !valid || !walletRequestID.MatchString(requestID) || len(note) < 2 || len(note) > 500 {
		return nil, r.fail("用户、金额、请求编号或扣款说明无效")
	}
	if previous, err := a.priorWalletDebit(r, uid, requestID, cents); err == nil {
		return previous, nil
	} else if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}
	if _, err := r.one("SELECT user_id FROM "+a.t("user")+" WHERE user_id=? AND delete_time=0", uid); err != nil {
		return nil, err
	}
	ctx := r.ctx()
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	if !scope.Global {
		if err := a.requireScopedUser(ctx, tx, scope, uid); err != nil {
			return nil, err
		}
	}
	now := time.Now().Unix()
	if _, err = tx.ExecContext(ctx, "INSERT IGNORE INTO "+a.t("imgo_wallet")+" (user_id,available_cents,pending_cents,updated_at) VALUES (?,0,0,?)", uid, now); err != nil {
		return nil, err
	}
	wallet, err := one(ctx, tx, "SELECT available_cents,pending_cents FROM "+a.t("imgo_wallet")+" WHERE user_id=? FOR UPDATE", uid)
	if err != nil {
		return nil, err
	}
	if !scope.Global {
		if err := a.requireScopedUser(ctx, tx, scope, uid); err != nil {
			return nil, err
		}
	}
	if number(wallet["available_cents"]) < cents {
		return nil, clientError{"可用余额不足，不能扣成负数", 409}
	}
	result, err := tx.ExecContext(ctx, "UPDATE "+a.t("imgo_wallet")+" SET available_cents=available_cents-?,updated_at=? WHERE user_id=? AND available_cents>=?", cents, now, uid, cents)
	if err != nil {
		return nil, err
	}
	if affected, _ := result.RowsAffected(); affected != 1 {
		return nil, clientError{"可用余额不足，请刷新后重试", 409}
	}
	result, err = tx.ExecContext(ctx, "INSERT INTO "+a.t("imgo_wallet_entry")+" (user_id,event,request_id,available_delta,pending_delta,reference_id,actor_id,note,created_at) VALUES (?,'debit',?,?,0,0,?,?,?)", uid, requestID, -cents, r.uid(), note, now)
	if err != nil {
		var duplicate *mysql.MySQLError
		if errors.As(err, &duplicate) && duplicate.Number == 1062 {
			_ = tx.Rollback()
			return a.priorWalletDebit(r, uid, requestID, cents)
		}
		return nil, err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return nil, err
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	a.queueSystemAlert(systemAlertEvent{Type: "balance_adjustment", OccurredAt: time.Now(), IP: a.clientIP(r.c), Actor: systemAlertUserIdentity(r.user), ActorID: r.uid(), TargetID: uid, AmountCents: -cents, Detail: fmt.Sprintf("人工扣款流水 #%d；%s", id, note)})
	return M{"debited": true, "entry_id": id}, nil
}

func (a *App) manageWalletReview(r *request, scope adminScope, expectedUserID int64) (any, error) {
	id := r.n("withdrawal_id")
	status, valid := bankStatus(r.p["status"])
	remark := strings.TrimSpace(r.s("remark"))
	if id < 1 || !valid || status == 0 || len(remark) > 500 || (status == 2 && len(remark) < 2) {
		return nil, r.fail("提现处理参数无效，拒绝时须填写原因")
	}
	ctx := r.ctx()
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	// Every agent financial transaction locks its authorized user before the
	// existing order (when reviewing), and then the wallet.
	if !scope.Global {
		if err := a.requireScopedUser(ctx, tx, scope, expectedUserID); err != nil {
			return nil, err
		}
	}
	withdrawal, err := one(ctx, tx, "SELECT user_id,amount_cents,status,card_version FROM "+a.t("imgo_withdrawal")+" WHERE withdrawal_id=? FOR UPDATE", id)
	if err != nil {
		return nil, err
	}
	if !scope.Global && number(withdrawal["user_id"]) != expectedUserID {
		return nil, deny()
	}
	if current := number(withdrawal["status"]); current != 0 {
		if current == status {
			return M{"processed": true, "status": current}, nil
		}
		if current == withdrawalStatusFrozen {
			return nil, clientError{"该提现订单已冻结，请先解除冻结", 409}
		}
		return nil, clientError{"该提现申请已经处理", 409}
	}
	if status == 1 && number(withdrawal["card_version"]) != r.n("card_version") {
		return nil, clientError{"收款卡号已变化，请重新打开订单并核对", 409}
	}
	uid, cents := number(withdrawal["user_id"]), number(withdrawal["amount_cents"])
	wallet, err := one(ctx, tx, "SELECT available_cents,pending_cents FROM "+a.t("imgo_wallet")+" WHERE user_id=? FOR UPDATE", uid)
	if err != nil {
		return nil, err
	}
	if !scope.Global {
		if err := a.requireScopedUser(ctx, tx, scope, uid); err != nil {
			return nil, err
		}
	}
	if number(wallet["pending_cents"]) < cents {
		return nil, clientError{"待处理余额异常，已阻止操作", 409}
	}
	availableDelta, event := int64(0), "paid"
	if status == 2 {
		availableDelta, event = cents, "refund"
	}
	now := time.Now().Unix()
	result, err := tx.ExecContext(ctx, "UPDATE "+a.t("imgo_wallet")+" SET available_cents=available_cents+?,pending_cents=pending_cents-?,updated_at=? WHERE user_id=? AND pending_cents>=?", availableDelta, cents, now, uid, cents)
	if err != nil {
		return nil, err
	}
	if affected, _ := result.RowsAffected(); affected != 1 {
		return nil, clientError{"待处理余额异常，已阻止操作", 409}
	}
	result, err = tx.ExecContext(ctx, "UPDATE "+a.t("imgo_withdrawal")+" SET status=?,processed_at=?,processed_by=?,remark=? WHERE withdrawal_id=? AND status=0", status, now, r.uid(), remark, id)
	if err != nil {
		return nil, err
	}
	if affected, _ := result.RowsAffected(); affected != 1 {
		return nil, clientError{"该提现申请已经处理", 409}
	}
	requestID := "wd-" + strconv.FormatInt(id, 10)
	if _, err = tx.ExecContext(ctx, "INSERT INTO "+a.t("imgo_wallet_entry")+" (user_id,event,request_id,available_delta,pending_delta,reference_id,actor_id,note,created_at) VALUES (?,?,?,?,?,?,?,?,?)", uid, event, requestID, availableDelta, -cents, id, r.uid(), remark, now); err != nil {
		return nil, err
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	resultText := "审核通过"
	if status == 2 {
		resultText = "审核拒绝并退回余额"
	}
	a.queueSystemAlert(systemAlertEvent{Type: "withdraw_review", OccurredAt: time.Now(), IP: a.clientIP(r.c), Actor: systemAlertUserIdentity(r.user), ActorID: r.uid(), TargetID: uid, AmountCents: cents, Detail: fmt.Sprintf("提现单 #%d；%s；%s", id, resultText, remark)})
	return M{"processed": true, "status": status}, nil
}

func (a *App) manageWalletFreeze(r *request, scope adminScope, expectedUserID int64) (any, error) {
	id := r.n("withdrawal_id")
	freezeValue, parseErr := strconv.ParseInt(r.s("frozen"), 10, 64)
	remark := strings.TrimSpace(r.s("remark"))
	if id < 1 || parseErr != nil || (freezeValue != 0 && freezeValue != 1) || utf8.RuneCountInString(remark) > 500 || (freezeValue == 1 && utf8.RuneCountInString(remark) < 2) {
		return nil, r.fail("提现冻结参数无效，冻结时须填写至少 2 个字的原因")
	}
	ctx := r.ctx()
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	if !scope.Global {
		if err := a.requireScopedUser(ctx, tx, scope, expectedUserID); err != nil {
			return nil, err
		}
	}
	withdrawal, err := one(ctx, tx, "SELECT user_id,amount_cents,status FROM "+a.t("imgo_withdrawal")+" WHERE withdrawal_id=? FOR UPDATE", id)
	if err != nil {
		return nil, err
	}
	uid, cents := number(withdrawal["user_id"]), number(withdrawal["amount_cents"])
	if !scope.Global && uid != expectedUserID {
		return nil, deny()
	}

	current := number(withdrawal["status"])
	target, requiredCurrent := int64(0), withdrawalStatusFrozen
	if freezeValue == 1 {
		target, requiredCurrent = withdrawalStatusFrozen, 0
	}
	if current == target {
		return M{"processed": true, "status": current, "frozen": freezeValue == 1}, nil
	}
	if current != requiredCurrent {
		if freezeValue == 1 {
			return nil, clientError{"仅待处理的提现订单可以冻结", 409}
		}
		return nil, clientError{"该提现订单未处于冻结状态", 409}
	}

	now := time.Now().Unix()
	var result sql.Result
	if freezeValue == 1 {
		result, err = tx.ExecContext(ctx, "UPDATE "+a.t("imgo_withdrawal")+" SET status=?,processed_at=?,processed_by=?,remark=? WHERE withdrawal_id=? AND status=0", withdrawalStatusFrozen, now, r.uid(), remark, id)
	} else {
		result, err = tx.ExecContext(ctx, "UPDATE "+a.t("imgo_withdrawal")+" SET status=0,processed_at=0,processed_by=0,remark='' WHERE withdrawal_id=? AND status=?", id, withdrawalStatusFrozen)
	}
	if err != nil {
		return nil, err
	}
	if affected, _ := result.RowsAffected(); affected != 1 {
		return nil, clientError{"提现订单状态已变化，请刷新后重试", 409}
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	actionText := "解除冻结"
	if freezeValue == 1 {
		actionText = "冻结"
	}
	detail := fmt.Sprintf("提现单 #%d；%s", id, actionText)
	if remark != "" {
		detail += "；" + remark
	}
	a.queueSystemAlert(systemAlertEvent{Type: "withdraw_review", OccurredAt: time.Now(), IP: a.clientIP(r.c), Actor: systemAlertUserIdentity(r.user), ActorID: r.uid(), TargetID: uid, AmountCents: cents, Detail: detail})
	return M{"processed": true, "status": target, "frozen": freezeValue == 1}, nil
}

func (a *App) editWithdrawalCard(r *request, scope adminScope, expectedUserID int64) (any, error) {
	for key := range r.p {
		switch key {
		case "withdrawal_id", "card_number", "card_version":
		default:
			return nil, r.fail("此操作仅允许修改提现订单的银行卡号")
		}
	}
	id, card := r.n("withdrawal_id"), strings.Join(strings.Fields(r.s("card_number")), "")
	version, err := strconv.ParseInt(r.s("card_version"), 10, 64)
	if id < 1 || !validBankAccount(card) || err != nil || version < 0 {
		return nil, r.fail("提现订单、卡号或版本无效，卡号须为 12 至 30 位数字")
	}
	ctx := r.ctx()
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	if !scope.Global {
		if err := a.requireScopedUser(ctx, tx, scope, expectedUserID); err != nil {
			return nil, err
		}
	}
	order, err := one(ctx, tx, "SELECT user_id,status,payment_type,card_version,account_last4 FROM "+a.t("imgo_withdrawal")+" WHERE withdrawal_id=? FOR UPDATE", id)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, clientError{"提现订单不存在", 404}
	}
	if err != nil {
		return nil, err
	}
	if !scope.Global && number(order["user_id"]) != expectedUserID {
		return nil, deny()
	}
	status := number(order["status"])
	if str(order["payment_type"]) != paymentTypeBank || (status != 0 && status != withdrawalStatusFrozen) {
		return nil, clientError{"仅待处理或已冻结的银行卡提现订单可修改卡号", 409}
	}
	if number(order["card_version"]) != version {
		return nil, clientError{"卡号已被修改，请重新打开订单", 409}
	}
	encrypted, err := encryptBankAccount(a.cfg.JWTKey, card)
	if err != nil {
		return nil, err
	}
	last4 := card[len(card)-4:]
	if _, err = tx.ExecContext(ctx, "UPDATE "+a.t("imgo_withdrawal")+" SET account_cipher=?,account_last4=?,card_version=card_version+1 WHERE withdrawal_id=?", encrypted, last4, id); err != nil {
		return nil, err
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	r.auditBefore = M{"card_last4": order["account_last4"]}
	return M{"saved": true, "account_last4": last4}, nil
}

func (a *App) manageWallet(r *request) (any, error) {
	scope, err := a.adminScope(r.ctx(), r.user)
	if err != nil {
		return nil, err
	}
	var reviewUserID int64
	if !scope.Global {
		switch action(r) {
		case "account", "entries", "credit", "debit", "recharge", "withdraw":
			if err := a.requireScopedUser(r.ctx(), a.db, scope, r.n("user_id")); err != nil {
				return nil, err
			}
		case "detail", "review", "freeze", "editcard":
			item, err := r.one("SELECT user_id FROM "+a.t("imgo_withdrawal")+" WHERE withdrawal_id=?", r.n("withdrawal_id"))
			if errors.Is(err, sql.ErrNoRows) {
				return nil, deny()
			}
			if err != nil {
				return nil, err
			}
			reviewUserID = number(item["user_id"])
			if err := a.requireScopedUser(r.ctx(), a.db, scope, number(item["user_id"])); err != nil {
				return nil, err
			}
		}
	}
	r.c.Header("Cache-Control", "no-store")
	switch action(r) {
	case "account":
		return a.manageWalletAccount(r)
	case "entries":
		if r.n("user_id") < 1 {
			return nil, r.fail("用户ID无效")
		}
		return a.walletEntries(r, r.n("user_id"))
	case "recharges":
		where, args := "1=1", []any{}
		if !scope.Global {
			predicate, params := scope.userPredicate("o")
			where += " AND " + predicate
			args = append(args, params...)
		}
		if uid := r.n("user_id"); uid > 0 {
			where += " AND o.user_id=?"
			args = append(args, uid)
		}
		if keyword := strings.TrimSpace(r.s("keywords")); keyword != "" {
			where += " AND (u.account LIKE ? OR u.realname LIKE ?)"
			args = append(args, "%"+keyword+"%", "%"+keyword+"%")
		}
		from := a.t("imgo_recharge_order") + " o LEFT JOIN " + a.t("user") + " u ON u.user_id=o.user_id WHERE " + where
		n, err := r.one("SELECT COUNT(*) n FROM "+from, args...)
		if err != nil {
			return nil, err
		}
		r.count = number(n["n"])
		limit, offset := r.pagination()
		return r.list("SELECT o.order_id,o.user_id,o.amount_cents,o.bonus_mode,o.bonus_value,o.bonus_cents,o.total_cents,o.note,o.status,o.created_at,o.created_by,u.account,u.realname FROM "+from+" ORDER BY o.order_id DESC LIMIT ? OFFSET ?", append(args, limit, offset)...)
	case "recharge":
		return a.manageWalletRecharge(r, scope)
	case "withdraw":
		return a.manageWalletWithdraw(r, scope)
	case "credit":
		return a.manageWalletCredit(r, scope)
	case "debit":
		return a.manageWalletDebit(r, scope)
	case "review":
		return a.manageWalletReview(r, scope, reviewUserID)
	case "editcard":
		return a.editWithdrawalCard(r, scope, reviewUserID)
	case "freeze":
		return a.manageWalletFreeze(r, scope, reviewUserID)
	case "index":
		where, args := "u.delete_time=0", []any{}
		if !scope.Global {
			predicate, params := scope.userPredicate("w")
			where += " AND " + predicate
			args = append(args, params...)
		}
		if uid := r.n("user_id"); uid > 0 {
			where += " AND w.user_id=?"
			args = append(args, uid)
		}
		if _, provided := r.p["status"]; provided && r.s("status") != "" {
			status, valid := bankStatus(r.p["status"])
			if !valid && r.s("status") == strconv.FormatInt(withdrawalStatusFrozen, 10) {
				status, valid = withdrawalStatusFrozen, true
			}
			if !valid {
				return nil, r.fail("状态无效")
			}
			where += " AND w.status=?"
			args = append(args, status)
		}
		if keyword := strings.TrimSpace(r.s("keywords")); keyword != "" {
			where += " AND (u.account LIKE ? OR u.realname LIKE ?)"
			args = append(args, "%"+keyword+"%", "%"+keyword+"%")
		}
		n, err := r.one("SELECT COUNT(*) n FROM "+a.t("imgo_withdrawal")+" w JOIN "+a.t("user")+" u ON u.user_id=w.user_id WHERE "+where, args...)
		if err != nil {
			return nil, err
		}
		r.count = number(n["n"])
		limit, offset := r.pagination()
		return r.list("SELECT w.withdrawal_id,w.user_id,w.amount_cents,w.status,w.payment_type,w.bank_name,w.account_last4,w.created_at,w.processed_at,w.remark,u.account,u.realname FROM "+a.t("imgo_withdrawal")+" w JOIN "+a.t("user")+" u ON u.user_id=w.user_id WHERE "+where+" ORDER BY w.withdrawal_id DESC LIMIT ? OFFSET ?", append(args, limit, offset)...)
	case "detail":
		if r.n("withdrawal_id") < 1 {
			return nil, r.fail("提现记录ID无效")
		}
		where, args := "w.withdrawal_id=?", []any{r.n("withdrawal_id")}
		if !scope.Global {
			predicate, params := scope.userPredicate("w")
			where += " AND " + predicate
			args = append(args, params...)
		}
		item, err := r.one("SELECT w.withdrawal_id,w.user_id,w.amount_cents,w.status,w.payment_type,w.receipt_name,w.bank_name,w.branch_name,w.account_cipher,w.account_last4,w.card_version,w.payment_qr_file_id,f.src AS payment_qr_src,w.created_at,w.processed_at,w.processed_by,w.remark,u.account,u.realname FROM "+a.t("imgo_withdrawal")+" w JOIN "+a.t("user")+" u ON u.user_id=w.user_id LEFT JOIN "+a.t("file")+" f ON f.file_id=w.payment_qr_file_id AND f.status=1 AND COALESCE(f.delete_time,0)=0 WHERE "+where, args...)
		if errors.Is(err, sql.ErrNoRows) && !scope.Global {
			return nil, deny()
		}
		if err != nil {
			return nil, err
		}
		if str(item["payment_type"]) == paymentTypeBank {
			account, err := decryptBankAccount(a.cfg.JWTKey, str(item["account_cipher"]))
			if err != nil {
				return nil, err
			}
			item["receipt_account"] = account
		}
		if src := str(item["payment_qr_src"]); src != "" {
			item["payment_qr_image"] = a.mediaPath(src)
		}
		delete(item, "account_cipher")
		delete(item, "payment_qr_src")
		return item, nil
	default:
		return nil, r.fail("未知操作")
	}
}
