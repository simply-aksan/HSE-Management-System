package handler

import (
	"net/http"

	"hse-backend/internal/repository"
)

// DashboardHandler menyajikan metrik KPI untuk Safety Performance Dashboard
type DashboardHandler struct {
	repo repository.DashboardRepository
}

func NewDashboardHandler(repo repository.DashboardRepository) *DashboardHandler {
	return &DashboardHandler{repo: repo}
}

func (h *DashboardHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/dashboard/summary", h.GetSummary)
}

func (h *DashboardHandler) GetSummary(w http.ResponseWriter, r *http.Request) {
	summary, err := h.repo.GetSummary(r.Context())
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal menghitung ringkasan dashboard")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": summary,
	})
}
