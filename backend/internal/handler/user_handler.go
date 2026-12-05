package handler

import (
	"errors"
	"net/http"

	"hse-backend/internal/auth"
	"hse-backend/internal/domain"
	"hse-backend/internal/repository"
)

// UserHandler menyediakan endpoint manajemen anggota tim K3
type UserHandler struct {
	repo repository.UserRepository
}

func NewUserHandler(repo repository.UserRepository) *UserHandler {
	return &UserHandler{repo: repo}
}

func (h *UserHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/users", h.List)
	mux.HandleFunc("POST /api/users", h.Create)
	mux.HandleFunc("PATCH /api/users/{id}", h.UpdateRole)
}

func (h *UserHandler) List(w http.ResponseWriter, r *http.Request) {
	users, err := h.repo.List(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal mengambil daftar pengguna")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data":  users,
		"count": len(users),
	})
}

func (h *UserHandler) Create(w http.ResponseWriter, r *http.Request) {
	var input domain.CreateUserInput
	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid atau terlalu besar")
		return
	}
	if err := input.Validate(); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	created, err := h.repo.Create(r.Context(), input)
	if err != nil {
		if errors.Is(err, repository.ErrEmailExists) {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal menambahkan anggota")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"data": created,
	})
}

func (h *UserHandler) UpdateRole(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var input domain.UpdateUserInput
	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid atau terlalu besar")
		return
	}
	if !domain.IsValidUserRole(input.Role) {
		writeError(w, http.StatusBadRequest, "role harus salah satu dari: admin, hse_officer, supervisor, worker")
		return
	}
	if claims, ok := auth.ClaimsFromContext(r.Context()); ok && claims.UserID == id && input.Role != "admin" {
		writeError(w, http.StatusBadRequest, "admin tidak dapat menurunkan peran akunnya sendiri")
		return
	}

	updated, err := h.repo.UpdateRole(r.Context(), id, input.Role, input.Department)
	if err != nil {
		if errors.Is(err, repository.ErrUserNotFound) {
			writeError(w, http.StatusNotFound, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal memperbarui anggota")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": updated,
	})
}
