package server

import (
	"bytes"
	"errors"
	"image"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	oss "github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss"
	"github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss/credentials"
	"github.com/gin-gonic/gin"
)

func TestDirectUploadCapabilityCompatibility(t *testing.T) {
	tests := []struct {
		name    string
		config  M
		enabled bool
	}{
		{"local", M{"disk": "local", "directUpload": "1"}, false},
		{"legacy aliyun config", M{"disk": "aliyun"}, false},
		{"explicitly disabled", M{"disk": "aliyun", "directUpload": "0"}, false},
		{"enabled without cname", M{"disk": "aliyun", "directUpload": "1", "aliyun": M{}}, false},
		{"explicitly enabled", M{"disk": "aliyun", "directUpload": "1", "aliyun": M{"domain": "https://oss.example.com"}}, true},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			capability := directUploadCapability(test.config)
			if got := capability["enabled"]; got != test.enabled {
				t.Fatalf("enabled=%v, want %v", got, test.enabled)
			}
			if _, leaked := capability["accessSecret"]; leaked {
				t.Fatal("public capability leaked accessSecret")
			}
		})
	}
}

func TestDirectUploadPublicEndpointUsesESAHost(t *testing.T) {
	got, err := directUploadPublicEndpoint("oss.example.com")
	if err != nil {
		t.Fatal(err)
	}
	if got != "https://oss.example.com/" {
		t.Fatalf("endpoint=%q", got)
	}
	for _, invalid := range []string{"http://example.com", "https://localhost", "https://127.0.0.1", "https://oss-cn-hangzhou.aliyuncs.com", "https://oss.example.com/path", "https://user@example.com"} {
		if _, err = directUploadPublicEndpoint(invalid); err == nil {
			t.Fatalf("invalid ESA/CNAME domain accepted: %s", invalid)
		}
	}
}

func TestDirectUploadTicketRoundTripAndTamperProtection(t *testing.T) {
	a := &App{cfg: Config{JWTKey: strings.Repeat("k", 32)}}
	want := directUploadTicket{UID: 7, Action: "uploadfile", Key: "storage/image/2026-11-22/7/a.jpg", FileName: "a.jpg", Ext: "jpg", MIME: "image/jpeg", Kind: "image", Category: 2, MaxSize: 1024, DeclaredSize: 100, ExpiresAt: time.Now().Add(time.Minute).Unix()}
	token, err := a.signDirectUploadTicket(want)
	if err != nil {
		t.Fatal(err)
	}
	got, err := a.parseDirectUploadTicket(token)
	if err != nil {
		t.Fatal(err)
	}
	if got.UID != want.UID || got.Key != want.Key || got.MaxSize != want.MaxSize {
		t.Fatalf("round trip mismatch: %#v", got)
	}
	parts := strings.Split(token, ".")
	parts[0] = "A" + parts[0][1:]
	if _, err = a.parseDirectUploadTicket(strings.Join(parts, ".")); err == nil {
		t.Fatal("tampered ticket was accepted")
	}

	expired := want
	expired.ExpiresAt = time.Now().Add(-time.Second).Unix()
	token, err = a.signDirectUploadTicket(expired)
	if err != nil {
		t.Fatal(err)
	}
	_, err = a.parseDirectUploadTicket(token)
	var client clientError
	if !errors.As(err, &client) || client.code != 410 {
		t.Fatalf("expired ticket error=%v", err)
	}
}

func TestUploadExtensionAllowedRejectsExecutableContent(t *testing.T) {
	config := M{"fileExt": []any{"jpg", "mp4", "js"}}
	if !uploadExtensionAllowed(config, "JPG") {
		t.Fatal("configured safe extension rejected")
	}
	if uploadExtensionAllowed(config, "js") {
		t.Fatal("active content extension accepted")
	}
}

