package handler

import (
	"encoding/json"
	"errors"
	"net/http"

	"hse-backend/internal/domain"
	"hse-backend/internal/repository"
)

// PermitHandler menangani HTTP request untuk modul Permit to Work (PTW)
type PermitHandler struct {
	repo repository.PermitRepository
}

func NewPermitHandler(repo repository.PermitRepository) *PermitHandler {
	return &PermitHandler{repo: repo}
}

func (h *PermitHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/permits", h.List)
	mux.HandleFunc("POST /api/permits", h.Create)
	mux.HandleFunc("PATCH /api/permits/{id}/status", h.UpdateStatus)
}

func (h *PermitHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	list, err := h.repo.List(
		r.Context(),
		domain.PermitStatus(q.Get("status")),
		domain.PermitCategory(q.Get("category")),
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal mengambil daftar izin kerja")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data":  list,
		"count": len(list),
	})
}

func (h *PermitHandler) Create(w http.ResponseWriter, r *http.Request) {
	var input domain.CreatePermitInput
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid")
		return
	}
	if err := input.Validate(); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	created, err := h.repo.Create(r.Context(), input)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal menyimpan izin kerja")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"data": created,
	})
}

func (h *PermitHandler) UpdateStatus(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Status     domain.PermitStatus `json:"status"`
		ApprovedBy *string             `json:"approved_by,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid")
		return
	}
	if !domain.IsValidPermitStatus(body.Status) {
		writeError(w, http.StatusBadRequest, "status harus salah satu dari: pending_approval, approved, rejected, closed")
		return
	}

	updated, err := h.repo.UpdateStatus(r.Context(), id, body.Status, body.ApprovedBy)
	if err != nil {
		if errors.Is(err, repository.ErrPermitNotFound) {
			writeError(w, http.StatusNotFound, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal memperbarui status izin kerja")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": updated,
	})
}
