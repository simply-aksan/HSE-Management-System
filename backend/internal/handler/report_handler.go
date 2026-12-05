package handler

import (
	"errors"
	"net/http"
	"strings"

	"hse-backend/internal/auth"
	"hse-backend/internal/domain"
	"hse-backend/internal/repository"
)

// ReportHandler menangani HTTP request untuk modul Incident, Near-Miss, dan Hazard
type ReportHandler struct {
	repo repository.ReportRepository
}

func NewReportHandler(repo repository.ReportRepository) *ReportHandler {
	return &ReportHandler{repo: repo}
}

// RegisterRoutes mendaftarkan route ke ServeMux Go (standar Go 1.22+)
func (h *ReportHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/reports", h.List)
	mux.HandleFunc("POST /api/reports", h.Create)
	mux.HandleFunc("GET /api/reports/{id}", h.GetByID)
	mux.HandleFunc("PATCH /api/reports/{id}/status", h.UpdateStatus)
}

func (h *ReportHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	filter := repository.ReportFilter{
		Type:   domain.ReportType(q.Get("type")),
		Status: domain.ReportStatus(q.Get("status")),
	}

	reports, err := h.repo.List(r.Context(), filter)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal mengambil daftar laporan")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data":  reports,
		"count": len(reports),
	})
}

func (h *ReportHandler) Create(w http.ResponseWriter, r *http.Request) {
	var input domain.CreateReportInput
	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid atau terlalu besar")
		return
	}

	if claims, ok := auth.ClaimsFromContext(r.Context()); ok {
		if claims.Role == "worker" || strings.TrimSpace(input.ReportedBy) == "" {
			input.ReportedBy = claims.UserID
		}
	}

	if err := input.Validate(); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	created, err := h.repo.Create(r.Context(), input)
	if err != nil {
		if errors.Is(err, repository.ErrInvalidReference) {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal menyimpan laporan")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"data": created,
	})
}

func (h *ReportHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	report, err := h.repo.GetByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			writeError(w, http.StatusNotFound, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal mengambil detail laporan")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": report,
	})
}

func (h *ReportHandler) UpdateStatus(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	var body struct {
		Status domain.ReportStatus `json:"status"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid atau terlalu besar")
		return
	}
	if !domain.IsValidStatus(body.Status) {
		writeError(w, http.StatusBadRequest, "status harus salah satu dari: open, investigating, action_required, closed")
		return
	}

	updated, err := h.repo.UpdateStatus(r.Context(), id, body.Status)
	if err != nil {
		if errors.Is(err, repository.ErrReportNotFound) {
			writeError(w, http.StatusNotFound, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal memperbarui status laporan")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": updated,
	})
}
