package server

import (
	"encoding/json"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func expectGroupDirectoryPermission(mock sqlmock.Sqlmock) {
	mock.ExpectQuery("SELECT p.permission_key FROM `yu_imgo_admin_role`").
		WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"permission_key"}).AddRow("manage.groups"))
}

func TestGroupDirectoryOrdinarySessionOnlyGetsMaskedFriends(t *testing.T) {
	a, mock := testApp(t)
	router := a.Router()
	path := "/enterprise/group/getAllUser"

	send := func(token, body string) M {
		record := httptest.NewRecorder()
		req := httptest.NewRequest("POST", path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.Header.Set("Authorization", "bearer "+token)
		}
		router.ServeHTTP(record, req)
		var response M
		if err := json.Unmarshal(record.Body.Bytes(), &response); err != nil {
			t.Fatal(err)
		}
		return response
	}

	if response := send("", "{}"); number(response["code"]) != -1 {
		t.Fatalf("anonymous code = %v", response["code"])
	}

	expectSession := func() {
		mock.ExpectQuery("SELECT user_id FROM `yu_imgo_session`").
			WithArgs("directory-test", int64(9), sqlmock.AnyArg()).
			WillReturnRows(sqlmock.NewRows([]string{"user_id"}).AddRow(9))
		mock.ExpectQuery("SELECT \\* FROM `yu_user`").WithArgs(int64(9)).
			WillReturnRows(sqlmock.NewRows([]string{"user_id", "role", "admin_role_id"}).AddRow(9, 0, 0))
	}
	expectSession()
	mock.ExpectQuery("SELECT COUNT.*invite_friend.*status=1").
		WithArgs(int64(9), int64(9)).
		WillReturnRows(sqlmock.NewRows([]string{"n"}).AddRow(137))
	mock.ExpectQuery("SELECT user_id,account,realname FROM `yu_user`.*invite_friend.*LIMIT").
		WithArgs(int64(9), int64(9), int64(100), int64(100)).
		WillReturnRows(sqlmock.NewRows([]string{"user_id", "account", "realname"}).AddRow(8, "18800002838", "测试好友"))
	token := signToken(a.cfg.JWTKey, 9, "directory-test", time.Now().Add(time.Hour))
	response := send(token, `{"page":2,"limit":10000}`)
	if number(response["code"]) != 0 || number(response["page"]) != 2 {
		t.Fatalf("paged directory failed: %v", response)
	}
	users := response["data"].([]any)
	if len(users) != 1 {
		t.Fatalf("want one friend, got %d", len(users))
	}
	user := obj(users[0])
	if user["account"] != "188****2838" || user["displayName"] != "测试好友" {
		t.Fatalf("masked friend output = %v", user)
	}
	for _, field := range []string{"avatar", "realname", "name_py"} {
		if _, exists := user[field]; exists {
			t.Fatalf("ordinary directory contains %s", field)
		}
	}
	expectSession()
	if response := send(token, "{}"); number(response["code"]) != 429 {
		t.Fatalf("same session cooldown code = %v", response["code"])
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}

func TestGroupDirectoryRequiresInvitePermissionForExplicitGroup(t *testing.T) {
	a, mock := testApp(t)
	mock.ExpectQuery("SELECT gu.\\*").WithArgs(int64(55), int64(9)).
		WillReturnRows(sqlmock.NewRows([]string{"role"}))
	_, err := a.group(bankRequest(a, "/enterprise/group/getAllUser", 9, M{"group_id": 55}))
	assertDenied(t, err)
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}

func TestUserProfileRejectsUnrelatedUserBeforeFetchingProfile(t *testing.T) {
	a, mock := testApp(t)
	mock.ExpectQuery("SELECT friend_id FROM `yu_friend`").WithArgs(int64(9), int64(12)).
		WillReturnRows(sqlmock.NewRows([]string{"friend_id"}))
	mock.ExpectQuery("SELECT mine.group_id.*peer.*profile").WithArgs(int64(12), int64(9), int64(0)).
		WillReturnRows(sqlmock.NewRows([]string{"group_id"}))
	_, err := a.im(bankRequest(a, "/enterprise/im/getUserInfo", 9, M{"user_id": 12}))
	assertDenied(t, err)
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}

func TestPublicRegistrationLooksUpSixDigitCodeAndUsesTCPPeerForCooldown(t *testing.T) {
	a, mock := testApp(t)
	for _, forwarded := range []string{"192.0.2.10", "192.0.2.11"} {
		mock.ExpectQuery("SELECT value FROM `yu_config`").WithArgs("sysInfo").
			WillReturnRows(sqlmock.NewRows([]string{"value"}).AddRow(`{"regtype":2,"registerInterval":10}`))
		if forwarded == "192.0.2.10" {
			mock.ExpectBegin()
			mock.ExpectQuery("SELECT r.user_id FROM `yu_imgo_referral`.*r.invite_code").
				WithArgs("000123").WillReturnRows(sqlmock.NewRows([]string{"user_id"}))
			mock.ExpectRollback()
		}
		r := bankRequest(a, "/common/pub/register", 0, M{"inviteCode": "000123"})
		r.c.Request.RemoteAddr = "198.51.100.3:1234"
		r.c.Request.Header.Set("X-Forwarded-For", forwarded)
		_, err := a.registerUser(r)
		var response clientError
		if !errors.As(err, &response) {
			t.Fatalf("expected controlled registration error, got %v", err)
		}
		if forwarded == "192.0.2.10" && response.message != "邀请码无效" ||
			forwarded == "192.0.2.11" && response.message != "注册过于频繁" {
			t.Fatalf("unexpected registration result: %v", response)
		}
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}

func TestOrdinaryGroupCreationRejectsUnrelatedInvitee(t *testing.T) {
	a, mock := testApp(t)
	mock.ExpectQuery("SELECT value FROM `yu_config`").WithArgs("chatInfo").
		WillReturnRows(sqlmock.NewRows([]string{"value"}).AddRow(`{"groupChat":1,"groupCreateRole":"all"}`))
	mock.ExpectBegin()
	mock.ExpectQuery("SELECT 1 FROM `yu_user`.*invite_friend.*FOR SHARE").
		WithArgs(int64(12), int64(9)).
		WillReturnRows(sqlmock.NewRows([]string{"1"}))
	mock.ExpectRollback()
	_, err := a.group(bankRequest(a, "/enterprise/group/add", 9, M{"user_ids": []any{12}}))
	assertDenied(t, err)
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}
