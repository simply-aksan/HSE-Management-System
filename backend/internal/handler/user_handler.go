package handler

import (
	"net/http"

	"hse-backend/internal/repository"
)

// UserHandler menyediakan endpoint daftar pengguna
type UserHandler struct {
	repo repository.UserRepository
}

func NewUserHandler(repo repository.UserRepository) *UserHandler {
	return &UserHandler{repo: repo}
}

func (h *UserHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/users", h.List)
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
