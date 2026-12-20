package server

import (
	"database/sql"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
)

func (a *App) manageUser(r *request) (any, error) {
	switch action(r) {
	case "googleauthdetail":
		return a.googleAuthDetail(r)
	case "googleauthbind":
		return a.bindGoogleAuth(r)
	case "googleauthunbind":
		return a.unbindGoogleAuth(r)
	}
	uid := r.n("user_id")
	scope, err := a.adminScope(r.ctx(), r.user)
	if err != nil {
		return nil, err
	}
	if !scope.Global {
		if action(r) == "setrole" {
			return nil, deny()
		}
		if action(r) != "index" && action(r) != "add" && action(r) != "batchadd" && action(r) != "batchstatus" && action(r) != "broadcast" && action(r) != "broadcastoptions" {
			if err := a.requireScopedUser(r.ctx(), a.db, scope, uid); err != nil {
				return nil, err
			}
		}
	}
	whereUser := "user_id=? AND delete_time=0"
	if r.uid() != 1 && action(r) != "index" && action(r) != "detail" && action(r) != "checkinhistory" && action(r) != "add" && action(r) != "broadcast" && action(r) != "broadcastoptions" {
		if action(r) == "setrole" {
			return nil, deny()
		}
		if _, e := r.one("SELECT user_id FROM "+a.t("user")+" WHERE user_id=? AND role=0 AND user_id<>1 AND delete_time=0", uid); e != nil {
			return nil, deny()
		}
		whereUser += " AND role=0 AND user_id<>1"
	}
	switch action(r) {
	case "broadcastoptions":
		return a.broadcastManagedUserOptions(r, scope)
	case "broadcast":
		return a.broadcastManagedUsers(r, scope)
	case "index":
		ipFilter := strings.TrimSpace(r.s("ip"))
		searchIP, validSearchIP := parseRequestIP(ipFilter)
		if ipFilter != "" && (!validSearchIP || searchIP.Zone() != "") {
			return nil, r.fail("请输入有效的 IP 地址")
		}
		where := "delete_time=0"
		args := []any{}
		from := a.t("user")
		column := ""
		referralScope := strings.TrimSpace(r.s("referral_scope"))
		if referralScope != "" && referralScope != "direct" && referralScope != "all" {
			return nil, r.fail("下级范围无效")
		}
		mentorOnlyValue := strings.TrimSpace(r.s("mentor_only"))
		if mentorOnlyValue != "" && mentorOnlyValue != "0" && mentorOnlyValue != "1" {
			return nil, r.fail("导师筛选无效")
		}
		mentorOnly := mentorOnlyValue == "1"
		if !scope.Global {
			from += " u"
			column = "u."
			predicate, scopeArgs := scope.userPredicate("u")
			descendant := strings.TrimSuffix(strings.TrimPrefix(predicate, "("), ")")
			where = "u.delete_time=0 AND (u.user_id=? OR (" + descendant
			args = append(args, scope.AgentUserID)
			args = append(args, scopeArgs...)
			if referralScope == "direct" {
				where += " AND EXISTS (SELECT 1 FROM " + a.t("imgo_referral_path") + " scope_depth WHERE scope_depth.ancestor_user_id=? AND scope_depth.descendant_user_id=u.user_id AND scope_depth.depth=1)"
				args = append(args, scope.AgentUserID)
			}
			where += "))"
		}
		if mentorOnly {
			where += " AND EXISTS (SELECT 1 FROM " + a.t("imgo_admin_role") + " mentor_filter WHERE mentor_filter.role_id=" + column + "admin_role_id AND mentor_filter.status=1 AND mentor_filter.agent_mode=1)"
		}
		if username := strings.TrimSpace(r.s("keywords")); username != "" {
			match := column + "account=?"
			exactWhere := where + " AND " + column + "account=?"
			exactArgs := append(append([]any{}, args...), username)
			if scope.Global && referralScope != "" {
				exactWhere = "delete_time=0 AND account=?"
				exactArgs = []any{username}
			}
			exact, err := r.one("SELECT COUNT(*) n FROM "+from+" WHERE "+exactWhere, exactArgs...)
			if err != nil {
				return nil, err
			}
			value := username
			if number(exact["n"]) == 0 {
				match = column + "account LIKE ? ESCAPE '!'"
				value = "%" + strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(username) + "%"
			}
			if !scope.Global || referralScope == "" {
				where += " AND " + match
			} else {
				where += " AND user_id IN (SELECT p.descendant_user_id FROM " + a.t("imgo_referral_path") + " p JOIN " + a.t("user") + " inviter ON inviter.user_id=p.ancestor_user_id WHERE inviter." + match + " AND inviter.delete_time=0"
				if referralScope == "direct" {
					where += " AND p.depth=1"
				}
				where += ")"
			}
			args = append(args, value)
		} else if scope.Global && referralScope != "" {
			return nil, r.fail("请输入用户名后查询下级")
		}
		ipFields := []string{"register_ip", "last_login_ip", "last_chat_ip"}
		if validSearchIP {
			conditions := make([]string, 0, len(ipFields))
			for _, field := range ipFields {
				condition := column + field + "=?"
				if searchIP.Is6() {
					condition = "INET6_ATON(" + column + field + ")=INET6_ATON(?)"
				}
				conditions = append(conditions, condition)
				args = append(args, searchIP.String())
			}
			where += " AND (" + strings.Join(conditions, " OR ") + ")"
		}
		n, e := r.one("SELECT COUNT(*) n FROM "+from+" WHERE "+where, args...)
		if e != nil {
			return nil, e
		}
		r.count = number(n["n"])
		limit, offset := r.pagination()
		order := "user_id"
		if candidate := r.s("order_field"); candidate == "create_time" || candidate == "last_login_time" || candidate == "login_count" {
			order = candidate
		}
		direction := "DESC"
		if r.n("order_type") == 1 {
			direction = "ASC"
		}
		selectColumns := "*"
		if !scope.Global {
			selectColumns = "u.*"
		}
		orderBy := column + order + " " + direction
		listArgs := append([]any{}, args...)
		if !scope.Global {
			orderBy = "(u.user_id=?) DESC," + orderBy
			listArgs = append(listArgs, scope.AgentUserID)
		}
		list, e := r.list("SELECT "+selectColumns+" FROM "+from+" WHERE "+where+" ORDER BY "+orderBy+" LIMIT ? OFFSET ?", append(listArgs, limit, offset)...)
		if e != nil {
			return nil, e
		}
		if e = a.memberCheckInSummaries(r, list); e != nil {
			return nil, e
		}
		if e = a.memberWalletSummaries(r, list); e != nil {
			return nil, e
		}
		if e = a.memberReferralSummaries(r, list); e != nil {
			return nil, e
		}
		if e = a.attachAdminRoleNames(r, list); e != nil {
			return nil, e
		}
		if e = a.memberMentorSummaries(r, list); e != nil {
			return nil, e
		}
		for _, u := range list {
			u["is_self"] = int64(0)
			if !scope.Global && number(u["user_id"]) == r.uid() {
				u["is_self"] = int64(1)
			}
			delete(u, "password")
			delete(u, "salt")
			u["avatar"] = a.userAvatar(u)
			u["location"] = a.location(u["last_login_ip"])
			u["reg_location"] = a.location(u["register_ip"])
			if validSearchIP {
				matches := make([]string, 0, len(ipFields))
				for _, field := range ipFields {
					if stored, valid := parseRequestIP(str(u[field])); valid && stored == searchIP {
						matches = append(matches, field)
					}
				}
				u["ip_matches"] = matches
			}
		}
		return list, nil
	case "detail":
		u, e := r.one("SELECT * FROM "+a.t("user")+" WHERE user_id=? AND delete_time=0", uid)
		if e != nil {
			return nil, e
		}
		if e = a.memberCheckInSummaries(r, []M{u}); e != nil {
			return nil, e
		}
		if e = a.memberWalletSummaries(r, []M{u}); e != nil {
			return nil, e
		}
		if e = a.memberReferralSummaries(r, []M{u}); e != nil {
			return nil, e
		}
		if e = a.attachAdminRoleNames(r, []M{u}); e != nil {
			return nil, e
		}
		if e = a.memberMentorSummaries(r, []M{u}); e != nil {
			return nil, e
		}
		delete(u, "salt")
		u["password"] = ""
		u["avatar"] = a.userAvatar(u)
		u["location"] = a.location(u["last_login_ip"])
		u["reg_location"] = a.location(u["register_ip"])
		return u, nil
	case "checkinhistory":
		if uid < 1 {
			return nil, r.fail("用户ID无效")
		}
		if _, e := r.one("SELECT user_id FROM "+a.t("user")+" WHERE user_id=? AND delete_time=0", uid); e != nil {
			return nil, e
		}
		r.c.Header("Cache-Control", "no-store")
		n, e := r.one("SELECT COUNT(*) n FROM "+a.t("imgo_check_in")+" WHERE user_id=?", uid)
		if e != nil {
			return nil, e
		}
		r.count = number(n["n"])
		limit, offset := r.pagination()
		return r.list("SELECT DATE_FORMAT(sign_date,'%Y-%m-%d') sign_date,created_at signed_at,cycle_day,reward_cents FROM "+a.t("imgo_check_in")+" WHERE user_id=? ORDER BY sign_date DESC LIMIT ? OFFSET ?", uid, limit, offset)
	case "batchadd":
		return a.batchAddUsers(r, scope)
	case "batchstatus":
		return a.batchUserTaskStatus(r)
	case "add":
		limits, e := userLimits(r.p)
		if e != nil {
			return nil, e
		}
		tx, e := a.db.BeginTx(r.ctx(), nil)
		if e != nil {
			return nil, e
		}
		defer tx.Rollback()
		inviterID, e := a.memberAddInviter(r, tx, scope)
		if e != nil {
			return nil, e
		}
		id, e := a.createUser(r.ctx(), tx, r.p, a.clientIP(r.c))
		if e != nil {
			return nil, e
		}
		if inviterID > 0 {
			if e = a.bindInviter(r.ctx(), tx, id, inviterID); e != nil {
				return nil, e
			}
		}
		if len(limits) > 0 {
			if e = update(r.ctx(), tx, a.t("user"), limits, "user_id=?", id); e != nil {
				return nil, e
			}
		}
		if e = tx.Commit(); e != nil {
			return nil, e
		}
		return M{"user_id": id}, nil
	case "setremark":
		remark := r.s("remark")
		if len([]rune(remark)) > 191 {
			return nil, r.fail("备注最多191个字")
		}
		if _, err := r.one("SELECT user_id FROM "+a.t("user")+" WHERE "+whereUser, uid); err != nil {
			return nil, err
		}
		return nil, update(r.ctx(), a.db, a.t("user"), M{"remark": remark}, whereUser, uid)
	case "setinvitecode":
		return a.setMemberInviteCode(r, uid, whereUser, scope)
	case "setgroupfriendadd":
		return a.setGroupFriendAddPermission(r, uid, whereUser)
	case "setwithdrawal":
		return a.setMemberWithdrawalPermission(r, uid, whereUser)
	case "edit":
		if uid == 1 && r.uid() != 1 {
			return nil, deny()
		}
		limits, err := userLimits(r.p)
		if err != nil {
			return nil, err
		}
		p := pick(r.p, "account", "realname", "email", "remark", "sex", "friend_limit", "group_limit", "cs_uid", "status")
		for k, v := range limits {
			p[k] = v
		}
		if name, ok := p["realname"]; ok {
			p["name_py"] = namePinyin(str(name))
		}
		if uid == 1 {
			p["role"] = 1
			p["status"] = 1
		}
		if s, ok := p["account"]; ok && (len(str(s)) < 3 || len(str(s)) > 32) {
			return nil, r.fail("账号长度无效")
		}
		if v, ok := p["cs_uid"]; ok && number(v) == uid {
			return nil, r.fail("不能将自己设为专属客服")
		}
		e := update(r.ctx(), a.db, a.t("user"), p, whereUser, uid)
		if e == nil {
			e = a.revoke(r.ctx(), uid)
		}
		return nil, e
	case "setrole", "setstatus":
		if uid == 1 {
			return nil, r.fail("不能停用或修改初始管理员角色")
		}
		if action(r) == "setrole" {
			roleID := r.n("admin_role_id")
			if roleID < 0 {
				return nil, r.fail("角色无效")
			}
			legacyRole := int64(0)
			if roleID > 0 {
				if _, e := r.one("SELECT role_id FROM "+a.t("imgo_admin_role")+" WHERE role_id=? AND status=1", roleID); e != nil {
					return nil, r.fail("角色不存在或已禁用")
				}
				legacyRole = 2
			}
			e := update(r.ctx(), a.db, a.t("user"), M{"admin_role_id": roleID, "role": legacyRole}, whereUser, uid)
			if e == nil {
				e = a.revoke(r.ctx(), uid)
			}
			return nil, e
		}
		value := r.n("status")
		if value < 0 || value > 1 {
			return nil, r.fail("参数无效")
		}
		e := update(r.ctx(), a.db, a.t("user"), M{"status": value}, whereUser, uid)
		if e == nil {
			e = a.revoke(r.ctx(), uid)
		}
		return nil, e
	case "editpassword":
		hash, e := hashPassword(r.s("password"))
		if e != nil {
			return nil, r.fail(e.Error())
		}
		target, e := r.one("SELECT account FROM "+a.t("user")+" WHERE "+whereUser, uid)
		if e != nil {
			return nil, e
		}
		if e = update(r.ctx(), a.db, a.t("user"), M{"password": hash, "salt": ""}, whereUser, uid); e != nil {
			return nil, e
		}
		// A successful administrator reset must also unlock the account. Otherwise
		// the old failed-password counter rejects the newly assigned password for
		// up to five minutes, which makes a successful reset appear ineffective.
		a.get("login-fail:"+str(target["account"]), true)
		if e = a.revoke(r.ctx(), uid); e != nil {
			return nil, e
		}
		a.queueSystemAlert(systemAlertEvent{Type: "member_password", OccurredAt: time.Now(), IP: a.clientIP(r.c), Actor: systemAlertUserIdentity(r.user), ActorID: r.uid(), TargetID: uid, Detail: "后台修改成员登录密码"})
		return nil, nil
	case "del":
		if uid <= 1 {
			return nil, deny()
		}
		n, e := r.one("SELECT COUNT(*) n FROM "+a.t("group")+" WHERE owner_id=? AND status=1", uid)
		if e != nil {
			return nil, e
		}
		if number(n["n"]) > 0 {
			return nil, r.fail("请先转让或解散该用户的群聊")
		}
		tx, e := a.db.BeginTx(r.ctx(), nil)
		if e != nil {
			return nil, e
		}
		defer tx.Rollback()
		if !scope.Global {
			if e = a.requireScopedUser(r.ctx(), tx, scope, uid); e != nil {
				return nil, e
			}
		}
		if _, e = one(r.ctx(), tx, "SELECT user_id FROM "+a.t("user")+" WHERE "+whereUser+" FOR UPDATE", uid); e != nil {
			return nil, deny()
		}
		if e = update(r.ctx(), tx, a.t("user"), M{"status": 0, "delete_time": time.Now().Unix()}, "user_id=?", uid); e != nil {
			return nil, e
		}
		if _, e = tx.ExecContext(r.ctx(), "DELETE FROM "+a.t("friend")+" WHERE create_user=? OR friend_user_id=?", uid, uid); e != nil {
			return nil, e
		}
		if _, e = tx.ExecContext(r.ctx(), "DELETE FROM "+a.t("group_user")+" WHERE user_id=?", uid); e != nil {
			return nil, e
		}
		if e = tx.Commit(); e != nil {
			return nil, e
		}
		return nil, a.revoke(r.ctx(), uid)
	}
	return nil, r.fail("未知操作")
}
func (a *App) manageGroup(r *request) (any, error) {
	scope, err := a.adminScope(r.ctx(), r.user)
	if err != nil {
		return nil, err
	}
	gid := groupID(r)
	if gid == 0 {
		gid = r.n("group_id")
	}
	var numberJoinGroup M
	if !scope.Global && action(r) != "index" {
		if action(r) == "setnumberjoin" {
			numberJoinGroup, err = r.one("SELECT owner_id,setting FROM "+a.t("group")+" WHERE group_id=? AND status=1 AND COALESCE(delete_time,0)=0", gid)
			if err != nil {
				return nil, err
			}
			if number(numberJoinGroup["owner_id"]) != r.uid() {
				return nil, deny()
			}
		} else if err := a.requireScopedGroup(r.ctx(), a.db, scope, gid); err != nil {
			return nil, err
		}
		targets := []int64{}
		switch action(r) {
		case "changeowner", "delgroupuser", "setmanager":
			targets = []int64{r.n("user_id")}
		case "addgroupuser":
			targets = ids(r.p["user_ids"])
		}
		for _, uid := range targets {
			if err := a.requireScopedUser(r.ctx(), a.db, scope, uid); err != nil {
				// A group owner may promote any member of that group even when the
				// member is outside the owner's referral tree. The normal group
				// handler rechecks both ownership and target membership.
				if action(r) == "setmanager" {
					group, groupErr := r.one("SELECT owner_id FROM "+a.t("group")+" WHERE group_id=? AND status=1 AND COALESCE(delete_time,0)=0", gid)
					if groupErr != nil {
						return nil, groupErr
					}
					if number(group["owner_id"]) == r.uid() {
						return a.group(r)
					}
				}
				return nil, err
			}
		}
	}
	switch action(r) {
	case "index":
		where := "g.status=1 AND COALESCE(g.delete_time,0)=0"
		args := []any{}
		if !scope.Global {
			predicate, params := a.groupScopePredicate(scope, "g")
			where += " AND " + predicate
			args = append(args, params...)
		}
		if r.s("keywords") != "" {
			where += " AND g.name LIKE ?"
			args = append(args, "%"+r.s("keywords")+"%")
		}
		n, e := r.one("SELECT COUNT(*) n FROM "+a.t("group")+" g WHERE "+where, args...)
		if e != nil {
			return nil, e
		}
		r.count = number(n["n"])
		limit, offset := r.pagination()
		list, e := r.list("SELECT g.*,(SELECT COUNT(*) FROM "+a.t("group_user")+" gu WHERE gu.group_id=g.group_id AND gu.status=1) AS user_count FROM "+a.t("group")+" g WHERE "+where+" ORDER BY g.group_id DESC LIMIT ? OFFSET ?", append(args, limit, offset)...)
		if e != nil {
			return nil, e
		}
		for _, g := range list {
			g["id"] = "group-" + str(g["group_id"])
			g["avatar"] = a.groupAvatarURL(number(g["group_id"]))
			g["number_join"] = number(obj(g["setting"])["number_join"])
			g["can_set_number_join"] = r.uid() == 1 || number(g["owner_id"]) == r.uid()
			u, e := r.one("SELECT user_id,realname,avatar FROM "+a.t("user")+" WHERE user_id=?", g["owner_id"])
			if e == nil {
				g["owner_id_info"] = a.safeUser(u)
			}
		}
		return list, nil
	case "setnumberjoin":
		if numberJoinGroup == nil {
			if r.uid() != 1 {
				return nil, deny()
			}
			numberJoinGroup, err = r.one("SELECT owner_id,setting FROM "+a.t("group")+" WHERE group_id=? AND status=1 AND COALESCE(delete_time,0)=0", gid)
			if err != nil {
				return nil, err
			}
		}
		enabled := r.n("enabled")
		if enabled != 0 && enabled != 1 {
			return nil, r.fail("开关值无效")
		}
		setting := obj(numberJoinGroup["setting"])
		setting["number_join"] = enabled
		if err = update(r.ctx(), a.db, a.t("group"), M{"setting": js(setting)}, "group_id=? AND status=1 AND COALESCE(delete_time,0)=0", gid); err != nil {
			return nil, err
		}
		a.groupEvent(r.ctx(), gid, "groupSetting", M{"group_id": "group-" + fmt.Sprint(gid), "setting": setting})
		return M{"group_id": gid, "number_join": enabled}, nil
	case "changeowner":
		return nil, a.changeOwner(r, gid, r.n("user_id"), scope)
	case "del":
		return nil, a.deleteGroup(r, gid, scope)
	case "addgroupuser":
		g, e := r.one("SELECT * FROM "+a.t("group")+" WHERE group_id=? AND status=1", gid)
		if e != nil {
			return nil, e
		}
		return nil, a.addMembers(r, g, ids(r.p["user_ids"]), scope)
	case "broadcast":
		return a.broadcastGroupMembers(r, scope, gid)
	case "delgroupuser":
		g, e := r.one("SELECT owner_id FROM "+a.t("group")+" WHERE group_id=?", gid)
		if e != nil {
			return nil, e
		}
		uid := r.n("user_id")
		if uid == number(g["owner_id"]) {
			return nil, r.fail("请先转让群主")
		}
		where, args := a.groupMemberScopeWhere(scope, gid, uid)
		changed, e := a.scopedResourceWrite(r, scope, func(db DB) (sql.Result, error) {
			return db.ExecContext(r.ctx(), "DELETE FROM "+a.t("group_user")+" WHERE "+where, args...)
		}, func(db DB) error { return a.requireScopedGroupTarget(r.ctx(), db, scope, gid, uid) })
		if e == nil && changed {
			a.hub.send([]int64{uid}, "removeUser", M{"group_id": "group-" + fmt.Sprint(gid), "user_id": uid})
		}
		return nil, e
	case "setmanager":
		role := r.n("role")
		if role != 2 && role != 3 {
			return nil, r.fail("角色无效")
		}
		where, args := a.groupMemberScopeWhere(scope, gid, r.n("user_id"))
		_, err := a.scopedResourceWrite(r, scope, func(db DB) (sql.Result, error) {
			return updateResult(r.ctx(), db, a.t("group_user"), M{"role": role}, where+" AND role<>1", args...)
		}, func(db DB) error { return a.requireScopedGroupTarget(r.ctx(), db, scope, gid, r.n("user_id")) })
		return nil, err
	}
	return nil, r.fail("未知操作")
}
func (a *App) manageConfig(r *request) (any, error) {
	switch action(r) {
	case "getcheckinsettings", "setcheckinsettings":
		return a.manageCheckInSettings(r)
	case "getsystemalert", "setsystemalert", "testsystemalert":
		return a.manageSystemAlert(r)
	case "getwithdrawalsettings":
		if r.uid() != 1 {
			return nil, deny()
		}
		return a.config(r.ctx(), "withdrawal"), nil
	case "setwithdrawalsettings":
		if r.uid() != 1 {
			return nil, deny()
		}
		value, err := normalizeWithdrawalConfig(r.p)
		if err != nil {
			return nil, err
		}
		existing, err := r.one("SELECT id FROM "+a.t("config")+" WHERE name=?", "withdrawal")
		if errors.Is(err, sql.ErrNoRows) {
			_, err = insert(r.ctx(), a.db, a.t("config"), M{"name": "withdrawal", "value": js(value), "create_user": r.uid(), "create_time": time.Now().Unix(), "status": 1})
		} else if err == nil {
			err = update(r.ctx(), a.db, a.t("config"), M{"value": js(value), "update_time": time.Now().Unix()}, "id=?", existing["id"])
		}
		return value, err
	}
	switch action(r) {
	case "setconfig", "sendtestemail", "getinvitelink":
		if err := a.requireGlobalAdminScope(r); err != nil {
			return nil, err
		}
	}
	name := r.s("name")
	switch action(r) {
	case "getsecurity":
		return M{"google_auth_enabled": a.googleAuthEnabled(), "ip_whitelist_enabled": a.loginIPWhitelistEnabled(), "ip_whitelist": a.loginIPWhitelistRules(), "current_ip": a.clientIP(r.c)}, nil
	case "setsecurity":
		if _, exists := r.p["google_auth_enabled"]; exists {
			enabledText := strings.TrimSpace(r.s("google_auth_enabled"))
			if enabledText != "0" && enabledText != "1" && enabledText != "false" && enabledText != "true" {
				return nil, r.fail("谷歌验证开关无效")
			}
			enabled := enabledText == "1" || enabledText == "true"
			a.googleAuthMu.Lock()
			disconnected, err := a.setGoogleAuthEnabled(r.ctx(), r.uid(), enabled)
			if err == nil {
				a.googleAuthOn.Store(enabled)
			}
			a.googleAuthMu.Unlock()
			if err != nil {
				return nil, err
			}
			for _, uid := range disconnected {
				a.hub.disconnectUser(uid)
			}
			return M{"google_auth_enabled": enabled, "ip_whitelist_enabled": a.loginIPWhitelistEnabled(), "ip_whitelist": a.loginIPWhitelistRules()}, nil
		}
		if _, exists := r.p["ip_whitelist_enabled"]; exists {
			r.auditBefore = M{
				"ip_whitelist_enabled": a.loginIPWhitelistEnabled(),
				"ip_whitelist":         append([]string(nil), a.loginIPWhitelistRules()...),
			}
			enabledText := strings.TrimSpace(r.s("ip_whitelist_enabled"))
			if enabledText != "0" && enabledText != "1" && enabledText != "false" && enabledText != "true" {
				return nil, r.fail("IP 白名单开关无效")
			}
			rules, err := normalizeLoginIPRules(r.s("ip_whitelist"))
			if err != nil {
				return nil, err
			}
			enabled := enabledText == "1" || enabledText == "true"
			currentIP := a.clientIP(r.c)
			a.googleAuthMu.Lock()
			revoked, err := a.setLoginIPWhitelist(r.ctx(), r.uid(), r.claims.SID, currentIP, enabled, rules)
			if err == nil {
				a.storeLoginIPWhitelist(enabled, rules)
			}
			a.googleAuthMu.Unlock()
			if err != nil {
				return nil, err
			}
			for _, sid := range revoked {
				a.hub.disconnectSession(sid)
			}
			return M{"google_auth_enabled": a.googleAuthEnabled(), "ip_whitelist_enabled": enabled, "ip_whitelist": rules, "current_ip": currentIP}, nil
		}
		return nil, r.fail("缺少安全设置参数")
	case "getinfo", "getconfig":
		if name == "systemAlert" || name == "withdrawal" {
			return nil, deny()
		}
		return a.config(r.ctx(), name), nil
	case "getallconfig":
		return r.list("SELECT * FROM " + a.t("config") + " WHERE status=1 AND name NOT IN ('systemAlert','withdrawal') ORDER BY id")
	case "setconfig":
		valid := map[string]bool{"sysInfo": true, "chatInfo": true, "fileUpload": true, "compass": true, "checkIn": true, "email": true, "smtp": true, "appVersion": true, "sms": true}
		if !valid[name] {
			return nil, r.fail("配置名称无效")
		}
		v := obj(r.p["value"])
		if len(v) == 0 {
			return nil, r.fail("配置必须是 JSON 对象")
		}
		if name == "sysInfo" {
			if region, exists := v["registrationRegion"]; exists {
				switch str(region) {
				case "all":
				case "cn":
					if a.ipdb == nil {
						return nil, r.fail("请先加载 IP 地区库")
					}
				default:
					return nil, r.fail("注册地区配置无效")
				}
			}
			if raw, exists := v["clientDownloadUrl"]; exists {
				target := strings.TrimSpace(str(raw))
				if err := validateClientDownloadURL(target); err != nil {
					return nil, err
				}
				v["clientDownloadUrl"] = target
			}
		}
		if name == "chatInfo" {
			if role, ok := v["groupCreateRole"]; ok && str(role) != groupCreateRoleAll && str(role) != groupCreateRoleMentor {
				return nil, r.fail("建群权限配置无效")
			}
			group := obj(v["autoAddGroup"])
			if len(group) > 0 {
				if _, err := a.validateAutoGroupSetting(r.ctx(), a.db, group, nil); err != nil {
					return nil, err
				}
			}
		}
		if name == "checkIn" {
			var err error
			v, err = normalizeCheckInConfig(v)
			if err != nil {
				return nil, err
			}
		}
		if name == "fileUpload" {
			direct := str(v["directUpload"])
			if direct == "" {
				direct = "0"
			}
			if direct != "0" && direct != "1" {
				return nil, r.fail("客户端直传 OSS 开关配置无效")
			}
			v["directUpload"] = direct
			if direct == "1" && str(v["disk"]) != "aliyun" {
				return nil, r.fail("客户端直传仅支持阿里云 OSS，请先将储存位置设为阿里云")
			}
			if direct == "1" {
				aliyun := obj(v["aliyun"])
				domain, err := normalizeAliyunCNAME(str(aliyun["domain"]))
				if err != nil {
					return nil, err
				}
				aliyun["domain"] = domain
				v["aliyun"] = aliyun
			}
			if str(v["disk"]) != "local" {
				if _, err := newObjectStore(str(v["disk"]), obj(v[str(v["disk"])])); err != nil {
					return nil, err
				}
			}
		}
		existing, e := r.one("SELECT id FROM "+a.t("config")+" WHERE name=?", name)
		if e == sql.ErrNoRows {
			_, e = insert(r.ctx(), a.db, a.t("config"), M{"name": name, "value": js(v), "create_user": r.uid(), "create_time": time.Now().Unix(), "status": 1})
		} else if e == nil {
			e = update(r.ctx(), a.db, a.t("config"), M{"value": js(v), "update_time": time.Now().Unix()}, "id=?", existing["id"])
		}
		if e == nil && (name == "sysInfo" || name == "chatInfo") {
			safe := M{}
			for k, val := range v {
				safe[k] = val
			}
			delete(safe, "stunPass")
			a.hub.broadcast("updateConfig", M{"name": name, "value": safe})
		}
		if e == nil && name == "fileUpload" {
			safe := pick(v, "size", "videoSize", "preview", "fileExt")
			safe["directUpload"] = directUploadCapability(v)
			a.hub.broadcast("updateConfig", M{"name": name, "value": safe})
		}
		return nil, e
	case "getinvitelink":
		token := randomID()
		a.put("invite:"+token, r.uid(), 48*time.Hour)
		return a.inviteURL(token), nil
	case "sendtestemail":
		return nil, a.sendMail(r.s("email"), "Imgo 邮件测试", "邮件服务连接成功。")
	}
	return nil, r.fail("未知操作")
}

