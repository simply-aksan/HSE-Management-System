package handler

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"hse-backend/internal/auth"
	"hse-backend/internal/mailer"
	"hse-backend/internal/repository"
)

// AuthHandler menangani registrasi, verifikasi email, login JWT, lupa/reset password, dan ganti password
type AuthHandler struct {
	repo   repository.AuthRepository
	tokens *auth.TokenService
	mailer *mailer.Mailer
}

func NewAuthHandler(repo repository.AuthRepository, tokens *auth.TokenService, m *mailer.Mailer) *AuthHandler {
	return &AuthHandler{
		repo:   repo,
		tokens: tokens,
		mailer: m,
	}
}

func (h *AuthHandler) RegisterRoutesWithLimiter(mux *http.ServeMux, limiter *auth.RateLimiter) {
	wrap := func(fn http.HandlerFunc) http.HandlerFunc {
		if limiter == nil {
			return fn
		}
		return limiter.Wrap(fn)
	}
	mux.HandleFunc("POST /api/auth/register", wrap(h.Register))
	mux.HandleFunc("POST /api/auth/verify-email", wrap(h.VerifyEmail))
	mux.HandleFunc("POST /api/auth/resend-verification", wrap(h.ResendVerification))
	mux.HandleFunc("POST /api/auth/login", wrap(h.Login))
	mux.HandleFunc("POST /api/auth/forgot-password", wrap(h.ForgotPassword))
	mux.HandleFunc("POST /api/auth/reset-password", wrap(h.ResetPassword))
	mux.HandleFunc("GET /api/auth/me", auth.RequireAuth(h.tokens, h.Me))
	mux.HandleFunc("POST /api/auth/change-password", auth.RequireAuth(h.tokens, h.ChangePassword))
}

func (h *AuthHandler) RegisterRoutes(mux *http.ServeMux) {
	h.RegisterRoutesWithLimiter(mux, nil)
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name       string `json:"name"`
		Email      string `json:"email"`
		Password   string `json:"password"`
		Department string `json:"department"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid")
		return
	}
	if strings.TrimSpace(body.Name) == "" {
		writeError(w, http.StatusBadRequest, "nama lengkap wajib diisi")
		return
	}
	if len(body.Password) < 8 {
		writeError(w, http.StatusBadRequest, "password minimal 8 karakter")
		return
	}
	if err := h.mailer.ValidateEmailDomain(r.Context(), body.Email); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	hash, err := auth.HashPassword(body.Password)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal memproses password")
		return
	}

	dept := strings.TrimSpace(body.Department)
	if dept == "" {
		dept = "Operations"
	}

	// Registrasi mandiri selalu dimulai sebagai role 'worker' & menunggu verifikasi email
	user, err := h.repo.Register(r.Context(), body.Name, body.Email, hash, "worker", dept, false)
	if err != nil {
		if errors.Is(err, repository.ErrEmailExists) {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal mendaftarkan akun")
		return
	}

	rawToken, tokenHash, err := auth.GenerateSecureToken()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal membuat token verifikasi")
		return
	}
	if err := h.repo.CreateToken(r.Context(), user.ID, tokenHash, repository.TokenPurposeVerifyEmail, time.Now().UTC().Add(24*time.Hour)); err != nil {
		writeError(w, http.StatusInternalServerError, "gagal menyimpan token verifikasi")
		return
	}
	if err := h.mailer.SendVerificationEmail(user.Email, user.Name, rawToken); err != nil {
		writeError(w, http.StatusBadGateway, "akun dibuat tetapi pengiriman email verifikasi gagal: "+err.Error())
		return
	}

	delivery := "local_console"
	if h.mailer.IsSMTPConfigured() {
		delivery = "smtp"
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"data":          user,
		"delivery_mode": delivery,
		"message":       "Registrasi berhasil. Silakan cek email Anda untuk tautan verifikasi akun.",
	})
}

func (h *AuthHandler) VerifyEmail(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Token string `json:"token"`
	}
	if err := decodeJSON(w, r, &body); err != nil || strings.TrimSpace(body.Token) == "" {
		writeError(w, http.StatusBadRequest, "token verifikasi wajib diisi")
		return
	}

	userID, err := h.repo.ConsumeToken(r.Context(), auth.HashToken(body.Token), repository.TokenPurposeVerifyEmail)
	if err != nil {
		writeError(w, http.StatusBadRequest, "tautan verifikasi tidak valid atau sudah kedaluwarsa")
		return
	}
	if err := h.repo.MarkEmailVerified(r.Context(), userID); err != nil {
		writeError(w, http.StatusInternalServerError, "gagal memverifikasi email")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "Email berhasil diverifikasi. Anda sekarang dapat masuk ke SafetixHSE.",
	})
}

func (h *AuthHandler) ResendVerification(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email string `json:"email"`
	}
	if err := decodeJSON(w, r, &body); err != nil || strings.TrimSpace(body.Email) == "" {
		writeError(w, http.StatusBadRequest, "email wajib diisi")
		return
	}

	user, err := h.repo.FindByEmail(r.Context(), body.Email)
	if err == nil && !user.EmailVerified {
		rawToken, tokenHash, genErr := auth.GenerateSecureToken()
		if genErr == nil {
			_ = h.repo.CreateToken(r.Context(), user.ID, tokenHash, repository.TokenPurposeVerifyEmail, time.Now().UTC().Add(24*time.Hour))
			_ = h.mailer.SendVerificationEmail(user.Email, user.Name, rawToken)
		}
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "Jika email terdaftar dan belum terverifikasi, tautan verifikasi baru telah dikirim.",
	})
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid")
		return
	}

	user, err := h.repo.FindByEmail(r.Context(), body.Email)
	if err != nil || !auth.VerifyPassword(user.PasswordHash, body.Password) {
		writeError(w, http.StatusUnauthorized, "email atau password salah")
		return
	}
	if !user.EmailVerified {
		writeError(w, http.StatusForbidden, "email belum diverifikasi. Silakan cek kotak masuk email Anda terlebih dahulu")
		return
	}

	token, err := h.tokens.Generate(user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal membuat sesi login")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"token": token,
		"user":  user,
	})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.ClaimsFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "sesi tidak valid")
		return
	}
	user, err := h.repo.FindByID(r.Context(), claims.UserID)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "pengguna tidak ditemukan")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"user":            user,
		"smtp_configured": h.mailer.IsSMTPConfigured(),
	})
}

func (h *AuthHandler) ForgotPassword(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email string `json:"email"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid")
		return
	}
	if err := h.mailer.ValidateEmailDomain(r.Context(), body.Email); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	user, err := h.repo.FindByEmail(r.Context(), body.Email)
	if err == nil {
		rawToken, tokenHash, genErr := auth.GenerateSecureToken()
		if genErr != nil {
			writeError(w, http.StatusInternalServerError, "gagal membuat token reset password")
			return
		}
		if err := h.repo.CreateToken(r.Context(), user.ID, tokenHash, repository.TokenPurposeResetPassword, time.Now().UTC().Add(15*time.Minute)); err != nil {
			writeError(w, http.StatusInternalServerError, "gagal menyimpan token reset")
			return
		}
		if err := h.mailer.SendPasswordResetEmail(user.Email, user.Name, rawToken); err != nil {
			writeError(w, http.StatusBadGateway, "gagal mengirim email reset password: "+err.Error())
			return
		}
	}

	delivery := "local_console"
	if h.mailer.IsSMTPConfigured() {
		delivery = "smtp"
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"delivery_mode": delivery,
		"message":       "Jika email terdaftar di sistem, tautan reset password (berlaku 15 menit) telah dikirim.",
	})
}

