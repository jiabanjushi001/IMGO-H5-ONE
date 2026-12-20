package server

import (
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestDuplicateMemberIPsCountsOnlyVisibleMembers(t *testing.T) {
	a, mock := testApp(t)
	expectAgentMemberScope(mock)
	aggregate := "SELECT ip_key, COUNT.*DISTINCT user_id.*FROM.*yu_user.*u.user_id=.*scope_path.*GROUP BY ip_key HAVING COUNT.*DISTINCT user_id.*>1"
	mock.ExpectQuery("SELECT COUNT.*"+aggregate).
		WithArgs(int64(7), int64(7), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"n"}).AddRow(1))
	mock.ExpectQuery("SELECT INET6_NTOA.*"+aggregate).
		WithArgs(int64(7), int64(7), int64(7), int64(20), int64(0)).
		WillReturnRows(sqlmock.NewRows([]string{"ip", "member_count"}).AddRow("36.157.64.1", 5))
	database, err := loadIPDatabase("../../data/17monipdb.dat")
	if err != nil {
		t.Fatal(err)
	}
	a.ipdb = database
	r := agentMemberRequest(a, "/manage/user/duplicateIPList", M{})
	result, err := a.duplicateMemberIPs(r)
	if err != nil {
		t.Fatal(err)
	}
	row := result.([]M)[0]
	if r.count != 1 || number(row["member_count"]) != 5 || row["region"] != "湖南-邵阳" {
		t.Fatalf("unexpected count, members, or region: %d %#v", r.count, row)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}
