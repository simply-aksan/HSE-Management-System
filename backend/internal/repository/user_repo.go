package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"hse-backend/internal/auth"
	"hse-backend/internal/domain"
)

var (
	ErrUserNotFound = errors.New("pengguna tidak ditemukan")
	ErrEmailExists  = errors.New("email sudah terdaftar")
)

// UserRepository menyediakan daftar serta manajemen anggota tim K3
type UserRepository interface {
	List(ctx context.Context) ([]domain.User, error)
	Create(ctx context.Context, input domain.CreateUserInput) (domain.User, error)
	UpdateRole(ctx context.Context, id, role, department string) (domain.User, error)
}

type MemoryUserRepository struct {
	mu     sync.RWMutex
	users  []domain.User
	nextID int
}

func NewMemoryUserRepository() *MemoryUserRepository {
	now := time.Now().UTC()
	return &MemoryUserRepository{
		nextID: 5,
		users: []domain.User{
			{ID: "11111111-1111-1111-1111-111111111101", Name: "Pak Hendra", Email: "hendra.admin@hse-demo.local", Role: "admin", Department: "Management", CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111102", Name: "Rudi Hartono", Email: "rudi.hse@hse-demo.local", Role: "hse_officer", Department: "HSE", CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111103", Name: "Andi Wijaya", Email: "andi.spv@hse-demo.local", Role: "supervisor", Department: "Warehouse", CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111104", Name: "Budi Santoso", Email: "budi.worker@hse-demo.local", Role: "worker", Department: "Operations", CreatedAt: now},
		},
	}
}

func (r *MemoryUserRepository) List(_ context.Context) ([]domain.User, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	out := make([]domain.User, len(r.users))
	copy(out, r.users)
	return out, nil
}

func (r *MemoryUserRepository) Create(_ context.Context, input domain.CreateUserInput) (domain.User, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	for _, u := range r.users {
		if strings.EqualFold(u.Email, input.Email) {
			return domain.User{}, ErrEmailExists
		}
	}

	user := domain.User{
		ID:         fmt.Sprintf("11111111-1111-1111-1111-%012d", r.nextID),
		Name:       strings.TrimSpace(input.Name),
		Email:      strings.TrimSpace(strings.ToLower(input.Email)),
		Role:       input.Role,
		Department: strings.TrimSpace(input.Department),
		CreatedAt:  time.Now().UTC(),
	}
	r.nextID++
	r.users = append(r.users, user)
	return user, nil
}

func (r *MemoryUserRepository) UpdateRole(_ context.Context, id, role, department string) (domain.User, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	for i := range r.users {
		if r.users[i].ID == id {
			r.users[i].Role = role
			if strings.TrimSpace(department) != "" {
				r.users[i].Department = strings.TrimSpace(department)
			}
			return r.users[i], nil
		}
	}
	return domain.User{}, ErrUserNotFound
}

// PostgresUserRepository mengelola tabel users di PostgreSQL
type PostgresUserRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresUserRepository(pool *pgxpool.Pool) *PostgresUserRepository {
	return &PostgresUserRepository{pool: pool}
}

func (r *PostgresUserRepository) List(ctx context.Context) ([]domain.User, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id::text, name, email, role, department, email_verified, created_at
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
		if err := rows.Scan(&u.ID, &u.Name, &u.Email, &u.Role, &u.Department, &u.EmailVerified, &u.CreatedAt); err != nil {
			return nil, err
		}
		users = append(users, u)
	}
	return users, rows.Err()
}

func (r *PostgresUserRepository) Create(ctx context.Context, input domain.CreateUserInput) (domain.User, error) {
	// Buat hash bcrypt acak yang kuat untuk anggota baru (mereka bisa reset password lewat email)
	rawRand, _, err := auth.GenerateSecureToken()
	if err != nil {
		return domain.User{}, err
	}
	passHash, err := auth.HashPassword(rawRand)
	if err != nil {
		return domain.User{}, err
	}

	var u domain.User
	err = r.pool.QueryRow(ctx, `
		INSERT INTO users (name, email, password_hash, role, department, email_verified)
		VALUES ($1, $2, $3, $4, $5, TRUE)
		RETURNING id::text, name, email, role, department, email_verified, created_at
	`, strings.TrimSpace(input.Name), strings.TrimSpace(strings.ToLower(input.Email)), passHash, input.Role, strings.TrimSpace(input.Department)).
		Scan(&u.ID, &u.Name, &u.Email, &u.Role, &u.Department, &u.EmailVerified, &u.CreatedAt)

	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return domain.User{}, ErrEmailExists
		}
		return domain.User{}, err
	}
	return u, nil
}

func (r *PostgresUserRepository) UpdateRole(ctx context.Context, id, role, department string) (domain.User, error) {
	var u domain.User
	err := r.pool.QueryRow(ctx, `
		UPDATE users
		SET role = $2::text,
		    department = CASE WHEN $3::text <> '' THEN $3::text ELSE department END,
		    updated_at = NOW()
		WHERE id = $1::uuid
		RETURNING id::text, name, email, role, department, email_verified, created_at
	`, id, role, strings.TrimSpace(department)).
		Scan(&u.ID, &u.Name, &u.Email, &u.Role, &u.Department, &u.EmailVerified, &u.CreatedAt)

	if errors.Is(err, pgx.ErrNoRows) || isInvalidUUID(err) {
		return domain.User{}, ErrUserNotFound
	}
	return u, err
}
