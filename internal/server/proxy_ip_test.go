package server

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/gin-gonic/gin"
)

func TestRouterTrustsLocalReverseProxyForClientIP(t *testing.T) {
	a := &App{cfg: Config{}, hub: &Hub{}}
	router := a.Router()
	router.GET("/__client_ip", func(c *gin.Context) {
		c.String(http.StatusOK, a.clientIP(c))
	})

	tests := []struct {
		name         string
		forwardedFor string
		realIP       string
		cloudflareIP string
		want         string
	}{
		{"nginx forwards visitor", "203.0.113.25", "", "", "203.0.113.25"},
		{"real ip is fallback when forwarded header is absent", "", "203.0.113.25", "", "203.0.113.25"},
		{"cloudflare visitor behind local proxy", "172.64.10.20", "172.64.10.20", "198.51.100.42", "198.51.100.42"},
		{"untrusted visitor cannot spoof cloudflare header", "203.0.113.25", "", "198.51.100.42", "203.0.113.25"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/__client_ip", nil)
			req.RemoteAddr = "127.0.0.1:54321"
			req.Header.Set("X-Forwarded-For", tc.forwardedFor)
			if tc.realIP != "" {
				req.Header.Set("X-Real-IP", tc.realIP)
			}
			if tc.cloudflareIP != "" {
				req.Header.Set("CF-Connecting-IP", tc.cloudflareIP)
			}
			res := httptest.NewRecorder()
			router.ServeHTTP(res, req)

			if got := res.Body.String(); got != tc.want {
				t.Fatalf("clientIP() = %q, want %q", got, tc.want)
			}
		})
	}

	t.Run("forwarding headers are trusted without proxy configuration", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/__client_ip", nil)
		req.RemoteAddr = "198.51.100.99:54321"
		req.Header.Set("X-Real-IP", "203.0.113.25")
		req.Header.Set("X-Forwarded-For", "203.0.113.25")
		res := httptest.NewRecorder()
		router.ServeHTTP(res, req)
		if got := res.Body.String(); got != "203.0.113.25" {
			t.Fatalf("clientIP() = %q, want forwarded visitor", got)
		}
	})
}

func TestRecordChatIPUsesDedicatedFields(t *testing.T) {
	a, mock := testApp(t)
	mock.ExpectExec("UPDATE `yu_user` SET last_chat_time=\\?,last_chat_ip=\\? WHERE user_id=\\?").
		WithArgs(sqlmock.AnyArg(), "198.51.100.42", int64(7)).
		WillReturnResult(sqlmock.NewResult(0, 1))
	if _, err := a.recordChatIP(context.Background(), 7, "198.51.100.42"); err != nil {
		t.Fatal(err)
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}

func TestClientIPFromForwardingChainWithoutProxyConfiguration(t *testing.T) {
	a := &App{cfg: Config{}, hub: &Hub{}}
	router := a.Router()
	router.GET("/__client_ip", func(c *gin.Context) {
		c.String(http.StatusOK, a.clientIP(c))
	})
	req := httptest.NewRequest(http.MethodGet, "/__client_ip", nil)
	req.RemoteAddr = "192.0.2.44:54321"
	req.Header.Set("X-Real-IP", "192.0.2.43")
	req.Header.Set("X-Forwarded-For", "203.0.113.9, 192.0.2.41, 192.0.2.42, 192.0.2.43")
	res := httptest.NewRecorder()
	router.ServeHTTP(res, req)
	if got := res.Body.String(); got != "203.0.113.9" {
		t.Fatalf("clientIP() = %q, want first visitor in forwarding chain", got)
	}
}

func TestRegistrationClientIPUsesOnlyTrustedProxyInfo(t *testing.T) {
	for _, tc := range []struct {
		name, remote, chain, cloudflare, expected string
	}{
		{"direct connection", "192.0.2.24:12345", "203.0.113.9", "198.51.100.42", "192.0.2.24"},
		{"direct localhost", "127.0.0.1:12345", "", "", "127.0.0.1"},
		{"nginx proxy", "127.0.0.1:12345", "198.51.100.42", "", "198.51.100.42"},
		{"local proxy appended its peer", "127.0.0.1:12345", "203.0.113.9, 198.51.100.42", "203.0.113.99", "198.51.100.42"},
		{"malformed forwarding chain", "[::1]:12345", "203.0.113.9, invalid", "", "::1"},
		{"cloudflare through local nginx", "127.0.0.1:12345", "203.0.113.9, 172.64.10.20", "198.51.100.42", "198.51.100.42"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			c, _ := gin.CreateTestContext(httptest.NewRecorder())
			c.Request = httptest.NewRequest(http.MethodPost, "/common/pub/register", nil)
			c.Request.RemoteAddr = tc.remote
			if tc.chain != "" {
				c.Request.Header.Set("X-Forwarded-For", tc.chain)
			}
			if tc.cloudflare != "" {
				c.Request.Header.Set("CF-Connecting-IP", tc.cloudflare)
			}
			if actual := registrationClientIP(c); actual != tc.expected {
				t.Fatalf("registration IP = %q, want %q", actual, tc.expected)
			}
		})
	}
}

func TestRegistrationCooldownSeparatesVisitorsBehindLocalProxy(t *testing.T) {
	a, mock := testApp(t)
	for _, tc := range []struct{ forwarded, expected string }{
		{"192.0.2.9, 198.51.100.42", "请输入邀请码"},
		{"192.0.2.10, 198.51.100.42", "注册过于频繁"},
		{"192.0.2.9, 198.51.100.43", "请输入邀请码"},
	} {
		mock.ExpectQuery("SELECT value FROM `yu_config`").WithArgs("sysInfo").
			WillReturnRows(sqlmock.NewRows([]string{"value"}).AddRow(`{"regtype":2,"registerInterval":10}`))
		r := bankRequest(a, "/common/pub/register", 0, M{})
		r.c.Request.RemoteAddr = "127.0.0.1:12345"
		r.c.Request.Header.Set("X-Forwarded-For", tc.forwarded)
		_, err := a.registerUser(r)
		if err == nil || err.Error() != tc.expected {
			t.Fatalf("registration result = %v, want %q", err, tc.expected)
		}
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}
