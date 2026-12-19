package server

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	oss "github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss"
	"github.com/aliyun/alibabacloud-oss-go-sdk-v2/oss/credentials"
	"github.com/qiniu/go-sdk/v7/auth"
	qiniu "github.com/qiniu/go-sdk/v7/storage"
	cos "github.com/tencentyun/cos-go-sdk-v5"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

type objectStore interface {
	Put(context.Context, string, string, string) error
	ReadURL(context.Context, string, int) (string, error)
}
type ossStore struct {
	client     *oss.Client
	bucket     string
	publicHost string
}

func (s *ossStore) Put(ctx context.Context, key, file, mime string) error {
	f, e := os.Open(file)
	if e != nil {
		return e
	}
	defer f.Close()
	_, e = s.client.PutObject(ctx, &oss.PutObjectRequest{Bucket: oss.Ptr(s.bucket), Key: oss.Ptr(key), Body: f, ContentType: oss.Ptr(mime)})
	return e
}
func (s *ossStore) ReadURL(_ context.Context, key string, width int) (string, error) {
	target := url.URL{Scheme: "https", Host: s.publicHost, Path: "/" + key}
	if width > 0 {
		process := fmt.Sprintf("image/resize,m_lfit,w_%d,h_%d,limit_1", width, width)
		target.RawQuery = url.Values{"x-oss-process": {process}}.Encode()
	}
	return target.String(), nil
}

func (s *ossStore) openObject(ctx context.Context, key string) (*oss.GetObjectResult, error) {
	return s.client.GetObject(ctx, &oss.GetObjectRequest{Bucket: oss.Ptr(s.bucket), Key: oss.Ptr(key)})
}

type cosStore struct{ client *cos.Client }

func (s *cosStore) Put(ctx context.Context, key, file, mime string) error {
	_, e := s.client.Object.PutFromFile(ctx, key, file, &cos.ObjectPutOptions{ObjectPutHeaderOptions: &cos.ObjectPutHeaderOptions{ContentType: mime}})
	return e
}
func (s *cosStore) ReadURL(ctx context.Context, key string, _ int) (string, error) {
	u, e := s.client.Object.GetPresignedURL2(ctx, http.MethodGet, key, 5*time.Minute, nil)
	if e != nil {
		return "", e
	}
	return u.String(), nil
}

type qiniuStore struct {
	credentials    *auth.Credentials
	bucket, domain string
}

func (s *qiniuStore) Put(ctx context.Context, key, file, mime string) error {
	policy := qiniu.PutPolicy{Scope: s.bucket + ":" + key, Expires: 600}
	up := qiniu.NewFormUploader(&qiniu.Config{UseHTTPS: true})
	var result qiniu.PutRet
	return up.PutFile(ctx, &result, policy.UploadToken(s.credentials), key, file, &qiniu.PutExtra{MimeType: mime})
}
func (s *qiniuStore) ReadURL(_ context.Context, key string, _ int) (string, error) {
	return qiniu.MakePrivateURLv2(s.credentials, s.domain, key, time.Now().Add(5*time.Minute).Unix()), nil
}

func normalizeAliyunCNAME(value string) (string, error) {
	value = strings.TrimSpace(value)
	if value == "" {
		return "", clientError{"云存储缺少配置项：aliyun.domain", 503}
	}
	if !strings.Contains(value, "://") {
		value = "https://" + value
	}
	u, err := url.Parse(value)
	if err != nil || u == nil {
		return "", clientError{"ESA/CNAME 域名必须为已绑定 OSS 的 HTTPS 自定义域名", 400}
	}
	host := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
	invalidPath := u.Path != "" && u.Path != "/"
	if u.Scheme != "https" || host == "" || u.User != nil || u.Port() != "" || invalidPath || u.RawQuery != "" || u.Fragment != "" || net.ParseIP(host) != nil || !strings.Contains(host, ".") || host == "localhost" || strings.HasSuffix(host, ".local") || strings.HasSuffix(host, ".internal") || host == "aliyuncs.com" || strings.HasSuffix(host, ".aliyuncs.com") {
		return "", clientError{"ESA/CNAME 域名必须为已绑定 OSS 的 HTTPS 自定义域名", 400}
	}
	return "https://" + host, nil
}

