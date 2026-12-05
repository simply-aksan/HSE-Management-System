package handler

import (
	"errors"
	"net/http"
	"strings"

	"hse-backend/internal/auth"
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
	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid atau terlalu besar")
		return
	}
	if claims, ok := auth.ClaimsFromContext(r.Context()); ok {
		if claims.Role == "supervisor" || strings.TrimSpace(input.RequestedBy) == "" {
			input.RequestedBy = claims.UserID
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
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid atau terlalu besar")
		return
	}
	if !domain.IsValidPermitStatus(body.Status) {
		writeError(w, http.StatusBadRequest, "status harus salah satu dari: pending_approval, approved, rejected, closed")
		return
	}

	// Catat penyetuju asli dari JWT claims agar tidak bisa dipalsukan oleh client
	approver := body.ApprovedBy
	if claims, ok := auth.ClaimsFromContext(r.Context()); ok {
		uid := claims.UserID
		approver = &uid
	}

	updated, err := h.repo.UpdateStatus(r.Context(), id, body.Status, approver)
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
