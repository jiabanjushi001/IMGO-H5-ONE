package server

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	oss "github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss"
	"github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss/credentials"
	"github.com/gin-gonic/gin"
)

func TestOSSClipboardImageReturnsBytesWithoutRedirect(t *testing.T) {
	const key = "storage/image/original.png"
	const image = "test image bytes"
	endpoint := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/test-bucket/"+key {
			t.Errorf("unexpected OSS request %s %s", r.Method, r.URL.Path)
		}
		_, _ = io.WriteString(w, image)
	}))
	defer endpoint.Close()
	store := &ossStore{bucket: "test-bucket", client: oss.NewClient(oss.LoadDefaultConfig().
		WithEndpoint(endpoint.URL).WithRegion("cn-hangzhou").WithUsePathStyle(true).
		WithCredentialsProvider(credentials.NewStaticCredentialsProvider("test-key", "test-secret")))}
	a, _ := testApp(t)
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodGet, "/filedown/example?clipboard=1", nil)
	a.serveOSSClipboardImage(c, store, key)
	if recorder.Code != http.StatusOK || recorder.Body.String() != image || recorder.Header().Get("Location") != "" {
		t.Fatalf("expected OSS bytes in the response without redirect, got HTTP %d", recorder.Code)
	}
}

func TestPublicMediaBatchesMappingsAndKeepsLocalPaths(t *testing.T) {
	a, mock := testApp(t)
	local := M{"file_id": 2, "msg_id": 12, "type": "file", "content": "/storage/file/local.pdf", "download": "/filedown/local"}
	video := M{"file_id": 1, "msg_id": 11, "type": "video", "content": "/storage/video/clip.mp4",
		"download": "/filedown/clip", "extends": M{"poster": "/storage/cover/clip.jpg"}}
	group := M{"avatar": "/avatar/group-1/120/1", "ossGroupAvatar": "/storage/image/group.jpg"}
	upload := M{"file_id": 4, "src": "/storage/file/guide.pdf", "url": "/storage/file/guide.pdf"}
	sender := M{"avatar": "/storage/image/old.jpg"}
	fileMessage := M{"file_id": 4, "msg_id": 13, "type": "file", "content": "/storage/file/guide.pdf", "download": "/filedown/guide", "fromUser": sender}
	photo := M{"file_id": 3, "src": "/storage/image/old.jpg", "preview": "/storage/image/old.jpg",
		"msg_type": "image", "extUrl": "/storage/image/old.jpg", "download": "/filedown/photo"}
	mock.ExpectQuery("SELECT f.src,o.object_key").WithArgs(
		"/storage/video/clip.mp4", "storage/video/clip.mp4",
		"/storage/cover/clip.jpg", "storage/cover/clip.jpg",
		"/storage/file/local.pdf", "storage/file/local.pdf",
		"/storage/image/group.jpg", "storage/image/group.jpg",
		"/storage/image/old.jpg", "storage/image/old.jpg",
		"/storage/file/guide.pdf", "storage/file/guide.pdf",
	).WillReturnRows(sqlmock.NewRows([]string{"src", "object_key"}).
		AddRow("/storage/video/clip.mp4", "storage/video/clip.mp4").
		AddRow("/storage/cover/clip.jpg", "storage/cover/clip.jpg").
		AddRow("/storage/image/old.jpg", "imgo-migrated/images/photo.jpg").
		AddRow("/storage/image/group.jpg", "storage/image/group.jpg").
		AddRow("/storage/file/guide.pdf", "storage/file/guide.pdf"))
	mock.ExpectQuery("SELECT value FROM .*config").WithArgs("fileUpload").WillReturnRows(sqlmock.NewRows([]string{"value"}).
		AddRow(`{"aliyun":{"bucket":"example","endpoint":"oss-cn-hangzhou.aliyuncs.com","domain":"https://oss.example.com","accessId":"test","accessSecret":"test"}}`))
	a.applyPublicMedia(context.Background(), []M{video, local, group, photo, upload, fileMessage})
	for _, key := range []string{"content", "preview", "download"} {
		if got := obj(video["ossMedia"])[key]; got != "https://oss.example.com/storage/video/clip.mp4" {
			t.Fatalf("unexpected %s: %v", key, got)
		}
	}
	if video["content"] != "/storage/video/clip.mp4" || video["download"] != "/filedown/clip" || obj(video["extends"])["poster"] != "/storage/cover/clip.jpg" {
		t.Fatal("original video fields changed")
	}
	if local["download"] != "/filedown/local" || local["ossMedia"] != nil || group["avatar"] != "/avatar/group-1/120/1" || group["ossGroupAvatar"] != nil {
		t.Fatal("local media or group fallback changed")
	}
	if photo["src"] != "/storage/image/old.jpg" || photo["download"] != "/filedown/photo" || obj(photo["ossMedia"])["download"] != "https://oss.example.com/imgo-migrated/images/photo.jpg" {
		t.Fatal("migrated media needs a public URL and its original source path")
	}
	if upload["src"] != "/storage/file/guide.pdf" || upload["url"] != upload["src"] || obj(upload["ossMedia"])["url"] != "https://oss.example.com/storage/file/guide.pdf" {
		t.Fatal("original upload path must remain usable for message creation")
	}
	if fileMessage["download"] != "/filedown/guide" || obj(fileMessage["ossMedia"])["download"] != obj(upload["ossMedia"])["url"] || sender["avatar"] != photo["src"] {
		t.Fatal("file message or sender original fields changed")
	}
	for _, address := range []string{str(obj(photo["ossMedia"])["extUrl"]), str(obj(video["ossMedia"])["poster"]), str(obj(group["ossMedia"])["avatar"]), str(obj(sender["ossMedia"])["avatar"])} {
		u, err := url.Parse(address)
		if err != nil || u.Hostname() != "oss.example.com" || len(u.Query()) != 1 || u.Query().Get("x-oss-process") == "" {
			t.Fatalf("expected an unsigned public thumbnail: %s (%v)", address, err)
		}
	}
	if err := mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}
