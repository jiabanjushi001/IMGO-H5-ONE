package server

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestWukongBridgeRoutesTransientUpdatesToActiveSessions(t *testing.T) {
	type call struct {
		path string
		body M
	}
	calls := make(chan call, 8)
	broker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body M
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		calls <- call{path: r.URL.Path, body: body}
		_, _ = io.WriteString(w, `{"reason":1,"status":200}`)
	}))
	defer broker.Close()
	bridge, err := newWukongBridge(Config{
		WukongAPIURL: broker.URL, WukongTCPAddress: "localhost:5100", JWTKey: "test-key",
	}, slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err != nil {
		t.Fatal(err)
	}
	defer bridge.close()
	readCall := func(path string) M {
		t.Helper()
		select {
		case got := <-calls:
			if got.path != path {
				t.Fatalf("expected %s, got %s", path, got.path)
			}
			return got.body
		case <-time.After(2 * time.Second):
			t.Fatalf("timed out waiting for %s", path)
			return nil
		}
	}
	alias := bridge.alias("active")
	if err := bridge.provision(context.Background(), alias, "wk-token"); err != nil {
		t.Fatal(err)
	}
	if input := readCall("/user/send_ban"); input["uid"] != alias || number(input["send_ban"]) != 1 {
		t.Fatalf("incorrect receive-only policy: %v", input)
	}
	if input := readCall("/user/token"); input["uid"] != alias || input["token"] != "wk-token" {
		t.Fatalf("incorrect device provisioning: %v", input)
	}
	now := time.Now().Unix()
	bridge.mu.Lock()
	bridge.watches[7] = map[string]int64{"active": now + 60, "expired": now - 60}
	bridge.watches[8] = map[string]int64{"other": now + 60}
	bridge.mu.Unlock()
	bridge.notify([]int64{7, 9})
	update := readCall("/message/send")
	body, err := base64.StdEncoding.DecodeString(str(update["payload"]))
	if err != nil || string(body) != `{"type":1,"content":"imgo-refresh-v1"}` ||
		update["channel_id"] != alias || update["from_uid"] != wukongSenderUID || number(update["no_persist"]) != 1 {
		t.Fatalf("incorrect transient update: %v", update)
	}
	bridge.revokeSession("active")
	if input := readCall("/user/device_quit"); input["uid"] != alias {
		t.Fatalf("incorrect revocation: %v", input)
	}
	bridge.notify([]int64{7})
	bridge.notify([]int64{8})
	if input := readCall("/message/send"); input["channel_id"] != bridge.alias("other") {
		t.Fatalf("notification reached a revoked or expired session: %v", input)
	}
}
