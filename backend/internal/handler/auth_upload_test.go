package handler

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"hse-backend/internal/auth"
	"hse-backend/internal/mailer"
	"hse-backend/internal/repository"
)

func TestAuthRBACAndResetFlow(t *testing.T) {
	adminHash, _ := auth.HashPassword("AdminHSE123!")
	demoHash, _ := auth.HashPassword("DemoHSE123!")

	authRepo := repository.NewMemoryAuthRepository(adminHash, demoHash)
	userRepo := repository.NewMemoryUserRepository()
	tokenSvc := auth.NewTokenService("test-secret", time.Hour)
	mailSvc := mailer.New(mailer.Config{SkipMX: true, AppBaseURL: "http://localhost:3000"})

	mux := http.NewServeMux()
	NewAuthHandler(authRepo, tokenSvc, mailSvc).RegisterRoutes(mux)
	userH := NewUserHandler(userRepo)
	mux.HandleFunc("POST /api/users", auth.RequireRoles(tokenSvc, []string{"admin"}, userH.Create))

	// 1. Login master admin (aksando.zulkarnain@gmail.com)
	loginBody := `{"email":"aksando.zulkarnain@gmail.com","password":"AdminHSE123!"}`
	req := httptest.NewRequest(http.MethodPost, "/api/auth/login", bytes.NewBufferString(loginBody))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for admin login, got %d: %s", rec.Code, rec.Body.String())
	}
	var adminLogin struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &adminLogin)
	if adminLogin.Token == "" {
		t.Fatalf("expected non-empty JWT token")
	}

	// 2. Login worker & test RBAC: worker tidak boleh POST /api/users (403 Forbidden)
	workerLoginBody := `{"email":"budi.worker@hse-demo.local","password":"DemoHSE123!"}`
	req = httptest.NewRequest(http.MethodPost, "/api/auth/login", bytes.NewBufferString(workerLoginBody))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	var workerLogin struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &workerLogin)

	newUserPayload := `{"name":"Baru","email":"baru@hse-demo.local","role":"worker","department":"Ops"}`
	req = httptest.NewRequest(http.MethodPost, "/api/users", bytes.NewBufferString(newUserPayload))
	req.Header.Set("Authorization", "Bearer "+workerLogin.Token)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for worker creating user, got %d", rec.Code)
	}

	// 3. Tanpa token -> 401 Unauthorized
	req = httptest.NewRequest(http.MethodPost, "/api/users", bytes.NewBufferString(newUserPayload))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", rec.Code)
	}

	// 4. Register user baru -> login sebelum verifikasi ditolak 403 -> verifikasi -> login sukses 200
	regPayload := `{"name":"Rina Kusuma","email":"rina@hse-demo.local","password":"Password123!","department":"HSE"}`
	req = httptest.NewRequest(http.MethodPost, "/api/auth/register", bytes.NewBufferString(regPayload))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for register, got %d: %s", rec.Code, rec.Body.String())
	}

	req = httptest.NewRequest(http.MethodPost, "/api/auth/login", bytes.NewBufferString(`{"email":"rina@hse-demo.local","password":"Password123!"}`))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 before email verification, got %d", rec.Code)
	}

	// Simulasikan konsumsi token reset password
	u, err := authRepo.FindByEmail(context.Background(), "rina@hse-demo.local")
	if err != nil {
		t.Fatalf("registered user not found: %v", err)
	}
	rawReset, hashReset, _ := auth.GenerateSecureToken()
	_ = authRepo.CreateToken(context.Background(), u.ID, hashReset, repository.TokenPurposeResetPassword, time.Now().UTC().Add(15*time.Minute))

	resetPayload := `{"token":"` + rawReset + `","new_password":"NewPassword99!"}`
	req = httptest.NewRequest(http.MethodPost, "/api/auth/reset-password", bytes.NewBufferString(resetPayload))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for reset-password, got %d: %s", rec.Code, rec.Body.String())
	}

	// Login dengan password baru berhasil
	req = httptest.NewRequest(http.MethodPost, "/api/auth/login", bytes.NewBufferString(`{"email":"rina@hse-demo.local","password":"NewPassword99!"}`))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 after password reset, got %d: %s", rec.Code, rec.Body.String())
	}
}

func TestPhotoUploadValidation(t *testing.T) {
	tmpDir, err := os.MkdirTemp("", "hse-upload-test-*")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(tmpDir)

	uploadH := NewUploadHandler(tmpDir)
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/uploads", uploadH.UploadPhoto)

	// 1. Tolak file teks palsu yang bukan gambar (400)
	var badBuf bytes.Buffer
	mw := multipart.NewWriter(&badBuf)
	fw, _ := mw.CreateFormFile("file", "fake.png")
	_, _ = fw.Write([]byte("ini bukan file gambar"))
	_ = mw.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/uploads", &badBuf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for non-image upload, got %d: %s", rec.Code, rec.Body.String())
	}

	// 2. Terima file PNG valid (header magic bytes PNG) -> 201 Created
	pngHeader := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0, 0, 13, 'I', 'H', 'D', 'R'}
	var okBuf bytes.Buffer
	mw2 := multipart.NewWriter(&okBuf)
	fw2, _ := mw2.CreateFormFile("file", "evidence.png")
	_, _ = fw2.Write(pngHeader)
	_ = mw2.Close()

	req = httptest.NewRequest(http.MethodPost, "/api/uploads", &okBuf)
	req.Header.Set("Content-Type", mw2.FormDataContentType())
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for valid PNG upload, got %d: %s", rec.Code, rec.Body.String())
	}
}
