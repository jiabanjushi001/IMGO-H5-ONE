package server

import (
	"crypto/sha256"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"strings"

	"github.com/gin-gonic/gin"
	xdraw "golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
)

func thumbnailWidth(preset, src string) int {
	switch strings.ToLower(filepath.Ext(src)) {
	case ".jpg", ".jpeg", ".png", ".webp":
	default:
		return 0
	}
	switch preset {
	case "avatar":
		return 128
	case "chat":
		return 640
	}
	return 0
}

// Keep concurrent cache misses from decoding many large originals at once.
var thumbnailWorkers = make(chan struct{}, 2)

func serveLocalThumbnail(c *gin.Context, root, source string, info os.FileInfo, width int) bool {
	if width == 0 {
		return false
	}
	dir := filepath.Join(root, "storage", ".imgo-thumbnails")
	key := sha256.Sum256([]byte(fmt.Sprintf("v1:%s:%d:%d:%d", source, info.Size(), info.ModTime().UnixNano(), width)))
	ext, contentType := ".png", "image/png"
	if extension := strings.ToLower(filepath.Ext(source)); extension == ".jpg" || extension == ".jpeg" {
		ext, contentType = ".jpg", "image/jpeg"
	}
	cache := filepath.Join(dir, fmt.Sprintf("%x%s", key, ext))
	if _, err := os.Stat(cache); err != nil {
		select {
		case thumbnailWorkers <- struct{}{}:
			defer func() { <-thumbnailWorkers }()
		default:
			return false
		}
		if !writeLocalThumbnail(source, cache, width, ext) {
			return false
		}
	}
	c.Header("Content-Type", contentType)
	c.File(cache)
	return true
}

func writeLocalThumbnail(source, cache string, limit int, ext string) bool {
	file, err := os.Open(source)
	if err != nil {
		return false
	}
	defer file.Close()
	cfg, format, err := image.DecodeConfig(file)
	if err != nil || (format != "jpeg" && format != "png" && format != "webp") ||
		cfg.Width < 1 || cfg.Height < 1 || cfg.Width > 12000 || cfg.Height > 12000 || int64(cfg.Width)*int64(cfg.Height) > 40_000_000 ||
		max(cfg.Width, cfg.Height) <= limit {
		return false
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return false
	}
	original, _, err := image.Decode(file)
	if err != nil {
		return false
	}
	longest := max(cfg.Width, cfg.Height)
	width, height := max(1, cfg.Width*limit/longest), max(1, cfg.Height*limit/longest)
	scaled := image.NewRGBA(image.Rect(0, 0, width, height))
	xdraw.CatmullRom.Scale(scaled, scaled.Bounds(), original, original.Bounds(), xdraw.Src, nil)
	dir := filepath.Dir(cache)
	if err := os.MkdirAll(dir, 0750); err != nil {
		return false
	}
	tmp, err := os.CreateTemp(dir, "thumbnail-*")
	if err != nil {
		return false
	}
	defer os.Remove(tmp.Name())
	if ext == ".jpg" {
		err = jpeg.Encode(tmp, scaled, &jpeg.Options{Quality: 79})
	} else {
		err = png.Encode(tmp, scaled)
	}
	closeErr := tmp.Close()
	return err == nil && closeErr == nil && os.Rename(tmp.Name(), cache) == nil
}
