package handler

import (
	"crypto/rand"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

const maxUploadBytes = 5 << 20 // 5 MB

var allowedImageExt = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
}

// UploadHandler mengelola unggahan foto bukti lapangan secara aman (maks 5MB, validasi magic bytes)
type UploadHandler struct {
	uploadDir string
}

func NewUploadHandler(uploadDir string) *UploadHandler {
	if strings.TrimSpace(uploadDir) == "" {
		uploadDir = "uploads"
	}
	_ = os.MkdirAll(uploadDir, 0o755)
	return &UploadHandler{uploadDir: uploadDir}
}

func (h *UploadHandler) UploadPhoto(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxUploadBytes+1024)
	if err := r.ParseMultipartForm(maxUploadBytes); err != nil {
		writeError(w, http.StatusBadRequest, "ukuran file terlalu besar (maksimal 5 MB) atau format form tidak valid")
		return
	}

	file, _, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "field 'file' wajib disertakan")
		return
	}
	defer file.Close()

	data, err := io.ReadAll(io.LimitReader(file, maxUploadBytes+1))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal membaca file unggahan")
		return
	}
	if len(data) == 0 {
		writeError(w, http.StatusBadRequest, "file gambar kosong")
		return
	}
	if len(data) > maxUploadBytes {
		writeError(w, http.StatusBadRequest, "ukuran gambar melebihi batas maksimal 5 MB")
		return
	}

	mimeType := http.DetectContentType(data)
	ext, ok := allowedImageExt[mimeType]
	if !ok {
		writeError(w, http.StatusBadRequest, "hanya gambar JPG, PNG, atau WebP yang diperbolehkan")
		return
	}

	randBytes := make([]byte, 16)
	if _, err := rand.Read(randBytes); err != nil {
		writeError(w, http.StatusInternalServerError, "gagal membuat nama file")
		return
	}
	filename := hex.EncodeToString(randBytes) + ext
	dstPath := filepath.Join(h.uploadDir, filename)

	if err := os.WriteFile(dstPath, data, 0o644); err != nil {
		writeError(w, http.StatusInternalServerError, "gagal menyimpan foto bukti")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"data": map[string]string{
			"url":      "/uploads/" + filename,
			"filename": filename,
			"mime":     mimeType,
		},
	})
}

func (h *UploadHandler) ServePhoto(w http.ResponseWriter, r *http.Request) {
	name := filepath.Base(r.PathValue("filename"))
	if name == "." || name == "/" || strings.Contains(name, "..") {
		http.NotFound(w, r)
		return
	}
	fullPath := filepath.Join(h.uploadDir, name)
	if _, err := os.Stat(fullPath); err != nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "public, max-age=86400")
	http.ServeFile(w, r, fullPath)
}
