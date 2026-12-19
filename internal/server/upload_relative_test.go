package server

import (
	"bytes"
	"github.com/DATA-DOG/go-sqlmock"
	"github.com/gin-gonic/gin"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/textproto"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestUploadReturnsRelativePaths(t *testing.T) {
	for _, action := range []string{"uploadFile", "uploadAvatar", "uploadImage", "uploadEmoji"} {
		t.Run(action, func(t *testing.T) {
			a, mock := testApp(t)
			a.cfg.BaseURL = "https://api.example"
			a.cfg.PublicDir = t.TempDir()
			var b bytes.Buffer
			w := multipart.NewWriter(&b)
			part, err := w.CreateFormFile("file", "test.png")
			if err != nil {
				t.Fatal(err)
			}
			if err := png.Encode(part, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
				t.Fatal(err)
			}
			w.Close()
			c, _ := gin.CreateTestContext(httptest.NewRecorder())
			c.Request = httptest.NewRequest("POST", "/common/upload/"+action, &b)
			c.Request.Header.Set("Content-Type", w.FormDataContentType())
			mock.ExpectQuery("SELECT value FROM `yu_config`").WillReturnRows(sqlmock.NewRows([]string{"value"}).AddRow(`{"disk":"local","size":50,"fileExt":["png"]}`))
			mock.ExpectBegin()
			mock.ExpectExec("INSERT INTO `yu_file`").WillReturnResult(sqlmock.NewResult(42, 1))
			mock.ExpectCommit()
			if action == "uploadAvatar" {
				mock.ExpectExec("UPDATE `yu_user`").WillReturnResult(sqlmock.NewResult(0, 1))
			}
			if action == "uploadEmoji" {
				mock.ExpectExec("INSERT INTO `yu_emoji`").WillReturnResult(sqlmock.NewResult(1, 1))
			}
			result, err := a.upload(&request{app: a, c: c, p: M{}, user: M{"user_id": 2}})
			if err != nil {
				t.Fatal(err)
			}
			path := str(result)
			if action == "uploadFile" {
				m := result.(M)
				path = str(m["url"])
				if path != str(m["src"]) {
					t.Fatal("src/url differ", m)
				}
			}
			if !strings.HasPrefix(path, "/storage/image/") || strings.Contains(path, "://") {
				t.Fatal("not relative", path)
			}
			if err := mock.ExpectationsWereMet(); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestLegacyUploadWithConsecutiveDots(t *testing.T) {
	const filename = "银发经济0..mp4"
	video := []byte("\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom")
	a, mock := testApp(t)
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	part, err := form.CreateFormFile("file", filename)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = part.Write(video); err != nil {
		t.Fatal(err)
	}
	if err = form.Close(); err != nil {
		t.Fatal(err)
	}
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	c.Request = httptest.NewRequest(http.MethodPost, "/common/upload/uploadFile", &body)
	c.Request.Header.Set("Content-Type", form.FormDataContentType())
	mock.ExpectQuery("SELECT value FROM `yu_config`").WithArgs("fileUpload").WillReturnRows(sqlmock.NewRows([]string{"value"}).AddRow(`{"disk":"local","fileExt":["mp4"]}`))
	mock.ExpectBegin()
	mock.ExpectExec("INSERT INTO `yu_file`").WillReturnResult(sqlmock.NewResult(42, 1))
	mock.ExpectCommit()
	result, err := a.upload(&request{app: a, c: c, p: M{}, user: M{"user_id": 2}})
	if err != nil {
		t.Fatal(err)
	}
	file := result.(M)
	src := str(file["src"])
	if file["name"] != "银发经济0." || file["ext"] != "mp4" || !strings.HasPrefix(src, "/storage/video/") || strings.Contains(src, filename) {
		t.Fatalf("unexpected stored file metadata: %v", file)
	}
	data, err := os.ReadFile(a.cfg.PublicDir + src)
	if err != nil || !bytes.Equal(data, video) {
		t.Fatalf("stored video bytes differ: %v", err)
	}
	if err = mock.ExpectationsWereMet(); err != nil {
		t.Fatal(err)
	}
}

func TestLegacyUploadUsesDecodedImageFormat(t *testing.T) {
	for _, tc := range []struct {
		name, filename, declaredType, allowed, wantExt string
		encode                                         func(io.Writer, image.Image) error
	}{
		{"PNG labelled JPEG", "photo.jpg", "image/jpeg", `["jpg","png"]`, "png", png.Encode},
		{"JPEG labelled PNG", "photo.png", "image/png", `["jpeg","png"]`, "jpeg", func(w io.Writer, img image.Image) error {
			return jpeg.Encode(w, img, nil)
		}},
		{"actual extension disabled", "photo.jpg", "image/jpeg", `["jpg"]`, "", png.Encode},
		{"submitted extension forbidden", "photo.svg", "image/svg+xml", `["svg","png"]`, "", png.Encode},
	} {
		t.Run(tc.name, func(t *testing.T) {
			a, mock := testApp(t)
			var imageData, body bytes.Buffer
			if err := tc.encode(&imageData, image.NewRGBA(image.Rect(0, 0, 2, 3))); err != nil {
				t.Fatal(err)
			}
			writer := multipart.NewWriter(&body)
			part, err := writer.CreatePart(textproto.MIMEHeader{
				"Content-Disposition": {`form-data; name="file"; filename="` + tc.filename + `"`},
				"Content-Type":        {tc.declaredType},
			})
			if err != nil {
				t.Fatal(err)
			}
			if _, err := part.Write(imageData.Bytes()); err != nil {
				t.Fatal(err)
			}
			if err := writer.Close(); err != nil {
				t.Fatal(err)
			}
			c, _ := gin.CreateTestContext(httptest.NewRecorder())
			c.Request = httptest.NewRequest(http.MethodPost, "/common/upload/uploadFile", &body)
			c.Request.Header.Set("Content-Type", writer.FormDataContentType())
			mock.ExpectQuery("SELECT value FROM `yu_config`").WillReturnRows(sqlmock.NewRows([]string{"value"}).AddRow(`{"disk":"local","fileExt":` + tc.allowed + `}`))
			if tc.wantExt != "" {
				mock.ExpectBegin()
				mock.ExpectExec("INSERT INTO `yu_file`").WillReturnResult(sqlmock.NewResult(42, 1))
				mock.ExpectCommit()
			}
			result, err := a.upload(&request{app: a, c: c, p: M{}, user: M{"user_id": 2}})
			if tc.wantExt == "" {
				if err == nil || !strings.Contains(err.Error(), "不允许上传此文件类型") {
					t.Fatalf("expected type rejection, got %v", err)
				}
			} else {
				if err != nil {
					t.Fatal(err)
				}
				file := result.(M)
				if file["ext"] != tc.wantExt || file["file_type"] != "image/"+tc.wantExt || filepath.Ext(str(file["src"])) != "."+tc.wantExt {
					t.Fatalf("unexpected stored file metadata: %v", file)
				}
				stored, err := os.ReadFile(a.cfg.PublicDir + str(file["src"]))
				if err != nil || !bytes.Equal(stored, imageData.Bytes()) {
					t.Fatalf("stored bytes differ: %v", err)
				}
			}
			if err := mock.ExpectationsWereMet(); err != nil {
				t.Fatal(err)
			}
		})
	}
}
