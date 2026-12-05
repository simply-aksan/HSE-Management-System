package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"hse-backend/internal/auth"
	"hse-backend/internal/config"
	"hse-backend/internal/db"
	"hse-backend/internal/handler"
	"hse-backend/internal/mailer"
	"hse-backend/internal/repository"
)

// HealthResponse merepresentasikan format JSON untuk endpoint /health
type HealthResponse struct {
	Status         string `json:"status"`
	Service        string `json:"service"`
	Storage        string `json:"storage"`
	SMTPConfigured bool   `json:"smtp_configured"`
}

func main() {
	config.LoadEnv(".env")

	databaseURL := config.GetEnv("DATABASE_URL", "")
	port := config.GetEnv("PORT", "8080")
	jwtSecret := config.GetEnv("JWT_SECRET", "safetix-hse-dev-secret-change-in-prod")
	appBaseURL := config.GetEnv("APP_BASE_URL", "http://localhost:3000")
	corsOriginsRaw := config.GetEnv("CORS_ALLOWED_ORIGINS", appBaseURL+",http://127.0.0.1:3000")

	tokenSvc := auth.NewTokenService(jwtSecret, 24*time.Hour)
	authLimiter := auth.NewRateLimiter(25, time.Minute)
	mailSvc := mailer.New(mailer.Config{
		Host:       config.GetEnv("SMTP_HOST", ""),
		Port:       config.GetEnv("SMTP_PORT", "587"),
		User:       config.GetEnv("SMTP_USER", ""),
		Pass:       config.GetEnv("SMTP_PASS", ""),
		From:       config.GetEnv("SMTP_FROM", ""),
		AppBaseURL: appBaseURL,
	})

	// Hash default password untuk inisialisasi akun seed (tidak menimpa password bcrypt yang sudah ada)
	adminPassHash, err := auth.HashPassword(config.GetEnv("ADMIN_DEFAULT_PASSWORD", "AdminHSE123!"))
	if err != nil {
		log.Fatalf("Gagal menyiapkan hash admin: %v", err)
	}
	demoPassHash, err := auth.HashPassword("DemoHSE123!")
	if err != nil {
		log.Fatalf("Gagal menyiapkan hash demo: %v", err)
	}

	var (
		authRepo       repository.AuthRepository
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
		authRepo = repository.NewPostgresAuthRepository(pool)
		userRepo = repository.NewPostgresUserRepository(pool)
		reportRepo = repository.NewPostgresReportRepository(pool)
		inspectionRepo = repository.NewPostgresInspectionRepository(pool)
		actionRepo = repository.NewPostgresCorrectiveActionRepository(pool)
		dashboardRepo = repository.NewPostgresDashboardRepository(pool)
		activityRepo = repository.NewPostgresActivityRepository(pool)
		permitRepo = repository.NewPostgresPermitRepository(pool)

		if err := authRepo.EnsureSeedPasswords(context.Background(), adminPassHash, demoPassHash); err != nil {
			log.Printf("Peringatan saat inisialisasi password seed: %v", err)
		}
		log.Println("Terhubung ke database PostgreSQL")
	} else {
		authRepo = repository.NewMemoryAuthRepository(adminPassHash, demoPassHash)
		userRepo = repository.NewMemoryUserRepository()
		reportRepo = repository.NewMemoryReportRepository()
		inspectionRepo = repository.NewMemoryInspectionRepository()
		actionRepo = repository.NewMemoryCorrectiveActionRepository()
		dashboardRepo = repository.NewMemoryDashboardRepository(reportRepo, inspectionRepo, actionRepo)
		activityRepo = repository.NewMemoryActivityRepository(reportRepo, inspectionRepo, actionRepo)
		permitRepo = repository.NewMemoryPermitRepository()
		log.Println("DATABASE_URL kosong: berjalan dalam mode in-memory")
	}

	authH := handler.NewAuthHandler(authRepo, tokenSvc, mailSvc)
	userH := handler.NewUserHandler(userRepo)
	reportH := handler.NewReportHandler(reportRepo)
	inspectionH := handler.NewInspectionHandler(inspectionRepo)
	actionH := handler.NewCorrectiveActionHandler(actionRepo)
	dashboardH := handler.NewDashboardHandler(dashboardRepo)
	activityH := handler.NewActivityHandler(activityRepo)
	permitH := handler.NewPermitHandler(permitRepo)
	uploadH := handler.NewUploadHandler("uploads")

	mux := http.NewServeMux()

	// Endpoint Publik
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(HealthResponse{
			Status:         "ok",
			Service:        "hse-backend",
			Storage:        storageMode,
			SMTPConfigured: mailSvc.IsSMTPConfigured(),
		})
	})
	authH.RegisterRoutesWithLimiter(mux, authLimiter)
	mux.HandleFunc("GET /uploads/{filename}", uploadH.ServePhoto)

	// Endpoint Terproteksi Autentikasi & Otoritas (RBAC)
	allAuthenticated := func(h http.HandlerFunc) http.HandlerFunc {
		return auth.RequireAuth(tokenSvc, h)
	}
	adminOnly := func(h http.HandlerFunc) http.HandlerFunc {
		return auth.RequireRoles(tokenSvc, []string{"admin"}, h)
	}
	officersOnly := func(h http.HandlerFunc) http.HandlerFunc {
		return auth.RequireRoles(tokenSvc, []string{"admin", "hse_officer"}, h)
	}
	supervisorsUp := func(h http.HandlerFunc) http.HandlerFunc {
		return auth.RequireRoles(tokenSvc, []string{"admin", "hse_officer", "supervisor"}, h)
	}

	mux.HandleFunc("POST /api/uploads", allAuthenticated(uploadH.UploadPhoto))

	mux.HandleFunc("GET /api/dashboard/summary", allAuthenticated(dashboardH.GetSummary))
	mux.HandleFunc("GET /api/activity", allAuthenticated(activityH.ListRecent))

	mux.HandleFunc("GET /api/users", allAuthenticated(userH.List))
	mux.HandleFunc("POST /api/users", adminOnly(userH.Create))
	mux.HandleFunc("PATCH /api/users/{id}", adminOnly(userH.UpdateRole))

	mux.HandleFunc("GET /api/reports", allAuthenticated(reportH.List))
	mux.HandleFunc("POST /api/reports", allAuthenticated(reportH.Create))
	mux.HandleFunc("GET /api/reports/{id}", allAuthenticated(reportH.GetByID))
	mux.HandleFunc("PATCH /api/reports/{id}/status", supervisorsUp(reportH.UpdateStatus))

	mux.HandleFunc("GET /api/inspections", allAuthenticated(inspectionH.List))
	mux.HandleFunc("POST /api/inspections", supervisorsUp(inspectionH.Create))
	mux.HandleFunc("GET /api/inspections/{id}", allAuthenticated(inspectionH.GetByID))

	mux.HandleFunc("GET /api/actions", allAuthenticated(actionH.List))
	mux.HandleFunc("POST /api/actions", supervisorsUp(actionH.Create))
	mux.HandleFunc("PATCH /api/actions/{id}/status", supervisorsUp(actionH.UpdateStatus))

	mux.HandleFunc("GET /api/permits", allAuthenticated(permitH.List))
	mux.HandleFunc("POST /api/permits", supervisorsUp(permitH.Create))
	mux.HandleFunc("PATCH /api/permits/{id}/status", officersOnly(permitH.UpdateStatus))

	allowedOrigins := parseOrigins(corsOriginsRaw)
	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           withSecurityAndCORS(allowedOrigins, mux),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		log.Printf("Server HSE Backend berjalan di http://localhost:%s (mode=%s, smtp=%v)\n", port, storageMode, mailSvc.IsSMTPConfigured())
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("Server error: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("Mematikan server HSE Backend secara bersih...")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("Shutdown server timeout: %v", err)
	}
}

func parseOrigins(raw string) map[string]struct{} {
	res := make(map[string]struct{})
	for _, part := range strings.Split(raw, ",") {
		o := strings.TrimRight(strings.TrimSpace(part), "/")
		if o != "" {
			res[o] = struct{}{}
		}
	}
	return res
}

// withSecurityAndCORS menerapkan header keamanan standar dan pembatasan origin CORS
func withSecurityAndCORS(allowedOrigins map[string]struct{}, next http.Handler) http.Handler {
	_, allowAny := allowedOrigins["*"]
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")

		origin := strings.TrimRight(r.Header.Get("Origin"), "/")
		if origin != "" {
			if allowAny {
				w.Header().Set("Access-Control-Allow-Origin", "*")
			} else if _, ok := allowedOrigins[origin]; ok {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Vary", "Origin")
			}
		}

		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}