func TestPrepareDirectUploadWithConsecutiveDots(t *testing.T) {
	const filename = "银发经济0..mp4"
	const config = `{"disk":"aliyun","directUpload":"1","fileExt":["mp4"],"aliyun":{"domain":"https://oss.example.com","endpoint":"oss-cn-hangzhou.aliyuncs.com","bucket":"test-bucket","accessId":"test-key","accessSecret":"test-secret"}}`
	for _, tc := range []struct {
		name     string
		filename string
		allowed  bool
	}{
		{"consecutive dots", filename, true},
		{"path separator", "video/" + filename, false},
		{"Windows path separator", `video\` + filename, false},
		{"hidden file", "." + filename, false},
		{"blocked suffix in name", "video.php..mp4", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, mock := testApp(t)
			mock.ExpectQuery("SELECT value FROM `yu_config`").WithArgs("fileUpload").WillReturnRows(sqlmock.NewRows([]string{"value"}).AddRow(config))
			c, _ := gin.CreateTestContext(httptest.NewRecorder())
			c.Request = httptest.NewRequest(http.MethodPost, "/common/upload/prepareDirect", nil)
			result, err := a.prepareDirectUpload(&request{app: a, c: c, p: M{"uploadAction": "uploadFile", "fileName": tc.filename}, user: M{"user_id": 2}})
			if !tc.allowed {
				if err == nil || err.Error() != "文件名或扩展名不安全" {
					t.Fatalf("expected filename rejection, got %v", err)
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			ticket, err := a.parseDirectUploadTicket(str(result.(M)["ticket"]))
			if err != nil {
				t.Fatal(err)
			}
			if ticket.FileName != filename || ticket.Kind != "video" || ticket.Ext != "mp4" || ticket.MIME != "video/mp4" ||
				!strings.HasPrefix(ticket.Key, "storage/video/") || strings.Contains(ticket.Key, filename) {
				t.Fatalf("unexpected upload ticket: %#v", ticket)
			}
		})
	}
}

func TestDirectUploadContentTypeRemovesParameters(t *testing.T) {
	if got := directUploadContentType("txt"); got != "text/plain" {
		t.Fatalf("txt content type=%q", got)
	}
	if got := directUploadContentType("MP4"); got != "video/mp4" {
		t.Fatalf("mp4 content type=%q", got)
	}
	if got := directUploadContentType("unknown-extension"); got != "application/octet-stream" {
		t.Fatalf("unknown content type=%q", got)
	}
}

func TestDirectObjectStatFromRange(t *testing.T) {
	etag := `"d41d8cd98f00b204e9800998ecf8427e"`
	rangeValue := "bytes 0-0/7766425"
	stat, err := directObjectStatFromRange(&oss.GetObjectResult{ContentLength: 1, ContentRange: &rangeValue, ETag: &etag, Body: io.NopCloser(strings.NewReader("x"))})
	if err != nil {
		t.Fatal(err)
	}
	if stat.ContentLength != 7766425 || stat.ETag == nil || *stat.ETag != etag {
		t.Fatalf("unexpected ranged stat: %#v", stat)
	}
	badRange := "bytes 0-0/*"
	if _, err = directObjectStatFromRange(&oss.GetObjectResult{ContentLength: 1, ContentRange: &badRange}); err == nil {
		t.Fatal("invalid total size accepted")
	}
	stat, err = directObjectStatFromRange(&oss.GetObjectResult{ContentLength: 42, ETag: &etag})
	if err != nil || stat.ContentLength != 42 {
		t.Fatalf("full response fallback failed: %#v, %v", stat, err)
	}
}

func TestCompleteDirectUploadUsesDecodedImageFormat(t *testing.T) {
	const originalKey = "storage/image/2026-12-04/2/test.jpg"
	const correctedKey = "storage/image/2026-12-04/2/test-normalized.png"
	const etag = `"b4b8b00ba60d818e2ce79514daae974b"`
	var data bytes.Buffer
	if err := png.Encode(&data, image.NewRGBA(image.Rect(0, 0, 2, 3))); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name         string
		allowPNG     bool
		objectExists bool
		retry        bool
		wantError    string
	}{
		{name: "old client wrong suffix and repeat confirmation", allowPNG: true, objectExists: true, retry: true},
		{name: "actual format disabled", objectExists: true, wantError: "不允许上传此文件类型"},
		{name: "object not uploaded", allowPNG: true, wantError: "OSS 文件尚未上传完成"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, mock := testApp(t)
			var copies atomic.Int32
			endpoint := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				switch r.Method {
				case http.MethodHead, http.MethodGet:
					if r.URL.Path != "/test-bucket/"+originalKey {
						t.Errorf("unexpected source path: %s", r.URL.Path)
					}
					if !tc.objectExists {
						w.WriteHeader(http.StatusNotFound)
						return
					}
					w.Header().Set("ETag", etag)
					w.Header().Set("Content-Length", strconv.Itoa(data.Len()))
					if r.Method == http.MethodGet {
						if r.Header.Get("Range") != "bytes=0-2097151" || r.Header.Get("If-Match") != etag {
							t.Errorf("expected a bounded read of the verified object")
						}
						_, _ = w.Write(data.Bytes())
					}
				case http.MethodPut:
					copies.Add(1)
					if r.URL.Path != "/test-bucket/"+correctedKey || r.Header.Get("Content-Type") != "image/png" ||
						r.Header.Get("x-oss-metadata-directive") != "REPLACE" || r.Header.Get("x-oss-copy-source-if-match") != etag ||
						r.Header.Get("x-oss-copy-source") != "/test-bucket/"+originalKey {
						t.Errorf("unexpected OSS copy to %s", r.URL.Path)
					}
					w.Header().Set("Content-Type", "application/xml")
					_, _ = io.WriteString(w, "<CopyObjectResult><ETag>"+etag+"</ETag></CopyObjectResult>")
				default:
					t.Errorf("unexpected OSS method: %s", r.Method)
				}
			}))
			defer endpoint.Close()
			store := &ossStore{bucket: "test-bucket", client: oss.NewClient(oss.LoadDefaultConfig().
				WithEndpoint(endpoint.URL).WithRegion("cn-hangzhou").WithUsePathStyle(true).
				WithCredentialsProvider(credentials.NewStaticCredentialsProvider("test-key", "test-secret")))}
			ticket := directUploadTicket{UID: 2, Action: "uploadfile", Key: originalKey, FileName: "test.jpg", Ext: "jpg", MIME: "image/jpeg", Kind: "image", Category: 2, MaxSize: 1 << 20, DeclaredSize: int64(data.Len())}
			allowed := []string{"jpg"}
			if tc.allowPNG {
				allowed = append(allowed, "png")
			}
			config := M{"fileExt": allowed}
			complete := func() (any, error) {
				c, _ := gin.CreateTestContext(httptest.NewRecorder())
				c.Request = httptest.NewRequest(http.MethodPost, "/common/upload/completeDirect", nil)
				return a.completeDirectUploadWithStore(&request{app: a, c: c, p: M{}, user: M{"user_id": 2}}, ticket, config, store)
			}
			if tc.wantError != "" {
				_, err := complete()
				if err == nil || err.Error() != tc.wantError || copies.Load() != 0 {
					t.Fatalf("expected rejection before copying or registering the file, got %v", err)
				}
			} else {
				src := "/" + originalKey
				mock.ExpectQuery("SELECT .* FROM `yu_file`").WithArgs(src, int64(2)).WillReturnRows(sqlmock.NewRows([]string{"file_id"}))
				mock.ExpectBegin()
				mock.ExpectExec("INSERT INTO `yu_file`").WithArgs(2, sqlmock.AnyArg(), "png", "image/png", strings.Trim(etag, `"`), "test", int64(data.Len()), src, 1, int64(2)).WillReturnResult(sqlmock.NewResult(42, 1))
				mock.ExpectExec("INSERT INTO `yu_imgo_object`").WithArgs("aliyun", int64(42), correctedKey).WillReturnResult(sqlmock.NewResult(0, 1))
				mock.ExpectCommit()
				if tc.retry {
					mock.ExpectQuery("SELECT .* FROM `yu_file`").WithArgs(src, int64(2)).WillReturnRows(sqlmock.NewRows([]string{"file_id", "ext", "file_type", "src"}).AddRow(42, "png", "image/png", src))
				}
				calls := 1
				if tc.retry {
					calls++
				}
				for i := 0; i < calls; i++ {
					result, err := complete()
					if err != nil {
						t.Fatal(err)
					}
					file := result.(M)
					if number(file["file_id"]) != 42 || file["ext"] != "png" || file["file_type"] != "image/png" || file["src"] != src {
						t.Fatalf("unexpected file: %v", file)
					}
				}
				if copies.Load() != 1 {
					t.Fatalf("expected one OSS copy across confirmations, got %d", copies.Load())
				}
			}
			if err := mock.ExpectationsWereMet(); err != nil {
				t.Fatal(err)
			}
		})
	}
}
