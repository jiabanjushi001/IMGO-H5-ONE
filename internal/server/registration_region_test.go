package server

import (
	"errors"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestRegistrationRegionChecksActualClientIP(t *testing.T) {
	database, err := loadIPDatabase("../../data/17monipdb.dat")
	if err != nil {
		t.Fatal(err)
	}

	for _, tc := range []struct {
		name, mode, peer, forwarded, expected string
		code                                  int
	}{
		{"existing setting", "", "8.8.8.8:1234", "", "请输入邀请码", 400},
		{"domestic direct", "cn", "36.157.64.1:1234", "", "请输入邀请码", 400},
		{"domestic proxied", "cn", "127.0.0.1:1234", "36.157.64.1", "请输入邀请码", 400},
		{"overseas direct", "cn", "8.8.8.8:1234", "36.157.64.1", "仅允许中国 IP 注册", 403},
		{"overseas through local proxy", "cn", "127.0.0.1:1234", "36.157.64.1, 8.8.8.8", "仅允许中国 IP 注册", 403},
		{"unknown location", "cn", "[::1]:1234", "", "仅允许中国 IP 注册", 403},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, mock := testApp(t)
			a.ipdb = database
			mock.ExpectQuery("SELECT value FROM `yu_config`").WithArgs("sysInfo").
				WillReturnRows(sqlmock.NewRows([]string{"value"}).AddRow(js(M{"regtype": 2, "registrationRegion": tc.mode})))
			r := bankRequest(a, "/common/pub/register", 0, M{})
			r.c.Request.RemoteAddr = tc.peer
			if tc.forwarded != "" {
				r.c.Request.Header.Set("X-Forwarded-For", tc.forwarded)
			}
			_, err := a.registerUser(r)
			var failure clientError
			if !errors.As(err, &failure) || failure.code != tc.code || failure.message != tc.expected {
				t.Fatalf("registration result = %v, want %d %s", err, tc.code, tc.expected)
			}
			if err := mock.ExpectationsWereMet(); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestRegistrationRegionRequiresLoadedDatabase(t *testing.T) {
	a, _ := testApp(t)
	var failure clientError
	if err := a.requireRegistrationRegion("cn", "36.157.64.1"); !errors.As(err, &failure) || failure.code != 503 {
		t.Fatalf("expected database-unavailable response, got %v", err)
	}
}
