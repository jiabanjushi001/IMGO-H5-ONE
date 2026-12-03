package server

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
)

const wukongSenderUID = "imgo-notify"

var wukongRefreshPayload = base64.StdEncoding.EncodeToString([]byte(`{"type":1,"content":"imgo-refresh-v1"}`))

type wukongBridge struct {
	apiURL, host, key string
	port              int
	log               *slog.Logger
	client            *http.Client
	cancel            context.CancelFunc
	done, signal      chan struct{}
	mu                sync.Mutex
	watches           map[int64]map[string]int64 // Go user ID → session ID → expiry
	pending           map[string]bool            // WuKong UID → revoke instead of notify
}

func newWukongBridge(config Config, log *slog.Logger) (*wukongBridge, error) {
	if config.WukongAPIURL == "" && config.WukongTCPAddress == "" {
		return nil, nil
	}
	endpoint, err := url.Parse(config.WukongAPIURL)
	if err != nil || (endpoint.Scheme != "http" && endpoint.Scheme != "https") || endpoint.Hostname() == "" ||
		endpoint.User != nil || endpoint.RawQuery != "" || endpoint.Fragment != "" {
		return nil, errors.New("IMGO_WUKONG_API_URL 必须是受信 HTTP API 地址")
	}
	host, portString, err := net.SplitHostPort(config.WukongTCPAddress)
	port, portErr := strconv.Atoi(portString)
	if err != nil || portErr != nil || port < 1 || port > 65535 || host == "" || strings.ContainsAny(host, " /?#@\r\n\t") {
		return nil, errors.New("IMGO_WUKONG_TCP_ADDR 必须使用主机:端口格式")
	}
	ctx, cancel := context.WithCancel(context.Background())
	bridge := &wukongBridge{
		apiURL: strings.TrimRight(config.WukongAPIURL, "/"), host: host, port: port, key: config.JWTKey, log: log,
		client: &http.Client{
			Timeout:       3 * time.Second,
			Transport:     &http.Transport{IdleConnTimeout: 30 * time.Second},
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		},
		cancel: cancel, done: make(chan struct{}), signal: make(chan struct{}, 1),
		watches: make(map[int64]map[string]int64), pending: make(map[string]bool),
	}
	go bridge.run(ctx)
	return bridge, nil
}

func (a *App) wukongSession(r *request) (any, error) {
	r.c.Header("Cache-Control", "no-store")
	if r.c.Request.Method != http.MethodPost {
		return nil, clientError{"请使用 POST 请求", 405}
	}
	b := a.wukong
	uid := b.alias(r.claims.SID)
	token := b.derive("token", r.claims.SID)
	if err := b.provision(r.ctx(), uid, token); err != nil {
		a.log.Warn("provision WuKong IM device", "error", err)
		return nil, clientError{"悟空 IM 连接服务暂不可用", 503}
	}
	b.mu.Lock()
	if b.watches[r.uid()] == nil {
		b.watches[r.uid()] = make(map[string]int64)
	}
	b.watches[r.uid()][r.claims.SID] = r.claims.Exp
	b.mu.Unlock()
	// Track before rechecking, so a logout on either side of this check revokes the alias.
	if _, _, err := a.authenticate(r.ctx(), r.c.GetHeader("Authorization")); err != nil {
		b.revokeSession(r.claims.SID)
		return nil, err
	}
	return M{"uid": uid, "token": token, "host": b.host, "port": b.port}, nil
}

func (b *wukongBridge) alias(sid string) string { return "imgo-" + b.derive("uid", sid) }

func (b *wukongBridge) derive(purpose, sid string) string {
	mac := hmac.New(sha256.New, []byte(b.key))
	_, _ = io.WriteString(mac, "imgo-wukong-v1/"+purpose+"/"+sid)
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (b *wukongBridge) provision(ctx context.Context, uid, token string) error {
	if err := b.post(ctx, "/user/send_ban", M{"uid": uid, "send_ban": 1}, nil); err != nil {
		return err
	}
	return b.post(ctx, "/user/token", M{"uid": uid, "token": token, "device_flag": 0, "device_level": 0}, nil)
}

func (b *wukongBridge) notify(userIDs []int64) {
	b.mu.Lock()
	defer b.mu.Unlock()
	now := time.Now().Unix()
	for _, userID := range userIDs {
		for sid, expiry := range b.watches[userID] {
			if expiry > now {
				b.enqueue(b.alias(sid), false)
			}
		}
	}
}

func (b *wukongBridge) revokeSession(sid string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for uid, sessions := range b.watches {
		if _, found := sessions[sid]; found {
			b.removeWatch(uid, sid)
			return
		}
	}
}

func (b *wukongBridge) revokeUser(uid int64) {
	b.mu.Lock()
	defer b.mu.Unlock()
	for sid := range b.watches[uid] {
		b.removeWatch(uid, sid)
	}
}

// Caller holds mu while editing watches and pending work.
func (b *wukongBridge) removeWatch(uid int64, sid string) {
	delete(b.watches[uid], sid)
	if len(b.watches[uid]) == 0 {
		delete(b.watches, uid)
	}
	b.enqueue(b.alias(sid), true)
}

func (b *wukongBridge) enqueue(alias string, revoke bool) {
	b.pending[alias] = b.pending[alias] || revoke
	select {
	case b.signal <- struct{}{}:
	default:
	}
}

func (b *wukongBridge) run(ctx context.Context) {
	defer close(b.done)
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			b.mu.Lock()
			for uid, sessions := range b.watches {
				for sid, expiry := range sessions {
					if expiry <= now.Unix() {
						b.removeWatch(uid, sid)
					}
				}
			}
			b.mu.Unlock()
		case <-b.signal:
			b.mu.Lock()
			pending := b.pending
			b.pending = make(map[string]bool)
			b.mu.Unlock()
			for alias, revoke := range pending {
				if ctx.Err() != nil {
					return
				}
				if err := b.deliver(ctx, alias, revoke); err != nil {
					b.log.Warn("deliver WuKong IM event", "error", err)
				}
			}
		}
	}
}

func (b *wukongBridge) deliver(ctx context.Context, alias string, revoke bool) error {
	if revoke {
		return b.post(ctx, "/user/device_quit", M{"uid": alias, "device_flag": 0}, nil)
	}
	var response struct{ Reason int }
	err := b.post(ctx, "/message/send", M{"from_uid": wukongSenderUID, "channel_id": alias,
		"channel_type": 1, "payload": wukongRefreshPayload, "no_persist": 1}, &response)
	if err == nil && response.Reason != 1 {
		return fmt.Errorf("WuKong IM /message/send refused delivery (reason %d)", response.Reason)
	}
	return err
}

func (b *wukongBridge) post(ctx context.Context, path string, payload M, result any) error {
	data, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, b.apiURL+path, bytes.NewReader(data))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := b.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("WuKong IM %s returned HTTP %d", path, res.StatusCode)
	}
	response := io.LimitReader(res.Body, 4096)
	if result == nil {
		_, err = io.Copy(io.Discard, response)
		return err
	}
	return json.NewDecoder(response).Decode(result)
}

func (b *wukongBridge) close() {
	b.cancel()
	<-b.done
	b.client.CloseIdleConnections()
}
