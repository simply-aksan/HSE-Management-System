package handler

import (
	"errors"
	"net/http"

	"hse-backend/internal/auth"
	"hse-backend/internal/domain"
	"hse-backend/internal/repository"
)

// CorrectiveActionHandler menangani HTTP request untuk modul Corrective Action Tracking (CAPA)
type CorrectiveActionHandler struct {
	repo repository.CorrectiveActionRepository
}

func NewCorrectiveActionHandler(repo repository.CorrectiveActionRepository) *CorrectiveActionHandler {
	return &CorrectiveActionHandler{repo: repo}
}

func (h *CorrectiveActionHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/actions", h.List)
	mux.HandleFunc("POST /api/actions", h.Create)
	mux.HandleFunc("PATCH /api/actions/{id}/status", h.UpdateStatus)
}

func (h *CorrectiveActionHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	items, err := h.repo.List(
		r.Context(),
		domain.ActionStatus(q.Get("status")),
		domain.ActionPriority(q.Get("priority")),
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal mengambil daftar corrective action")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data":  items,
		"count": len(items),
	})
}

func (h *CorrectiveActionHandler) Create(w http.ResponseWriter, r *http.Request) {
	var input domain.CreateCorrectiveActionInput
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
		if errors.Is(err, repository.ErrInvalidReference) {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal menyimpan corrective action")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"data": created,
	})
}

func (h *CorrectiveActionHandler) UpdateStatus(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	var body struct {
		Status            domain.ActionStatus `json:"status"`
		VerificationNotes string              `json:"verification_notes"`
		EvidencePhotoURL  string              `json:"evidence_photo_url"`
	}
	if err := decodeJSON(w, r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid atau terlalu besar")
		return
	}
	if !domain.IsValidActionStatus(body.Status) {
		writeError(w, http.StatusBadRequest, "status harus salah satu dari: open, in_progress, pending_verification, closed")
		return
	}
	if err := domain.ValidatePhotoURL(body.EvidencePhotoURL); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	// Hanya Admin atau HSE Officer yang boleh menutup (verifikasi final) CAPA
	if claims, ok := auth.ClaimsFromContext(r.Context()); ok && body.Status == domain.ActionClosed {
		if claims.Role != "admin" && claims.Role != "hse_officer" {
			writeError(w, http.StatusForbidden, "hanya Admin atau HSE Officer yang dapat memverifikasi dan menutup CAPA")
			return
		}
	}

	updated, err := h.repo.UpdateStatus(r.Context(), id, body.Status, body.VerificationNotes, body.EvidencePhotoURL)
	if err != nil {
		if errors.Is(err, repository.ErrActionNotFound) {
			writeError(w, http.StatusNotFound, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal memperbarui status corrective action")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": updated,
	})
}