func (h *AuthHandler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Token       string `json:"token"`
		NewPassword string `json:"new_password"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid")
		return
	}
	if strings.TrimSpace(body.Token) == "" {
		writeError(w, http.StatusBadRequest, "token reset wajib diisi")
		return
	}
	if len(body.NewPassword) < 8 {
		writeError(w, http.StatusBadRequest, "password baru minimal 8 karakter")
		return
	}

	userID, err := h.repo.ConsumeToken(r.Context(), auth.HashToken(body.Token), repository.TokenPurposeResetPassword)
	if err != nil {
		writeError(w, http.StatusBadRequest, "tautan reset password tidak valid atau sudah kedaluwarsa")
		return
	}

	hash, err := auth.HashPassword(body.NewPassword)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal mengenkripsi password baru")
		return
	}
	if err := h.repo.UpdatePassword(r.Context(), userID, hash); err != nil {
		writeError(w, http.StatusInternalServerError, "gagal memperbarui password")
		return
	}
	// Reset password lewat email sekaligus menandai email terverifikasi
	_ = h.repo.MarkEmailVerified(r.Context(), userID)

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "Password berhasil diubah. Silakan masuk menggunakan password baru Anda.",
	})
}

func (h *AuthHandler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	claims, ok := auth.ClaimsFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "sesi tidak valid")
		return
	}

	var body struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid")
		return
	}
	if len(body.NewPassword) < 8 {
		writeError(w, http.StatusBadRequest, "password baru minimal 8 karakter")
		return
	}

	user, err := h.repo.FindByID(r.Context(), claims.UserID)
	if err != nil || !auth.VerifyPassword(user.PasswordHash, body.CurrentPassword) {
		writeError(w, http.StatusUnauthorized, "password saat ini tidak sesuai")
		return
	}

	hash, err := auth.HashPassword(body.NewPassword)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal memproses password baru")
		return
	}
	if err := h.repo.UpdatePassword(r.Context(), user.ID, hash); err != nil {
		writeError(w, http.StatusInternalServerError, "gagal memperbarui password")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "Password akun berhasil diperbarui.",
	})
}