func newObjectStore(disk string, c M) (objectStore, error) {
	required := func(keys ...string) error {
		for _, key := range keys {
			if str(c[key]) == "" {
				return clientError{"云存储缺少配置项：" + disk + "." + key, 503}
			}
		}
		return nil
	}
	switch disk {
	case "aliyun":
		if e := required("bucket", "endpoint", "accessId", "accessSecret"); e != nil {
			return nil, e
		}
		endpoint := str(c["endpoint"])
		if !strings.Contains(endpoint, "://") {
			endpoint = "https://" + endpoint
		}
		u, e := url.Parse(endpoint)
		if e != nil || u.Scheme != "https" || !strings.HasSuffix(u.Hostname(), ".aliyuncs.com") {
			return nil, clientError{"OSS endpoint 必须为 HTTPS 阿里云域名", 400}
		}
		region := str(c["region"])
		if region == "" {
			region = strings.TrimPrefix(strings.Split(u.Hostname(), ".")[0], "oss-")
			region = strings.TrimSuffix(region, "-internal")
		}
		requestEndpoint := endpoint
		useCNAME := false
		if strings.TrimSpace(str(c["domain"])) != "" {
			requestEndpoint, e = normalizeAliyunCNAME(str(c["domain"]))
			if e != nil {
				return nil, e
			}
			useCNAME = true
		}
		cfg := oss.LoadDefaultConfig().WithRegion(region).WithEndpoint(requestEndpoint).WithCredentialsProvider(credentials.NewStaticCredentialsProvider(str(c["accessId"]), str(c["accessSecret"]))).WithHttpClient(&http.Client{Timeout: 60 * time.Second})
		if useCNAME {
			cfg = cfg.WithUseCName(true)
		}
		bucket := str(c["bucket"])
		host := strings.Replace(u.Hostname(), "-internal.aliyuncs.com", ".aliyuncs.com", 1)
		publicHost := bucket + "." + host
		if useCNAME {
			publicHost = strings.TrimPrefix(requestEndpoint, "https://")
		}
		return &ossStore{client: oss.NewClient(cfg), bucket: bucket, publicHost: publicHost}, nil
	case "qcloud":
		if e := required("bucket", "region", "secretId", "secretKey"); e != nil {
			return nil, e
		}
		bucket := str(c["bucket"])
		if str(c["appId"]) != "" && !strings.HasSuffix(bucket, "-"+str(c["appId"])) {
			bucket += "-" + str(c["appId"])
		}
		host := fmt.Sprintf("https://%s.cos.%s.myqcloud.com", bucket, str(c["region"]))
		u, e := url.Parse(host)
		if e != nil || strings.ContainsAny(bucket+str(c["region"]), "/\\@?#:") {
			return nil, clientError{"COS 配置无效", 400}
		}
		client := cos.NewClient(&cos.BaseURL{BucketURL: u}, &http.Client{Timeout: 60 * time.Second, Transport: &cos.AuthorizationTransport{SecretID: str(c["secretId"]), SecretKey: str(c["secretKey"])}})
		return &cosStore{client}, nil
	case "qiniu":
		if e := required("bucket", "url", "accessKey", "secretKey"); e != nil {
			return nil, e
		}
		domain := strings.TrimRight(str(c["url"]), "/")
		u, e := url.Parse(domain)
		if e != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil {
			return nil, clientError{"七牛下载域名必须使用 HTTPS", 400}
		}
		return &qiniuStore{auth.New(str(c["accessKey"]), str(c["secretKey"])), str(c["bucket"]), domain}, nil
	}
	return nil, clientError{"不支持的存储类型", 400}
}
func (a *App) uploadCloud(ctx context.Context, config M, key, path, mime string) error {
	store, e := newObjectStore(str(config["disk"]), obj(config[str(config["disk"])]))
	if e != nil {
		return e
	}
	ctx, cancel := context.WithTimeout(ctx, 60*time.Second)
	defer cancel()
	return store.Put(ctx, key, path, mime)
}
func (a *App) objectURL(ctx context.Context, f M) (string, error) {
	return a.imageObjectURL(ctx, f, 0)
}
func (a *App) imageObjectURL(ctx context.Context, f M, width int) (string, error) {
	store, key, err := a.fileObject(ctx, f)
	if err != nil || store == nil {
		return "", err
	}
	return store.ReadURL(ctx, key, width)
}

func (a *App) fileObject(ctx context.Context, f M) (objectStore, string, error) {
	config := a.config(ctx, "fileUpload")
	disk := str(config["disk"])
	key := strings.TrimLeft(str(f["src"]), "/")
	meta, e := one(ctx, a.db, "SELECT disk,object_key FROM "+a.t("imgo_object")+" WHERE file_id=?", f["file_id"])
	if e == nil {
		disk = str(meta["disk"])
		key = str(meta["object_key"])
	} else if !errors.Is(e, sql.ErrNoRows) {
		return nil, "", e
	} else if strings.HasPrefix(key, "storage/") {
		return nil, "", nil
	}
	if disk == "" || disk == "local" {
		return nil, "", nil
	}
	store, e := newObjectStore(disk, obj(config[disk]))
	return store, key, e
}
