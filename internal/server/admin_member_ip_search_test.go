package server

import (
	"database/sql/driver"
	"regexp"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestMemberIPSearchUsesSamePredicateForTotalAndPage(t *testing.T) {
	for _, tc := range []struct {
		name, input, ip, predicate string
		mentor                     bool
	}{
		{"super administrator IPv4", " 171.250.163.9 ", "171.250.163.9", "(register_ip=? OR last_login_ip=? OR last_chat_ip=?)", false},
		{"mentor IPv6", "2001:0db8::1", "2001:db8::1", "(INET6_ATON(u.register_ip)=INET6_ATON(?) OR INET6_ATON(u.last_login_ip)=INET6_ATON(?) OR INET6_ATON(u.last_chat_ip)=INET6_ATON(?))", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, mock := testApp(t)
			r := bankRequest(a, "/manage/user/index", 1, M{"ip": tc.input, "page": 2})
			from, where, selectColumns, order := "`yu_user`", "delete_time=0", "*", "user_id DESC"
			args := []driver.Value{}
			if tc.mentor {
				r = agentMemberRequest(a, "/manage/user/index", r.p)
				expectAgentMemberScope(mock)
				from, selectColumns, order = "`yu_user` u", "u.*", "(u.user_id=?) DESC,u.user_id DESC"
				where = "u.delete_time=0 AND (u.user_id=? OR (u.user_id<>? AND EXISTS (SELECT 1 FROM `yu_imgo_referral_path` scope_path WHERE scope_path.ancestor_user_id=? AND scope_path.descendant_user_id=u.user_id)))"
				args = append(args, int64(7), int64(7), int64(7))
			}
			where += " AND " + tc.predicate
			args = append(args, tc.ip, tc.ip, tc.ip)
			mock.ExpectQuery(regexp.QuoteMeta("SELECT COUNT(*) n FROM " + from + " WHERE " + where)).
				WithArgs(args...).WillReturnRows(sqlmock.NewRows([]string{"n"}).AddRow(32))
			if tc.mentor {
				args = append(args, int64(7))
			}
			mock.ExpectQuery(regexp.QuoteMeta("SELECT " + selectColumns + " FROM " + from + " WHERE " + where + " ORDER BY " + order + " LIMIT ? OFFSET ?")).
				WithArgs(append(args, int64(20), int64(20))...).WillReturnRows(sqlmock.NewRows([]string{"user_id"}))
			_, err := a.manageUser(r)
			if err != nil || r.count != 32 || r.page != 2 {
				t.Fatalf("count=%d page=%d err=%v", r.count, r.page, err)
			}
			if err := mock.ExpectationsWereMet(); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestMemberIPSearchRejectsInvalidAddress(t *testing.T) {
	a, _ := testApp(t)
	for _, invalid := range []string{"171.250", "171.250.163.0/24", "fe80::1%eth0"} {
		if _, err := a.manageUser(bankRequest(a, "/manage/user/index", 1, M{"ip": invalid})); err == nil || err.Error() != "请输入有效的 IP 地址" {
			t.Fatalf("invalid address %q: %v", invalid, err)
		}
	}
}
