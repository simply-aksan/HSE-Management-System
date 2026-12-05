package handler

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"hse-backend/internal/repository"
)

func TestUserAndActivityEndpoints(t *testing.T) {
	mux := http.NewServeMux()
	userRepo := repository.NewMemoryUserRepository()
	reportRepo := repository.NewMemoryReportRepository()
	inspectionRepo := repository.NewMemoryInspectionRepository()
	actionRepo := repository.NewMemoryCorrectiveActionRepository()
	activityRepo := repository.NewMemoryActivityRepository(reportRepo, inspectionRepo, actionRepo)

	NewUserHandler(userRepo).RegisterRoutes(mux)
	NewActivityHandler(activityRepo).RegisterRoutes(mux)

	// 1. POST /api/users dengan payload valid -> 201 Created
	validUser := `{
		"name": "Dewi Lestari",
		"email": "dewi.hse@hse-demo.local",
		"role": "hse_officer",
		"department": "HSE"
	}`
	req := httptest.NewRequest(http.MethodPost, "/api/users", bytes.NewBufferString(validUser))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for create user, got %d: %s", rec.Code, rec.Body.String())
	}

	var createResp struct {
		Data struct {
			ID   string `json:"id"`
			Role string `json:"role"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &createResp); err != nil {
		t.Fatalf("failed to decode create user response: %v", err)
	}

	// 2. POST /api/users dengan email duplikat -> 409 Conflict
	req = httptest.NewRequest(http.MethodPost, "/api/users", bytes.NewBufferString(validUser))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate email, got %d: %s", rec.Code, rec.Body.String())
	}

	// 3. POST /api/users dengan role tidak valid -> 400 Bad Request
	invalidRole := `{"name":"Test","email":"test2@hse-demo.local","role":"ceo","department":"Ops"}`
	req = httptest.NewRequest(http.MethodPost, "/api/users", bytes.NewBufferString(invalidRole))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid role, got %d", rec.Code)
	}

	// 4. PATCH /api/users/{id} memperbarui role & department -> 200 OK
	patchBody := `{"role":"supervisor","department":"Workshop"}`
	req = httptest.NewRequest(http.MethodPatch, "/api/users/"+createResp.Data.ID, bytes.NewBufferString(patchBody))
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for update user, got %d: %s", rec.Code, rec.Body.String())
	}

	// 5. GET /api/activity -> 200 OK dengan data aktivitas
	req = httptest.NewRequest(http.MethodGet, "/api/activity", nil)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for activity feed, got %d: %s", rec.Code, rec.Body.String())
	}
	var actResp struct {
		Count int `json:"count"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &actResp); err != nil {
		t.Fatalf("failed to decode activity response: %v", err)
	}
	if actResp.Count == 0 {
		t.Fatalf("expected non-empty activity feed")
	}
}
