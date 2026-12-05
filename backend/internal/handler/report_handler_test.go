package handler

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"hse-backend/internal/repository"
)

func setupTestServer() *http.ServeMux {
	mux := http.NewServeMux()
	repo := repository.NewMemoryReportRepository()
	h := NewReportHandler(repo)
	h.RegisterRoutes(mux)
	return mux
}

func TestReportEndpoints(t *testing.T) {
	mux := setupTestServer()

	// 1. Test GET /api/reports (mengembalikan 2 data contoh awal)
	req := httptest.NewRequest(http.MethodGet, "/api/reports", nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", rec.Code)
	}

	// 2. Test POST /api/reports dengan input valid
	payload := `{
		"type": "incident",
		"title": "Pekerja terpeleset di area loading dock",
		"description": "Kaki kiri terkilir ringan karena genangan air hujan.",
		"location": "Loading Dock Gate 2",
		"severity": "medium",
		"reported_by": "Siti Rahma"
	}`
	req = httptest.NewRequest(http.MethodPost, "/api/reports", bytes.NewBufferString(payload))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected status 201, got %d: %s", rec.Code, rec.Body.String())
	}

	var createResp struct {
		Data struct {
			ID         string `json:"id"`
			ReportCode string `json:"report_code"`
			Status     string `json:"status"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &createResp); err != nil {
		t.Fatalf("gagal decode response: %v", err)
	}
	if createResp.Data.ID == "" || createResp.Data.Status != "open" {
		t.Fatalf("data hasil create tidak sesuai: %+v", createResp.Data)
	}

	// 3. Test PATCH /api/reports/{id}/status
	patchBody := `{"status": "investigating"}`
	req = httptest.NewRequest(http.MethodPatch, "/api/reports/"+createResp.Data.ID+"/status", bytes.NewBufferString(patchBody))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200 saat update status, got %d: %s", rec.Code, rec.Body.String())
	}

	// 4. Test POST /api/reports dengan type invalid (harus ditolak 400)
	invalidPayload := `{"type": "unknown", "title": "Test"}`
	req = httptest.NewRequest(http.MethodPost, "/api/reports", bytes.NewBufferString(invalidPayload))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected status 400 untuk input invalid, got %d", rec.Code)
	}
}
