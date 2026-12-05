package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"

	"hse-backend/internal/config"
	"hse-backend/internal/db"
	"hse-backend/internal/handler"
	"hse-backend/internal/repository"
)

// HealthResponse merepresentasikan format JSON untuk endpoint /health
type HealthResponse struct {
	Status  string `json:"status"`
	Service string `json:"service"`
	Storage string `json:"storage"`
}

func main() {
	config.LoadEnv(".env")

	databaseURL := config.GetEnv("DATABASE_URL", "")
	port := config.GetEnv("PORT", "8080")

	var (
		userRepo       repository.UserRepository
		reportRepo     repository.ReportRepository
		inspectionRepo repository.InspectionRepository
		actionRepo     repository.CorrectiveActionRepository
		dashboardRepo  repository.DashboardRepository
		activityRepo   repository.ActivityRepository
		permitRepo     repository.PermitRepository
		storageMode    = "memory"
	)

	if databaseURL != "" {
		pool, err := db.Connect(context.Background(), databaseURL)
		if err != nil {
			log.Fatalf("Gagal terhubung ke PostgreSQL: %v", err)
		}
		defer pool.Close()

		storageMode = "postgres"
		userRepo = repository.NewPostgresUserRepository(pool)
		reportRepo = repository.NewPostgresReportRepository(pool)
		inspectionRepo = repository.NewPostgresInspectionRepository(pool)
		actionRepo = repository.NewPostgresCorrectiveActionRepository(pool)
		dashboardRepo = repository.NewPostgresDashboardRepository(pool)
		activityRepo = repository.NewPostgresActivityRepository(pool)
		permitRepo = repository.NewPostgresPermitRepository(pool)
		log.Println("Terhubung ke database PostgreSQL")
	} else {
		userRepo = repository.NewMemoryUserRepository()
		reportRepo = repository.NewMemoryReportRepository()
		inspectionRepo = repository.NewMemoryInspectionRepository()
		actionRepo = repository.NewMemoryCorrectiveActionRepository()
		dashboardRepo = repository.NewMemoryDashboardRepository(reportRepo, inspectionRepo, actionRepo)
		activityRepo = repository.NewMemoryActivityRepository(reportRepo, inspectionRepo, actionRepo)
		permitRepo = repository.NewMemoryPermitRepository()
		log.Println("DATABASE_URL kosong: berjalan dalam mode in-memory")
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(HealthResponse{
			Status:  "ok",
			Service: "hse-backend",
			Storage: storageMode,
		})
	})

	handler.NewUserHandler(userRepo).RegisterRoutes(mux)
	handler.NewReportHandler(reportRepo).RegisterRoutes(mux)
	handler.NewInspectionHandler(inspectionRepo).RegisterRoutes(mux)
	handler.NewCorrectiveActionHandler(actionRepo).RegisterRoutes(mux)
	handler.NewDashboardHandler(dashboardRepo).RegisterRoutes(mux)
	handler.NewActivityHandler(activityRepo).RegisterRoutes(mux)
	handler.NewPermitHandler(permitRepo).RegisterRoutes(mux)

	addr := ":" + port
	log.Printf("Server HSE Backend berjalan di http://localhost%s (mode=%s)\n", addr, storageMode)
	if err := http.ListenAndServe(addr, withCORS(mux)); err != nil {
		log.Fatal(err)
	}
}

// withCORS mengizinkan frontend (misal Next.js di localhost:3000) mengakses API Go
func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}
