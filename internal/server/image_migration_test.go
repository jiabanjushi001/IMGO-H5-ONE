package server

import (
	"bytes"
	"context"
	"crypto/sha256"
	"fmt"
	"image"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	oss "github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss"
	"github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss/credentials"
)

func TestImageMigrationPath(t *testing.T) {
	root, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	dir := filepath.Join(root, "storage", "image")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	valid := filepath.Join(dir, "legacy.png")
	if err := os.WriteFile(valid, []byte("image"), 0600); err != nil {
		t.Fatal(err)
	}
	outside := filepath.Join(t.TempDir(), "outside.png")
	if err := os.WriteFile(outside, []byte("image"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(dir, "linked.png")); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct{ src, want string }{
		{"/storage/image/legacy.png", valid},
		{"storage/image/legacy.png", valid},
		{"/storage/image/linked.png", ""},
		{"/storage/image/../image/legacy.png", ""},
		{"https://example.com/storage/image/legacy.png", ""},
		{"/assets/legacy.png", ""},
		{"/storage/image/missing.png", ""},
	} {
		t.Run(tc.src, func(t *testing.T) {
			file, _, err := openMigrationImage(root, tc.src)
			if file != nil {
				defer file.Close()
			}
			if tc.want == "" {
				if err == nil {
					t.Fatal("unexpectedly opened an ineligible path")
				}
				return
			}
			if err != nil || file.Name() != tc.want {
				t.Fatalf("openMigrationImage(%q) = %v, %v", tc.src, file, err)
			}
		})
	}
}

func TestCopyMigrationImage(t *testing.T) {
	var data bytes.Buffer
	if err := png.Encode(&data, image.NewGray(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	const src = "/storage/image/legacy.png"
	key := fmt.Sprintf("imgo-migrated/images/5-%x.png", sha256.Sum256(data.Bytes()))
	for _, tc := range []struct {
		name                 string
		dryRun, wrongSize    bool
		wantWrite, wantError bool
	}{
		{name: "preview", dryRun: true},
		{name: "copy and map", wantWrite: true},
		{name: "wrong size never maps", wrongSize: true, wantError: true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, mock := testApp(t)
			endpoint := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if tc.dryRun || !strings.HasSuffix(r.URL.Path, "/"+key) {
					t.Errorf("unexpected OSS request: %s %s", r.Method, r.URL.Path)
				}
				switch r.Method {
				case http.MethodPut:
					body, err := io.ReadAll(r.Body)
					if err != nil || !bytes.Equal(body, data.Bytes()) || r.Header.Get("x-oss-object-acl") != "" || r.Header.Get("Content-Type") != "image/png" {
						t.Errorf("unexpected OSS upload: %v, ACL=%q, content type=%q", err, r.Header.Get("x-oss-object-acl"), r.Header.Get("Content-Type"))
					}
				case http.MethodHead:
					size := data.Len()
					if tc.wrongSize {
						size++
					}
					w.Header().Set("Content-Length", fmt.Sprint(size))
				default:
					t.Errorf("unexpected HTTP method: %s", r.Method)
				}
				w.WriteHeader(http.StatusOK)
			}))
			defer endpoint.Close()
			store := &ossStore{client: oss.NewClient(oss.LoadDefaultConfig().
				WithEndpoint(endpoint.URL).WithRegion("cn-hangzhou").WithUsePathStyle(true).
				WithDisableUploadCRC64Check(true).WithCredentialsProvider(credentials.NewStaticCredentialsProvider("test-key", "test-secret"))), bucket: "migration-test"}
			filePath := filepath.Join(t.TempDir(), "legacy.png")
			if err := os.WriteFile(filePath, data.Bytes(), 0600); err != nil {
				t.Fatal(err)
			}
			file, err := os.Open(filePath)
			if err != nil {
				t.Fatal(err)
			}
			defer file.Close()
			if tc.wantWrite {
				mock.ExpectExec("INSERT INTO `yu_imgo_object`").WithArgs(key, int64(5), src).WillReturnResult(sqlmock.NewResult(0, 1))
			}
			size, changed, err := a.copyMigrationImage(context.Background(), store, file, 5, src, "png", tc.dryRun)
			if changed != tc.wantWrite || (err != nil) != tc.wantError || (err == nil && size != int64(data.Len())) {
				t.Fatalf("size=%d changed=%v err=%v", size, changed, err)
			}
			if err := mock.ExpectationsWereMet(); err != nil {
				t.Fatal(err)
			}
		})
	}
}
