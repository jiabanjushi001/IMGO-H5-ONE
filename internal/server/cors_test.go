package server

import (
	"github.com/gin-gonic/gin"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestUniappEmptyJSONBody(t *testing.T) {
	for _, tc := range []struct {
		body  string
		valid bool
	}{{"", true}, {"  ", true}, {"{}", true}, {"null", true}, {"{", false}, {"undefined", false}} {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Request = httptest.NewRequest("POST", "/common/pub/getSystemInfo?test=ok", strings.NewReader(tc.body))
		c.Request.Header.Set("Content-Type", "application/json")
		p, e := parseParams(c)
		if (e == nil) != tc.valid {
			t.Errorf("body %q: %v", tc.body, e)
		}
		if tc.valid && str(p["test"]) != "ok" {
			t.Fatal("query parameters lost")
		}
	}
}

func TestTokenOnlyWildcardCORS(t *testing.T) {
	a, _ := testApp(t)
	router := a.Router()
	containsToken := func(list, want string) bool {
		for _, entry := range strings.Split(list, ",") {
			if strings.EqualFold(strings.TrimSpace(entry), want) {
				return true
			}
		}
		return false
	}
	for _, origin := range []string{"https://imh5.myad.top", "https://new.example", "http://localhost:9000", "null"} {
		for _, method := range []string{"OPTIONS", "POST"} {
			req := httptest.NewRequest(method, "/enterprise/im/getContacts", nil)
			req.Header.Set("Origin", origin)
			if method == "OPTIONS" {
				req.Header.Set("Access-Control-Request-Method", "POST")
				req.Header.Set("Access-Control-Request-Headers", "authorization,cid,clientid,content-type")
			} else {
				req.Header.Set("Content-Type", "application/json")
			}
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)
			if w.Header().Get("Access-Control-Allow-Origin") != "*" {
				t.Fatal("wildcard origin missing")
			}
			if w.Header().Get("Access-Control-Allow-Credentials") != "" {
				t.Fatal("arbitrary credentialed origins must not be enabled")
			}
			headers := w.Header().Get("Access-Control-Allow-Headers")
			for _, key := range []string{"authorization", "content-type", "token", "session", "x-csrf-token", "cid", "clientid"} {
				if !containsToken(headers, key) {
					t.Fatalf("missing header %s", key)
				}
			}
			if method == "OPTIONS" {
				if w.Code != 204 || w.Body.Len() != 0 || !containsToken(w.Header().Get("Access-Control-Allow-Methods"), "POST") {
					t.Fatalf("getContacts POST preflight failed for origin %q", origin)
				}
			}
			if method == "POST" && (w.Code != 200 || !strings.Contains(w.Body.String(), "请重新登录")) {
				t.Fatal("the POST must reach the authenticated contacts route")
			}
		}
	}
}
