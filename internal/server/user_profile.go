package server

import (
	"database/sql"
	"errors"
)

func (a *App) userProfile(r *request) (any, error) {
	uid := r.n("user_id")
	if uid == 0 {
		uid = r.uid()
	}
	full, err := a.profileAccess(r, uid)
	if err != nil {
		return nil, err
	}
	u, err := r.one("SELECT * FROM "+a.t("user")+" WHERE user_id=? AND status=1 AND delete_time=0", uid)
	if err != nil {
		return nil, err
	}
	profile := a.safeUser(u)
	if !full {
		delete(profile, "account")
		delete(profile, "name_py")
		delete(profile, "role")
		name := candidatePhone.ReplaceAllStringFunc(str(profile["displayName"]), maskCandidatePhone)
		profile["displayName"], profile["realname"] = name, name
	}
	profile["can_view_network_info"] = full && (r.uid() == 1 || number(r.user["admin_role_id"]) > 0 && uid != r.uid())
	if profile["can_view_network_info"] == true {
		profile["create_time"] = u["create_time"]
		profile["register_ip"] = u["register_ip"]
		profile["reg_location"] = a.location(u["register_ip"])
		profile["last_login_time"] = u["last_login_time"]
		profile["last_login_ip"] = u["last_login_ip"]
		profile["last_chat_time"] = u["last_chat_time"]
		profile["last_chat_ip"] = u["last_chat_ip"]
		profile["chat_location"] = a.location(u["last_chat_ip"])
		profile["location"] = a.location(u["last_login_ip"])
	}
	friend, err := r.one("SELECT friend_id,nickname,status FROM "+a.t("friend")+" WHERE create_user=? AND friend_user_id=?", r.uid(), uid)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}
	profile["friendInfo"], profile["friend"] = friend, friend
	return profile, nil
}

// Only the user themselves or an authorized backend operator gets the full
// profile. Friend and group relationships grant access to display fields.
func (a *App) profileAccess(r *request, uid int64) (bool, error) {
	if uid < 1 {
		return false, deny()
	}
	if uid == r.uid() {
		return true, nil
	}
	err := a.authorizeManage(r.ctx(), r.user, "manage.users")
	if err == nil {
		scope, scopeErr := a.adminScope(r.ctx(), r.user)
		if scopeErr != nil {
			return false, scopeErr
		}
		if scope.Global {
			return true, nil
		}
		err = a.requireScopedUser(r.ctx(), a.db, scope, uid)
		if err == nil {
			return true, nil
		}
	}
	var denied clientError
	if !errors.As(err, &denied) || denied.code != 403 {
		return false, err
	}
	if r.s("group_id") != "" {
		return false, a.requireGroupMemberInteraction(r, uid)
	}
	_, err = r.one("SELECT friend_id FROM "+a.t("friend")+" WHERE create_user=? AND friend_user_id=? AND status=1", r.uid(), uid)
	if err == nil || !errors.Is(err, sql.ErrNoRows) {
		return false, err
	}
	_, err = r.one("SELECT mine.group_id FROM "+a.t("group_user")+" mine JOIN "+a.t("group_user")+
		" peer ON peer.group_id=mine.group_id AND peer.user_id=? AND peer.status=1 JOIN "+a.t("group")+
		" g ON g.group_id=mine.group_id AND g.status=1 AND COALESCE(g.delete_time,0)=0 WHERE mine.user_id=? AND mine.status=1"+
		" AND (mine.role IN (1,2) OR ?=1 OR COALESCE(JSON_UNQUOTE(JSON_EXTRACT(g.setting,'$.profile')),'') IN ('1','true')) LIMIT 1",
		uid, r.uid(), number(r.user["group_friend_add"]))
	if errors.Is(err, sql.ErrNoRows) {
		return false, deny()
	}
	return false, err
}
