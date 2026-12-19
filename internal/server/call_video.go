package server

import (
	"context"
	"database/sql"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// callVideo exposes a mentor's or the super administrator's own uploaded
// videos as the selectable source library for a labelled recorded-video call.
// The file remains protected by the normal media authorization checks.
func (a *App) callVideo(r *request) (any, error) {
	enabled, err := a.preparedVideoEnabled(r.ctx(), a.db, r.uid())
	if err != nil {
		return nil, err
	}
	if !enabled {
		return nil, deny()
	}
	if action(r) != "index" {
		return nil, r.fail("未知操作")
	}

	return a.listCallVideos(r, r.n("oss_capable") == 1 && a.callVideoOSSEnabled(r.ctx()))
}

func (a *App) manageCallVideo(r *request) (any, error) {
	op := action(r)
	if op == "setplayback" && r.uid() != 1 {
		return nil, deny()
	}
	allowed, err := a.preparedVideoEnabled(r.ctx(), a.db, r.uid())
	if err != nil {
		return nil, err
	}
	if !allowed {
		return nil, deny()
	}
	switch op {
	case "index":
		return a.listCallVideos(r, false)
	case "settings":
		return M{
			"can_set_playback": r.uid() == 1,
			"oss_enabled":      a.callVideoOSSEnabled(r.ctx()),
			"upload_to_oss":    str(a.config(r.ctx(), "fileUpload")["disk"]) == "aliyun",
		}, nil
	case "setplayback":
		enabled := r.s("enabled")
		if enabled != "0" && enabled != "1" {
			return nil, r.fail("预设视频播放开关无效")
		}
		if enabled == "1" {
			config := a.config(r.ctx(), "fileUpload")
			if str(config["disk"]) != "aliyun" {
				return nil, r.fail("请先启用阿里云 OSS 存储")
			}
			if _, err := newObjectStore("aliyun", obj(config["aliyun"])); err != nil {
				return nil, err
			}
		}
		return nil, r.exec("UPDATE "+a.t("config")+" SET value=JSON_SET(value,'$.preparedVideoOSS',?),update_time=? WHERE name='chatInfo' AND status=1", enabled, time.Now().Unix())
	}
	return nil, r.fail("未知操作")
}

func (a *App) callVideoOSSEnabled(ctx context.Context) bool {
	return number(a.config(ctx, "chatInfo")["preparedVideoOSS"]) == 1
}

func (a *App) listCallVideos(r *request, ossOnly bool) (any, error) {
	limit, offset := r.pagination()
	where := "user_id=? AND status=1 AND COALESCE(delete_time,0)=0 AND cate=4"
	ossReady := "LOWER(ext)='mp4' AND EXISTS (SELECT 1 FROM " + a.t("imgo_object") + " o WHERE o.file_id=" + a.t("file") + ".file_id AND o.disk='aliyun' AND o.object_key LIKE 'storage/video/%')"
	if ossOnly {
		where += " AND " + ossReady
	}
	count, err := r.one("SELECT COUNT(*) n FROM "+a.t("file")+" WHERE "+where, r.uid())
	if err != nil {
		return nil, err
	}
	r.count = number(count["n"])
	fields := "file_id,name,ext,src,size,create_time"
	if effectivePath(r.c) == "/manage/callvideo/index" {
		fields += ",(" + ossReady + ") AS oss_ready"
	}
	items, err := r.list("SELECT "+fields+" FROM "+a.t("file")+" WHERE "+where+" ORDER BY file_id DESC LIMIT ? OFFSET ?", r.uid(), limit, offset)
	if err != nil {
		return nil, err
	}
	available := make([]M, 0, len(items))
	for _, item := range items {
		ok, checkErr := a.callVideoAvailable(r.ctx(), item)
		if checkErr != nil {
			return nil, checkErr
		}
		if !ok {
			if r.count > 0 {
				r.count--
			}
			continue
		}
		name := strings.TrimSpace(str(item["name"]))
		ext := strings.TrimSpace(str(item["ext"]))
		if ext != "" && !strings.HasSuffix(strings.ToLower(name), "."+strings.ToLower(ext)) {
			name += "." + ext
		}
		item["name"] = name
		item["url"] = a.mediaPath(str(item["src"]))
		item["oss_playback"] = ossOnly
		delete(item, "src")
		available = append(available, item)
	}
	return available, nil
}

func (a *App) callVideoOSSURL(ctx context.Context, fileID, ownerID int64) (string, error) {
	row, err := one(ctx, a.db, "SELECT o.object_key FROM "+a.t("imgo_object")+" o JOIN "+a.t("file")+" f ON f.file_id=o.file_id WHERE f.file_id=? AND f.user_id=? AND f.cate=4 AND LOWER(f.ext)='mp4' AND f.status=1 AND COALESCE(f.delete_time,0)=0 AND o.disk='aliyun' AND o.object_key<>''", fileID, ownerID)
	if err != nil {
		return "", err
	}
	key := str(row["object_key"])
	if !strings.HasPrefix(key, "storage/video/") || !safeAsset(key) {
		return "", sql.ErrNoRows
	}
	config := a.config(ctx, "fileUpload")
	store, err := newObjectStore("aliyun", obj(config["aliyun"]))
	if err != nil {
		return "", err
	}
	return store.ReadURL(ctx, key, 0)
}

func (a *App) preparedVideoEnabled(ctx context.Context, db DB, userID int64) (bool, error) {
	if userID == 1 {
		return true, nil
	}
	return a.mentorEnabled(ctx, db, userID)
}

func (a *App) validateRecordedCallVideo(r *request) (M, error) {
	if r.n("type") != 1 {
		return nil, r.fail("预录视频仅支持视频通话")
	}
	enabled, err := a.preparedVideoEnabled(r.ctx(), a.db, r.uid())
	if err != nil {
		return nil, err
	}
	if !enabled {
		return nil, deny()
	}
	fileID := r.n("video_file_id")
	if fileID < 1 {
		return nil, r.fail("请选择预录视频")
	}
	file, err := r.one("SELECT file_id,user_id,cate,status,delete_time,src FROM "+a.t("file")+" WHERE file_id=? AND user_id=? AND cate=4 AND status=1 AND COALESCE(delete_time,0)=0", fileID, r.uid())
	if errors.Is(err, sql.ErrNoRows) {
		return nil, r.fail("预录视频不存在或不属于当前账号")
	}
	if err != nil {
		return nil, err
	}
	available, err := a.callVideoAvailable(r.ctx(), file)
	if err != nil {
		return nil, err
	}
	if !available {
		return nil, r.fail("预设视频文件已丢失，请重新上传")
	}
	return file, nil
}

func (a *App) callVideoAvailable(ctx context.Context, file M) (bool, error) {
	rel := strings.TrimLeft(str(file["src"]), "/")
	if !strings.HasPrefix(rel, "storage/video/") || !safeAsset(rel) {
		return false, nil
	}
	root, err := filepath.Abs(a.cfg.PublicDir)
	if err != nil {
		return false, err
	}
	full, err := filepath.Abs(filepath.Join(root, filepath.FromSlash(rel)))
	if err != nil {
		return false, err
	}
	if !strings.HasPrefix(full, root+string(os.PathSeparator)) {
		return false, nil
	}
	info, err := os.Stat(full)
	if err == nil {
		return !info.IsDir(), nil
	}
	if !errors.Is(err, os.ErrNotExist) {
		return false, err
	}
	_, err = one(ctx, a.db, "SELECT file_id FROM "+a.t("imgo_object")+" WHERE file_id=? AND disk<>'' AND object_key<>'' LIMIT 1", number(file["file_id"]))
	if err == nil {
		return true, nil
	}
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	return false, err
}
