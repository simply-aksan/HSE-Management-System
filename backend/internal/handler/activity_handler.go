package handler

import (
	"net/http"

	"hse-backend/internal/repository"
)

// ActivityHandler menyajikan ringkasan aktivitas terbaru lintas modul HSE
type ActivityHandler struct {
	repo repository.ActivityRepository
}

func NewActivityHandler(repo repository.ActivityRepository) *ActivityHandler {
	return &ActivityHandler{repo: repo}
}

func (h *ActivityHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/activity", h.ListRecent)
}

func (h *ActivityHandler) ListRecent(w http.ResponseWriter, r *http.Request) {
	items, err := h.repo.ListRecent(r.Context(), 25)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal mengambil log aktivitas")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data":  items,
		"count": len(items),
	})
}
