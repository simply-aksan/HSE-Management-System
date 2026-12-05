package handler

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"hse-backend/internal/repository"
)

func TestInspectionActionAndDashboardEndpoints(t *testing.T) {
	mux := http.NewServeMux()
	reportRepo := repository.NewMemoryReportRepository()
	inspectionRepo := repository.NewMemoryInspectionRepository()
	actionRepo := repository.NewMemoryCorrectiveActionRepository()
	dashboardRepo := repository.NewMemoryDashboardRepository(reportRepo, inspectionRepo, actionRepo)

	NewReportHandler(reportRepo).RegisterRoutes(mux)
	NewInspectionHandler(inspectionRepo).RegisterRoutes(mux)
	NewCorrectiveActionHandler(actionRepo).RegisterRoutes(mux)
	NewDashboardHandler(dashboardRepo).RegisterRoutes(mux)

	// 1. Buat Safety Inspection baru dengan 1 temuan tidak patuh
	insPayload := `{
		"title": "Inspeksi APD Area Las",
		"location": "Workshop 1",
		"category": "ppe",
		"inspector_id": "Rudi Hartono",
		"items": [
			{"item_name": "Kacamata las terpakai", "is_compliant": true, "notes": ""},
			{"item_name": "Sarung tangan tahan panas layak", "is_compliant": false, "notes": "1 pasang sobek"}
		]
	}`
	req := httptest.NewRequest(http.MethodPost, "/api/inspections", bytes.NewBufferString(insPayload))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for create inspection, got %d: %s", rec.Code, rec.Body.String())
	}

	var insResp struct {
		Data struct {
			ID            string `json:"id"`
			OverallResult string `json:"overall_result"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &insResp); err != nil {
		t.Fatalf("failed to decode inspection response: %v", err)
	}
	if insResp.Data.OverallResult != "pass_with_findings" {
		t.Fatalf("expected pass_with_findings, got %s", insResp.Data.OverallResult)
	}

	// 2. Buat Corrective Action baru dari inspeksi tersebut
	actPayload := `{
		"title": "Ganti sarung tangan las Workshop 1",
		"description": "Ambil stok baru dari gudang PPE.",
		"source_type": "inspection",
		"inspection_id": "` + insResp.Data.ID + `",
		"assigned_to": "Supervisor Workshop 1",
		"priority": "high",
		"due_date": "2026-12-10"
	}`
	req = httptest.NewRequest(http.MethodPost, "/api/actions", bytes.NewBufferString(actPayload))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for create action, got %d: %s", rec.Code, rec.Body.String())
	}

	// 3. Cek Dashboard Summary
	req = httptest.NewRequest(http.MethodGet, "/api/dashboard/summary", nil)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for dashboard summary, got %d: %s", rec.Code, rec.Body.String())
	}

	var dashResp struct {
		Data struct {
			Reports     struct{ Total int `json:"total"` } `json:"reports"`
			Inspections struct{ Total int `json:"total"` } `json:"inspections"`
			Actions     struct{ Total int `json:"total"` } `json:"actions"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &dashResp); err != nil {
		t.Fatalf("failed to decode dashboard response: %v", err)
	}
	if dashResp.Data.Reports.Total != 2 || dashResp.Data.Inspections.Total != 2 || dashResp.Data.Actions.Total != 3 {
		t.Fatalf("unexpected dashboard counts: %+v", dashResp.Data)
	}
}
