package server

import "strings"

func (a *App) duplicateMemberIPs(r *request) (any, error) {
	ipFilter := strings.TrimSpace(r.s("ip"))
	ip, valid := parseRequestIP(ipFilter)
	if ipFilter != "" && (!valid || ip.Zone() != "") {
		return nil, r.fail("请输入有效的 IP 地址")
	}
	scope, err := a.adminScope(r.ctx(), r.user)
	if err != nil {
		return nil, err
	}
	where := "u.delete_time=0"
	args := []any{}
	if !scope.Global {
		predicate, scopeArgs := scope.userPredicate("u")
		where += " AND (u.user_id=? OR " + predicate + ")"
		args = append(append(args, scope.AgentUserID), scopeArgs...)
	}

	// Normalize alternate IPv6 spellings before grouping. A member that has
	// used the same address for several activities contributes once per IP.
	observed := "SELECT u.user_id, INET6_ATON(CASE ip_source.n WHEN 1 THEN u.register_ip WHEN 2 THEN u.last_login_ip ELSE u.last_chat_ip END) AS ip_key" +
		" FROM " + a.t("user") + " u CROSS JOIN (SELECT 1 AS n UNION ALL SELECT 2 UNION ALL SELECT 3) ip_source WHERE " + where
	duplicates := " FROM (SELECT ip_key, COUNT(DISTINCT user_id) AS member_count FROM (" + observed + ") observed" +
		" WHERE ip_key IS NOT NULL"
	if valid {
		duplicates += " AND ip_key=INET6_ATON(?)"
		args = append(args, ip.String())
	}
	duplicates += " GROUP BY ip_key HAVING COUNT(DISTINCT user_id)>1) duplicates"
	total, err := r.one("SELECT COUNT(*) n"+duplicates, args...)
	if err != nil {
		return nil, err
	}
	r.count = number(total["n"])
	limit, _ := r.pagination()
	if r.count == 0 || r.page-1 > (r.count-1)/limit {
		return []M{}, nil
	}
	list, err := r.list("SELECT INET6_NTOA(ip_key) AS ip, member_count"+duplicates+
		" ORDER BY member_count DESC, ip_key ASC LIMIT ? OFFSET ?", append(args, limit, (r.page-1)*limit)...)
	if err != nil {
		return nil, err
	}
	for _, row := range list {
		row["region"] = a.location(row["ip"])
	}
	return list, nil
}