func validateAutoGroupUserMax(value any) error {
	limit, err := strconv.ParseInt(str(value), 10, 64)
	if err != nil || limit < 5 || limit > 10000 {
		return clientError{"自动加入群聊的成员上限必须是 5 到 10000 的整数", 400}
	}
	return nil
}
func (a *App) manageIndex(r *request) (any, error) {
	if action(r) != "noticelist" {
		if err := a.requireGlobalAdminScope(r); err != nil {
			return nil, err
		}
	}
	switch action(r) {
	case "noticelist":
		n, e := r.one("SELECT COUNT(*) n FROM " + a.t("message") + " WHERE chat_identify='admin_notice' AND status=1")
		if e != nil {
			return nil, e
		}
		r.count = number(n["n"])
		limit, offset := r.pagination()
		list, e := r.list("SELECT * FROM "+a.t("message")+" WHERE chat_identify='admin_notice' AND status=1 ORDER BY msg_id DESC LIMIT ? OFFSET ?", limit, offset)
		if e != nil {
			return nil, e
		}
		for _, m := range list {
			m["title"] = obj(m["extends"])["title"]
			m["content"], e = decryptContent(a.cfg.ChatKey, str(m["content"]))
			if e != nil {
				return nil, e
			}
		}
		return list, nil
	case "delnotice":
		return nil, r.exec("UPDATE "+a.t("message")+" SET status=0 WHERE msg_id=? AND chat_identify='admin_notice'", r.n("id"))
	case "publishnotice":
		if r.s("title") == "" || len([]rune(r.s("title"))) > 200 || len(r.s("content")) > 100000 {
			return nil, r.fail("标题或内容长度无效")
		}
		content, e := encryptContent(a.cfg.ChatKey, sanitizeText(r.s("content")))
		if e != nil {
			return nil, e
		}
		p := M{"content": content, "extends": js(M{"title": r.s("title"), "notice": sanitizeText(r.s("content"))})}
		id := r.n("msgId")
		if id > 0 {
			e = update(r.ctx(), a.db, a.t("message"), p, "msg_id=? AND chat_identify='admin_notice'", id)
		} else {
			p["id"] = randomID()[:32]
			p["from_user"] = r.uid()
			p["to_user"] = 0
			p["chat_identify"] = "admin_notice"
			p["type"] = "text"
			p["is_group"] = 2
			p["is_read"] = 1
			p["is_last"] = 1
			p["status"] = 1
			p["create_time"] = time.Now().Unix()
			id, e = insert(r.ctx(), a.db, a.t("message"), p)
		}
		if e == nil {
			a.hub.broadcast("simple", M{"toContactId": "admin_notice", "content": r.s("title"), "msg_id": id, "type": "text", "is_group": 2, "sendTime": time.Now().UnixMilli(), "fromUser": a.safeUser(r.user), "extends": obj(p["extends"])})
		}
		return M{"msg_id": id}, e
	case "clearmessage":
		return nil, r.exec("UPDATE " + a.t("message") + " SET status=0 WHERE chat_identify<>'admin_notice'")
	}
	return nil, r.fail("未知操作")
}
func (a *App) manageMessage(r *request) (any, error) {
	if action(r) == "index" {
		return a.messageList(r, true)
	}
	scope, err := a.adminScope(r.ctx(), r.user)
	if err != nil {
		return nil, err
	}
	switch action(r) {
	case "getcontacts":
		uid := r.n("user_id")
		if !scope.Global {
			if err := a.requireScopedUser(r.ctx(), a.db, scope, uid); err != nil {
				return nil, err
			}
		}
		u, e := r.one("SELECT * FROM "+a.t("user")+" WHERE user_id=? AND delete_time=0", uid)
		if e != nil {
			return nil, e
		}
		copy := *r
		copy.user = u
		out, e := a.contacts(&copy, uid, scope)
		r.count = copy.count
		return out, e
	case "dealmsg":
		where, args := "id=?", []any{r.s("id")}
		if !scope.Global {
			predicate, params := a.messageScopePredicate(scope, a.t("message"))
			where += " AND " + predicate
			args = append(args, params...)
		}
		m, e := r.one("SELECT * FROM "+a.t("message")+" WHERE "+where, args...)
		if e == sql.ErrNoRows && !scope.Global {
			return nil, deny()
		}
		if e != nil {
			return nil, e
		}
		event, content := "updateMessage", "此消息已被管理员屏蔽"
		changes := M{"status": 0}
		if r.n("dealType") == 1 {
			event = "delMessage"
		} else {
			encrypted, err := encryptContent(a.cfg.ChatKey, content)
			if err != nil {
				return nil, err
			}
			changes = M{"content": encrypted, "type": "text"}
		}
		changed, e := a.scopedResourceWrite(r, scope, func(db DB) (sql.Result, error) {
			return updateResult(r.ctx(), db, a.t("message"), changes, where, args...)
		}, func(db DB) error { return a.requireCurrentScopedMessage(r.ctx(), db, scope, r.s("id")) })
		if e == nil && changed {
			a.messageEvent(r.ctx(), m, event, M{"id": m["id"], "content": content})
		}
		return nil, e
	}
	return nil, r.fail("未知操作")
}
func (a *App) task(r *request) (any, error) {
	switch action(r) {
	case "settaskconfig", "starttask", "stoptask", "cleartasklog":
		if err := a.requireGlobalAdminScope(r); err != nil {
			return nil, err
		}
	}
	switch action(r) {
	case "gettasklist":
		c, e := a.loadMaintenance(r.ctx())
		if e != nil {
			return nil, e
		}
		status := "stop"
		if number(c["enabled"]) == 1 {
			status = "active"
		}
		return []M{{"name": "schedule", "remark": "Go 定时清理任务", "status": status, "pid": 0, "settings": maintenanceView(c)}, {"name": "worker", "remark": "Go WebSocket 服务（随主服务运行）", "status": "active", "pid": 0}}, nil
	case "settaskconfig":
		return a.configureMaintenance(r, nil)
	case "starttask":
		enabled := true
		return a.configureMaintenance(r, &enabled)
	case "stoptask":
		enabled := false
		return a.configureMaintenance(r, &enabled)
	case "gettasklog", "cleartasklog":
		a.maintenanceMu.Lock()
		defer a.maintenanceMu.Unlock()
		c, e := a.loadMaintenance(r.ctx())
		if e != nil {
			return nil, e
		}
		if action(r) == "cleartasklog" {
			c["logs"] = []any{}
			return nil, a.saveMaintenance(r.ctx(), a.db, c)
		}
		lines := []string{}
		if logs, ok := c["logs"].([]any); ok {
			for _, line := range logs {
				lines = append(lines, str(line))
			}
		}
		return strings.Join(lines, "\n"), nil
	}
	return nil, r.fail("未知操作")
}

var _ = strings.TrimSpace

// Keep administrative quotas out of the public registration allowlist.
func userLimits(p M) (M, error) {
	out := M{}
	for _, key := range []string{"friend_limit", "group_limit"} {
		if value, ok := p[key]; ok {
			n := number(value)
			if n < -1 || n > 1000 || str(value) != fmt.Sprint(n) {
				return nil, clientError{"好友和群聊上限必须是 -1 到 1000 的整数", 400}
			}
			out[key] = n
		}
	}
	return out, nil
}
