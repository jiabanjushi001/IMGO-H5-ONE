package server

import (
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
)

const maxGroupCandidatePage = 100

var candidatePhone = regexp.MustCompile(`[0-9]{11}`)

func maskCandidatePhone(phone string) string {
	return phone[:3] + "****" + phone[7:]
}

// A backend role must have group-management permission before it can read
// account fields or enumerate candidates beyond its own friends.
func (a *App) groupDirectoryScope(r *request) (*adminScope, error) {
	err := a.authorizeManage(r.ctx(), r.user, "manage.groups")
	if err != nil {
		var rejected clientError
		if errors.As(err, &rejected) && rejected.code == 403 {
			return nil, nil
		}
		return nil, err
	}
	scope, err := a.adminScope(r.ctx(), r.user)
	return &scope, err
}

func (a *App) groupCandidateList(r *request, gid int64) (out []M, err error) {
	defer func() { a.auditGroupCandidateRead(r, gid, len(out), err) }()
	if r.claims.SID != "" && !a.allow("group-directory-session:"+r.claims.SID, 350*time.Millisecond) {
		return nil, clientError{"查询过于频繁，请稍后再试", 429}
	}

	if gid > 0 {
		member, err := a.member(r.ctx(), a.db, gid, r.uid())
		if err != nil || !canInviteGroupMember(number(member["role"]), number(obj(member["group_setting"])["manager_invite"])) {
			return nil, deny()
		}
	}
	scope, err := a.groupDirectoryScope(r)
	if err != nil {
		return nil, err
	}

	where := " FROM " + a.t("user") + " u WHERE u.status=1 AND u.delete_time=0 AND u.user_id<>?"
	args := []any{r.uid()}
	if gid > 0 {
		where += " AND NOT EXISTS (SELECT 1 FROM " + a.t("group_user") + " existing WHERE existing.group_id=? AND existing.user_id=u.user_id AND existing.status=1)"
		args = append(args, gid)
	}
	if scope == nil || !scope.Global {
		audience := groupInviteAudience{InviterID: r.uid(), DescendantScope: scope}
		predicate, params := a.groupInviteAudiencePredicate(audience, "u", false)
		if gid == 0 && scope != nil {
			predicate, params = scope.userPredicate("u")
		}
		where += " AND " + predicate
		args = append(args, params...)
	}

	if keyword := strings.TrimSpace(r.s("keywords")); keyword != "" {
		pattern := "%" + strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(keyword) + "%"
		if scope == nil {
			where += " AND u.realname LIKE ? ESCAPE '!'"
			args = append(args, pattern)
		} else {
			where += " AND (u.realname LIKE ? ESCAPE '!' OR u.account LIKE ? ESCAPE '!')"
			args = append(args, pattern, pattern)
		}
	}
	if excluded := ids(r.p["user_ids"]); len(excluded) > 0 {
		if len(excluded) > 2000 {
			return nil, r.fail("排除成员过多")
		}
		where += " AND u.user_id NOT IN (" + marks(len(excluded)) + ")"
		args = append(args, values(excluded)...)
	}

	limit, _ := r.pagination()
	if limit > maxGroupCandidatePage {
		limit = maxGroupCandidatePage
	}
	total, err := r.one("SELECT COUNT(*) n"+where, args...)
	if err != nil {
		return nil, err
	}
	r.count = number(total["n"])
	out = []M{}
	if r.count == 0 || r.page-1 > (r.count-1)/limit {
		return out, nil
	}
	fields := "user_id,account,realname"
	if scope != nil {
		fields += ",avatar,name_py"
	}
	list, err := r.list("SELECT "+fields+where+" ORDER BY u.user_id LIMIT ? OFFSET ?", append(args, limit, (r.page-1)*limit)...)
	if err != nil {
		return nil, err
	}
	for _, row := range list {
		if scope != nil {
			item := a.safeUser(row)
			item["member_label"] = str(row["realname"]) + "（" + str(row["account"]) + "）"
			out = append(out, item)
			continue
		}
		name := candidatePhone.ReplaceAllStringFunc(str(row["realname"]), maskCandidatePhone)
		item := M{"id": row["user_id"], "user_id": row["user_id"], "displayName": name, "member_label": name}
		account := str(row["account"])
		if len(account) == 11 && candidatePhone.MatchString(account) {
			item["account"] = maskCandidatePhone(account)
		}
		out = append(out, item)
	}
	return out, nil
}

func (a *App) auditGroupCandidateRead(r *request, gid int64, count int, err error) {
	if a.log == nil {
		return
	}
	fields := []any{"user_id", r.uid(), "group_id", gid, "page", r.page, "rows", count, "success", err == nil}
	a.log.Info("群成员候选查询", fields...)
	if count == 0 {
		return
	}

	key := fmt.Sprintf("group-directory-volume:%d", r.uid())
	now := time.Now()
	a.mu.Lock()
	batch := a.cache[key]
	if !now.Before(batch.Expiry) {
		batch = cacheItem{int64(0), now.Add(time.Minute)}
	}
	previous := number(batch.Value)
	batch.Value = previous + int64(count)
	a.cache[key] = batch
	a.mu.Unlock()
	if previous < 500 && number(batch.Value) >= 500 {
		a.log.Warn("群成员候选查询量异常", "user_id", r.uid(), "rows_in_minute", batch.Value)
	}
}
