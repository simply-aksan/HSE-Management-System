package handler

import (
	"errors"
	"net/http"
	"strings"

	"hse-backend/internal/auth"
	"hse-backend/internal/domain"
	"hse-backend/internal/repository"
)

// InspectionHandler menangani HTTP request untuk modul Safety Inspection
type InspectionHandler struct {
	repo repository.InspectionRepository
}

func NewInspectionHandler(repo repository.InspectionRepository) *InspectionHandler {
	return &InspectionHandler{repo: repo}
}

func (h *InspectionHandler) RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/inspections", h.List)
	mux.HandleFunc("POST /api/inspections", h.Create)
	mux.HandleFunc("GET /api/inspections/{id}", h.GetByID)
}

func (h *InspectionHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	items, err := h.repo.List(
		r.Context(),
		domain.InspectionCategory(q.Get("category")),
		domain.InspectionStatus(q.Get("status")),
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "gagal mengambil daftar inspeksi")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data":  items,
		"count": len(items),
	})
}

func (h *InspectionHandler) Create(w http.ResponseWriter, r *http.Request) {
	var input domain.CreateInspectionInput
	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, http.StatusBadRequest, "format JSON tidak valid atau terlalu besar")
		return
	}
	if claims, ok := auth.ClaimsFromContext(r.Context()); ok && strings.TrimSpace(input.InspectorID) == "" {
		input.InspectorID = claims.UserID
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
		writeError(w, http.StatusInternalServerError, "gagal menyimpan inspeksi")
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"data": created,
	})
}

func (h *InspectionHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	ins, err := h.repo.GetByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, repository.ErrInspectionNotFound) {
			writeError(w, http.StatusNotFound, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "gagal mengambil detail inspeksi")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"data": ins,
	})
}
