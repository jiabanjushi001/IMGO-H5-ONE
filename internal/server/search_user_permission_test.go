package server

import (
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestSearchUserRequiresActiveMentorOrSuperAdmin(t *testing.T) {
	cases := []struct {
		name          string
		uid, roleID   int64
		activeMentor  bool
		expectedCount int
	}{
		{"ordinary user", 9, 0, false, 0},
		{"inactive or non-mentor role", 9, 3, false, 0},
		{"active mentor", 9, 3, true, 1},
		{"super admin", 1, 0, false, 1},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			a, mock := testApp(t)
			if tc.roleID > 0 {
				rows := sqlmock.NewRows([]string{"user_id"})
				if tc.activeMentor {
					rows.AddRow(tc.uid)
				}
				mock.ExpectQuery("SELECT u.user_id.*r.status=1 AND r.agent_mode=1").WithArgs(tc.uid).WillReturnRows(rows)
			}
			if tc.expectedCount > 0 {
				mock.ExpectQuery("SELECT COUNT.*account=").WithArgs(tc.uid, "testaccount").
					WillReturnRows(sqlmock.NewRows([]string{"n"}).AddRow(1))
				mock.ExpectQuery("SELECT user_id,realname,avatar.*account=").WithArgs(tc.uid, "testaccount", int64(20), int64(0)).
					WillReturnRows(sqlmock.NewRows([]string{"user_id", "realname"}).AddRow(12, "测试账号"))
			}
			r := bankRequest(a, "/enterprise/im/searchUser", tc.uid, M{"account": "testaccount"})
			r.user["admin_role_id"] = tc.roleID
			result, err := a.im(r)
			if err != nil {
				t.Fatal(err)
			}
			list, ok := result.([]M)
			if !ok || list == nil || len(list) != tc.expectedCount || r.count != int64(tc.expectedCount) {
				t.Fatalf("search result=%#v, count=%d, want %d", result, r.count, tc.expectedCount)
			}
			if err := mock.ExpectationsWereMet(); err != nil {
				t.Fatal(err)
			}
		})
	}
}
