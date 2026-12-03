package server

import (
	"context"
	"net/url"
	"strings"
)

type publicMediaField struct {
	target M
	name   string
	source string
	preset string
}

func addPublicMediaField(out *[]publicMediaField, target M, name, source, preset string) {
	u, err := url.Parse(source)
	if err != nil || u.Host != "" || u.Scheme != "" {
		return
	}
	path := strings.TrimPrefix(strings.TrimPrefix(u.Path, "./"), "/")
	if strings.HasPrefix(path, "storage/") {
		*out = append(*out, publicMediaField{target, name, path, preset})
	}
}

func collectPublicAvatar(out *[]publicMediaField, row M) {
	if source, ok := row["ossGroupAvatar"]; ok {
		addPublicMediaField(out, row, "avatar", str(source), "avatar")
		delete(row, "ossGroupAvatar")
		return
	}
	addPublicMediaField(out, row, "avatar", str(row["avatar"]), "avatar")
}

func collectPublicMedia(out *[]publicMediaField, row M) {
	collectPublicAvatar(out, row)
	for _, nested := range []string{"fromUser", "userInfo", "contactInfo"} {
		if row[nested] != nil {
			collectPublicAvatar(out, obj(row[nested]))
		}
	}
	if number(row["file_id"]) <= 0 {
		return
	}
	if number(row["msg_id"]) > 0 {
		switch str(row["type"]) {
		case "image", "file", "video", "voice":
			source := str(row["content"])
			for _, name := range []string{"content", "preview", "download"} {
				addPublicMediaField(out, row, name, source, "")
			}
			if str(row["type"]) == "video" {
				extensions := obj(row["extends"])
				addPublicMediaField(out, row, "poster", str(extensions["poster"]), "chat")
			}
		}
		return
	}
	source := str(row["src"])
	for _, name := range []string{"download", "preview"} {
		if str(row[name]) != "" {
			addPublicMediaField(out, row, name, source, "")
		}
	}
	addPublicMediaField(out, row, "url", str(row["url"]), "")
	if str(row["msg_type"]) == "image" {
		addPublicMediaField(out, row, "extUrl", source, "chat")
	}
}

func publicMediaRoute(path string) bool {
	switch path {
	case "/enterprise/im/getcontacts", "/enterprise/im/getcontactinfo", "/enterprise/im/getuserinfo",
		"/enterprise/im/getmessagelist", "/enterprise/im/sendmessage", "/enterprise/im/forwardmessage",
		"/enterprise/group/groupuserlist", "/enterprise/files/index", "/manage/files/index",
		"/manage/message/index", "/manage/message/getcontacts", "/enterprise/callvideo/index", "/common/upload/uploadfile",
		"/common/upload/completedirect":
		return true
	}
	return false
}

// Add optional OSS display addresses after authorization. The original fields
// keep the paths used by older clients and by uploads that reference a file.
func (a *App) applyPublicMedia(ctx context.Context, data any) {
	var fields []publicMediaField
	switch value := data.(type) {
	case M:
		collectPublicMedia(&fields, value)
	case []M:
		for _, row := range value {
			collectPublicMedia(&fields, row)
		}
	}
	if len(fields) == 0 {
		return
	}
	seen := make(map[string]bool)
	var args []any
	for _, field := range fields {
		if !seen[field.source] {
			seen[field.source] = true
			args = append(args, "/"+field.source, field.source)
		}
	}
	mapped, err := rows(ctx, a.db, "SELECT f.src,o.object_key FROM "+a.t("file")+" f JOIN "+a.t("imgo_object")+" o ON o.file_id=f.file_id WHERE o.disk='aliyun' AND f.status=1 AND COALESCE(f.delete_time,0)=0 AND f.src IN ("+marks(len(args))+")", args...)
	if err != nil || len(mapped) == 0 {
		return
	}
	store, err := newObjectStore("aliyun", obj(a.config(ctx, "fileUpload")["aliyun"]))
	if err != nil {
		return
	}
	keys := make(map[string]string, len(mapped))
	for _, row := range mapped {
		keys[strings.TrimPrefix(str(row["src"]), "/")] = str(row["object_key"])
	}
	for _, field := range fields {
		key := keys[field.source]
		if key == "" {
			continue
		}
		target, err := store.ReadURL(ctx, key, thumbnailWidth(field.preset, field.source))
		if err == nil && target != "" {
			media, ok := field.target["ossMedia"].(M)
			if !ok {
				media = M{}
				field.target["ossMedia"] = media
			}
			media[field.name] = target
		}
	}
}
