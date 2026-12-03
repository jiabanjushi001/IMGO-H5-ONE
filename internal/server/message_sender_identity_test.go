package server

import (
	"context"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestSerializedMessageSenderIncludesAccountAndNickname(t *testing.T) {
	a, mock := testApp(t)
	mock.ExpectQuery("SELECT user_id,account,realname,avatar,sex,motto,name_py,role FROM").
		WithArgs(int64(8)).
		WillReturnRows(sqlmock.NewRows([]string{"user_id", "account", "realname", "avatar", "sex", "motto", "name_py", "role"}).
			AddRow(8, "member8", "成员八", "", 0, "", "chengyuanba", 0))

	message, err := a.serialize(context.Background(), M{
		"id":          "sender-identity",
		"msg_id":      int64(1),
		"from_user":   int64(8),
		"to_user":     int64(7),
		"is_group":    int64(0),
		"type":        "text",
		"content":     "hello",
		"create_time": int64(1),
	})
	if err != nil {
		t.Fatal(err)
	}
	sender := obj(message["fromUser"])
	if sender["account"] != "member8" || sender["realname"] != "成员八" || sender["displayName"] != "成员八" {
		t.Fatalf("serialized sender identity = %#v", sender)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}

func TestMessagePageBatchesSendersAndGroupRoles(t *testing.T) {
	a, mock := testApp(t)
	mock.ExpectQuery(`WHERE user_id IN \(\?,\?\)`).WithArgs(int64(8), int64(9)).
		WillReturnRows(sqlmock.NewRows([]string{"user_id", "account", "realname"}).AddRow(8, "member8", "成员八"))
	mock.ExpectQuery(`SELECT gu.group_id,gu.user_id,gu.role`).WithArgs(int64(4), int64(8), int64(4), int64(9)).
		WillReturnRows(sqlmock.NewRows([]string{"group_id", "user_id", "role"}).AddRow(4, 8, 2))
	messages := []M{
		{"from_user": 8, "to_user": 4, "is_group": 1, "type": "text", "content": "first"},
		{"from_user": 8, "to_user": 4, "is_group": 1, "type": "text", "content": "second"},
		{"from_user": 9, "to_user": 4, "is_group": 1, "type": "text", "content": "third"},
	}
	result, err := a.serializeMessagePage(context.Background(), messages)
	if err != nil || len(result) != 3 {
		t.Fatalf("unexpected page: %v, %v", result, err)
	}
	if number(result[1]["role"]) != 2 || obj(result[0]["fromUser"])["account"] != "member8" ||
		number(result[2]["role"]) != 3 || obj(result[2]["fromUser"])["realname"] != "已注销用户" {
		t.Fatalf("unexpected sender information: %v", result)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}
