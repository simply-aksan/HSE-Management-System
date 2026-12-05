package repository

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"hse-backend/internal/domain"
)

// UserRepository menyediakan daftar user untuk dropdown pelapor, inspektur, dan PIC CAPA
type UserRepository interface {
	List(ctx context.Context) ([]domain.User, error)
}

type MemoryUserRepository struct {
	users []domain.User
}

func NewMemoryUserRepository() *MemoryUserRepository {
	now := time.Now().UTC()
	return &MemoryUserRepository{
		users: []domain.User{
			{ID: "11111111-1111-1111-1111-111111111101", Name: "Pak Hendra", Email: "hendra.admin@hse-demo.local", Role: "admin", Department: "Management", CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111102", Name: "Rudi Hartono", Email: "rudi.hse@hse-demo.local", Role: "hse_officer", Department: "HSE", CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111103", Name: "Andi Wijaya", Email: "andi.spv@hse-demo.local", Role: "supervisor", Department: "Warehouse", CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111104", Name: "Budi Santoso", Email: "budi.worker@hse-demo.local", Role: "worker", Department: "Operations", CreatedAt: now},
		},
	}
}

func (r *MemoryUserRepository) List(_ context.Context) ([]domain.User, error) {
	return r.users, nil
}

// PostgresUserRepository membaca daftar pengguna langsung dari tabel users di PostgreSQL
type PostgresUserRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresUserRepository(pool *pgxpool.Pool) *PostgresUserRepository {
	return &PostgresUserRepository{pool: pool}
}

func (r *PostgresUserRepository) List(ctx context.Context) ([]domain.User, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id::text, name, email, role, department, created_at
		FROM users
		ORDER BY name ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	users := make([]domain.User, 0)
	for rows.Next() {
		var u domain.User
		if err := rows.Scan(&u.ID, &u.Name, &u.Email, &u.Role, &u.Department, &u.CreatedAt); err != nil {
			return nil, err
		}
		users = append(users, u)
	}
	return users, rows.Err()
}
