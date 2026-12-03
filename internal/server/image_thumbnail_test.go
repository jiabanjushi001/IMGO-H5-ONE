package server

import (
	"context"
	"image"
	"image/jpeg"
	"net/url"
	"os"
	"path/filepath"
	"testing"
)

func TestLocalImageThumbnail(t *testing.T) {
	dir := t.TempDir()
	source, thumb := filepath.Join(dir, "source.jpg"), filepath.Join(dir, "cache", "avatar.jpg")
	file, err := os.Create(source)
	if err != nil {
		t.Fatal(err)
	}
	if err := jpeg.Encode(file, image.NewRGBA(image.Rect(0, 0, 960, 480)), nil); err != nil {
		t.Fatal(err)
	}
	if err := file.Close(); err != nil {
		t.Fatal(err)
	}
	if !writeLocalThumbnail(source, thumb, thumbnailWidth("avatar", source), ".jpg") {
		t.Fatal("thumbnail was not written")
	}
	for _, item := range []struct {
		path          string
		width, height int
	}{{source, 960, 480}, {thumb, 128, 64}} {
		file, err := os.Open(item.path)
		if err != nil {
			t.Fatal(err)
		}
		cfg, err := jpeg.DecodeConfig(file)
		file.Close()
		if err != nil || cfg.Width != item.width || cfg.Height != item.height {
			t.Fatalf("unexpected size for %s: %v, %v", item.path, cfg, err)
		}
	}
}

func TestOSSThumbnailUsesPublicResizeURL(t *testing.T) {
	store, err := newObjectStore("aliyun", M{"bucket": "test-assets", "endpoint": "oss-cn-shenzhen.aliyuncs.com", "domain": "https://oss.example.com", "accessId": "key", "accessSecret": "secret"})
	if err != nil {
		t.Fatal(err)
	}
	address, err := store.ReadURL(context.Background(), "storage/image/test.jpg", thumbnailWidth("chat", "test.jpg"))
	if err != nil {
		t.Fatal(err)
	}
	parsed, err := url.Parse(address)
	if err != nil || parsed.Host != "oss.example.com" || parsed.Query().Get("x-oss-process") != "image/resize,m_lfit,w_640,h_640,limit_1" || len(parsed.Query()) != 1 {
		t.Fatalf("unexpected public thumbnail URL: %s, %v", address, err)
	}
}
