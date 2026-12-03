package server

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"

	oss "github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss"
)

type ImageMigrationResult struct {
	Ready, Migrated, Skipped, Failed int
	Bytes                            int64
}

func openMigrationImage(root, src string) (*os.File, string, error) {
	target := strings.TrimPrefix(src, "/")
	if strings.ContainsAny(target, `\:?#`) || path.Clean(target) != target || !safeAsset(target) ||
		!(strings.HasPrefix(target, "storage/image/") || strings.HasPrefix(target, "image/") || strings.HasPrefix(target, "emoji/") || strings.HasPrefix(target, "cover/")) {
		return nil, "", errors.New("不是本地上传图片路径")
	}
	ext := strings.ToLower(strings.TrimPrefix(path.Ext(target), "."))
	if _, kind := fileCategory(ext, false); kind != "image" {
		return nil, "", errors.New("不支持的图片扩展名")
	}
	resolved, err := filepath.EvalSymlinks(filepath.Join(root, filepath.FromSlash(target)))
	if err != nil {
		return nil, "", err
	}
	rel, err := filepath.Rel(root, resolved)
	if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(os.PathSeparator)) {
		return nil, "", errors.New("图片路径超出上传目录")
	}
	info, err := os.Stat(resolved)
	if err != nil {
		return nil, "", err
	}
	if !info.Mode().IsRegular() || info.Size() == 0 {
		return nil, "", errors.New("图片不是非空普通文件")
	}
	file, err := os.Open(resolved)
	return file, ext, err
}

// MigrateLocalImagesToOSS copies registered local uploads and switches their
// storage mapping only after the corresponding OSS object is verified.
func (a *App) MigrateLocalImagesToOSS(ctx context.Context, dryRun bool) (ImageMigrationResult, error) {
	var result ImageMigrationResult
	config := a.config(ctx, "fileUpload")
	store, err := a.directAliyunStore(config)
	if err != nil {
		return result, err
	}
	// PUT and verification use the bucket endpoint. Existing downloads keep
	// using the configured download domain through objectURL.
	if aliyun := obj(config["aliyun"]); !dryRun && str(aliyun["domain"]) != "" {
		origin := M{}
		for key, value := range aliyun {
			if key != "domain" {
				origin[key] = value
			}
		}
		store, err = a.directAliyunStore(M{"disk": "aliyun", "aliyun": origin})
		if err != nil {
			return result, err
		}
	}
	root, err := filepath.EvalSymlinks(a.cfg.PublicDir)
	if err != nil {
		return result, err
	}
	root, err = filepath.Abs(root)
	if err != nil {
		return result, err
	}
	var after int64
	for {
		files, err := rows(ctx, a.db, "SELECT f.file_id,f.src FROM "+a.t("file")+" f LEFT JOIN "+a.t("imgo_object")+" o ON o.file_id=f.file_id WHERE f.file_id>? AND (f.cate=2 OR f.file_type LIKE 'image/%') AND f.status=1 AND COALESCE(f.delete_time,0)=0 AND (o.file_id IS NULL OR o.disk='local') ORDER BY f.file_id LIMIT 200", after)
		if err != nil {
			return result, err
		}
		if len(files) == 0 {
			return result, nil
		}
		for _, item := range files {
			if err := ctx.Err(); err != nil {
				return result, err
			}
			after = number(item["file_id"])
			src := str(item["src"])
			file, ext, err := openMigrationImage(root, src)
			if err != nil {
				result.Skipped++
				a.log.Warn("跳过历史图片", "file_id", after, "reason", err)
				continue
			}
			size, migrated, err := a.copyMigrationImage(ctx, store, file, after, src, ext, dryRun)
			file.Close()
			if err != nil {
				result.Failed++
				a.log.Warn("历史图片迁移失败", "file_id", after, "error", err)
				continue
			}
			result.Ready++
			result.Bytes += size
			if migrated {
				result.Migrated++
			}
		}
	}
}

func (a *App) copyMigrationImage(ctx context.Context, store *ossStore, file *os.File, id int64, src, ext string, dryRun bool) (int64, bool, error) {
	var header [512]byte
	n, err := file.Read(header[:])
	if err != nil {
		return 0, false, err
	}
	mime := http.DetectContentType(header[:n])
	if !strings.HasPrefix(mime, "image/") {
		return 0, false, errors.New("不是有效的图片文件")
	}
	if dryRun {
		info, err := file.Stat()
		if err != nil {
			return 0, false, err
		}
		return info.Size(), false, nil
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return 0, false, err
	}
	hash := sha256.New()
	size, err := io.Copy(hash, file)
	if err != nil {
		return 0, false, err
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		return 0, false, err
	}
	key := fmt.Sprintf("imgo-migrated/images/%d-%x.%s", id, hash.Sum(nil), ext)
	objectCtx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	_, err = store.client.PutObject(objectCtx, &oss.PutObjectRequest{
		Bucket: oss.Ptr(store.bucket), Key: oss.Ptr(key), Body: file,
		ContentLength: oss.Ptr(size), ContentType: oss.Ptr(mime),
	})
	if err != nil {
		return 0, false, err
	}
	remote, err := statDirectObject(objectCtx, store, key)
	if err != nil {
		return 0, false, err
	}
	if remote.ContentLength != size {
		return 0, false, errors.New("OSS 与本地图片大小不一致")
	}
	updated, err := a.db.ExecContext(ctx, "INSERT INTO "+a.t("imgo_object")+" (file_id,disk,object_key) SELECT f.file_id,'aliyun',? FROM "+a.t("file")+" f WHERE f.file_id=? AND f.src=? AND f.status=1 AND COALESCE(f.delete_time,0)=0 ON DUPLICATE KEY UPDATE object_key=IF(disk='local',VALUES(object_key),object_key),disk=IF(disk='local','aliyun',disk)", key, id, src)
	if err != nil {
		return 0, false, err
	}
	changed, err := updated.RowsAffected()
	return size, changed > 0, err
}
