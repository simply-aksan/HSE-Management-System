package handler

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"hse-backend/internal/repository"
)

func TestPermitEndpoints(t *testing.T) {
	mux := http.NewServeMux()
	permitRepo := repository.NewMemoryPermitRepository()
	NewPermitHandler(permitRepo).RegisterRoutes(mux)

	// 1. GET /api/permits -> 200 OK
	req := httptest.NewRequest(http.MethodGet, "/api/permits", nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for list permits, got %d", rec.Code)
	}

	// 2. POST /api/permits dengan valid_until sebelum valid_from -> 400 Bad Request
	now := time.Now().UTC()
	badDates := `{
		"title": "Kerja Ketinggian Atap",
		"category": "working_at_height",
		"location": "Gudang B",
		"risk_level": "high",
		"valid_from": "` + now.Add(5*time.Hour).Format(time.RFC3339) + `",
		"valid_until": "` + now.Add(1*time.Hour).Format(time.RFC3339) + `",
		"requested_by": "11111111-1111-1111-1111-111111111103",
		"safety_precautions": "Full body harness"
	}`
	req = httptest.NewRequest(http.MethodPost, "/api/permits", bytes.NewBufferString(badDates))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid validity window, got %d", rec.Code)
	}

	// 3. POST /api/permits valid -> 201 Created dengan status pending_approval
	validPermit := `{
		"title": "Kerja Ketinggian Atap Gudang",
		"category": "working_at_height",
		"location": "Gudang B",
		"risk_level": "high",
		"valid_from": "` + now.Add(1*time.Hour).Format(time.RFC3339) + `",
		"valid_until": "` + now.Add(8*time.Hour).Format(time.RFC3339) + `",
		"requested_by": "11111111-1111-1111-1111-111111111103",
		"safety_precautions": "Full body harness dual lanyard"
	}`
	req = httptest.NewRequest(http.MethodPost, "/api/permits", bytes.NewBufferString(validPermit))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for create permit, got %d: %s", rec.Code, rec.Body.String())
	}

	var created struct {
		Data struct {
			ID     string `json:"id"`
			Status string `json:"status"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil {
		t.Fatalf("failed to decode create permit response: %v", err)
	}
	if created.Data.Status != "pending_approval" {
		t.Fatalf("expected pending_approval, got %s", created.Data.Status)
	}

	// 4. PATCH /api/permits/{id}/status ke approved -> 200 OK
	approvePayload := `{"status":"approved","approved_by":"11111111-1111-1111-1111-111111111102"}`
	req = httptest.NewRequest(http.MethodPatch, "/api/permits/"+created.Data.ID+"/status", bytes.NewBufferString(approvePayload))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for approve permit, got %d: %s", rec.Code, rec.Body.String())
	}

	// 5. PATCH /api/permits/missing/status -> 404 Not Found
	req = httptest.NewRequest(http.MethodPatch, "/api/permits/missing/status", bytes.NewBufferString(approvePayload))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for missing permit, got %d", rec.Code)
	}
}
