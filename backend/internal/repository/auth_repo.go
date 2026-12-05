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
	"hse-backend/internal/domain"
)

var (
	ErrTokenInvalid = errors.New("token tidak valid atau sudah kedaluwarsa")
)

const (
	TokenPurposeVerifyEmail   = "verify_email"
	TokenPurposeResetPassword = "reset_password"
)

// AuthRepository mengelola kredensial login, verifikasi email, dan token reset password
type AuthRepository interface {
	FindByEmail(ctx context.Context, email string) (domain.User, error)
	FindByID(ctx context.Context, id string) (domain.User, error)
	Register(ctx context.Context, name, email, passwordHash, role, department string, verified bool) (domain.User, error)
	MarkEmailVerified(ctx context.Context, userID string) error
	UpdatePassword(ctx context.Context, userID, passwordHash string) error
	CreateToken(ctx context.Context, userID, tokenHash, purpose string, expiresAt time.Time) error
	ConsumeToken(ctx context.Context, tokenHash, purpose string) (string, error)
	EnsureSeedPasswords(ctx context.Context, adminHash, demoHash string) error
}

type memToken struct {
	userID    string
	purpose   string
	expiresAt time.Time
	used      bool
}

type MemoryAuthRepository struct {
	mu     sync.RWMutex
	users  []domain.User
	tokens map[string]*memToken
	nextID int
}

func NewMemoryAuthRepository(adminHash, demoHash string) *MemoryAuthRepository {
	now := time.Now().UTC()
	return &MemoryAuthRepository{
		nextID: 10,
		tokens: make(map[string]*memToken),
		users: []domain.User{
			{ID: "11111111-1111-1111-1111-111111111100", Name: "Aksando Zulkarnain", Email: "aksando.zulkarnain@gmail.com", PasswordHash: adminHash, Role: "admin", Department: "Management", EmailVerified: true, CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111102", Name: "Rudi Hartono", Email: "rudi.hse@hse-demo.local", PasswordHash: demoHash, Role: "hse_officer", Department: "HSE", EmailVerified: true, CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111103", Name: "Andi Wijaya", Email: "andi.spv@hse-demo.local", PasswordHash: demoHash, Role: "supervisor", Department: "Warehouse", EmailVerified: true, CreatedAt: now},
			{ID: "11111111-1111-1111-1111-111111111104", Name: "Budi Santoso", Email: "budi.worker@hse-demo.local", PasswordHash: demoHash, Role: "worker", Department: "Operations", EmailVerified: true, CreatedAt: now},
		},
	}
}

func (r *MemoryAuthRepository) FindByEmail(_ context.Context, email string) (domain.User, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	target := strings.TrimSpace(strings.ToLower(email))
	for _, u := range r.users {
		if strings.ToLower(u.Email) == target {
			return u, nil
		}
	}
	return domain.User{}, ErrUserNotFound
}

func (r *MemoryAuthRepository) FindByID(_ context.Context, id string) (domain.User, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	for _, u := range r.users {
		if u.ID == id {
			return u, nil
		}
	}
	return domain.User{}, ErrUserNotFound
}

func (r *MemoryAuthRepository) Register(_ context.Context, name, email, passwordHash, role, department string, verified bool) (domain.User, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	normEmail := strings.TrimSpace(strings.ToLower(email))
	for _, u := range r.users {
		if strings.ToLower(u.Email) == normEmail {
			return domain.User{}, ErrEmailExists
		}
	}
	u := domain.User{
		ID:            fmt.Sprintf("11111111-1111-1111-1111-%012d", r.nextID),
		Name:          strings.TrimSpace(name),
		Email:         normEmail,
		PasswordHash:  passwordHash,
		Role:          role,
		Department:    strings.TrimSpace(department),
		EmailVerified: verified,
		CreatedAt:     time.Now().UTC(),
	}
	r.nextID++
	r.users = append(r.users, u)
	return u, nil
}

func (r *MemoryAuthRepository) MarkEmailVerified(_ context.Context, userID string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	for i := range r.users {
		if r.users[i].ID == userID {
			r.users[i].EmailVerified = true
			return nil
		}
	}
	return ErrUserNotFound
}

func (r *MemoryAuthRepository) UpdatePassword(_ context.Context, userID, passwordHash string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	for i := range r.users {
		if r.users[i].ID == userID {
			r.users[i].PasswordHash = passwordHash
			return nil
		}
	}
	return ErrUserNotFound
}

func (r *MemoryAuthRepository) CreateToken(_ context.Context, userID, tokenHash, purpose string, expiresAt time.Time) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.tokens[tokenHash] = &memToken{
		userID:    userID,
		purpose:   purpose,
		expiresAt: expiresAt,
	}
	return nil
}

func (r *MemoryAuthRepository) ConsumeToken(_ context.Context, tokenHash, purpose string) (string, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	t, ok := r.tokens[tokenHash]
	if !ok || t.used || t.purpose != purpose || time.Now().UTC().After(t.expiresAt) {
		return "", ErrTokenInvalid
	}
	t.used = true
	return t.userID, nil
}

func (r *MemoryAuthRepository) EnsureSeedPasswords(_ context.Context, _, _ string) error {
	return nil
}

// PostgresAuthRepository mengelola autentikasi dan token di PostgreSQL
type PostgresAuthRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresAuthRepository(pool *pgxpool.Pool) *PostgresAuthRepository {
	return &PostgresAuthRepository{pool: pool}
}

func (r *PostgresAuthRepository) FindByEmail(ctx context.Context, email string) (domain.User, error) {
	var u domain.User
	err := r.pool.QueryRow(ctx, `
		SELECT id::text, name, email, password_hash, role, department, email_verified, created_at
		FROM users
		WHERE LOWER(email) = LOWER($1)
	`, strings.TrimSpace(email)).
		Scan(&u.ID, &u.Name, &u.Email, &u.PasswordHash, &u.Role, &u.Department, &u.EmailVerified, &u.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.User{}, ErrUserNotFound
	}
	return u, err
}

func (r *PostgresAuthRepository) FindByID(ctx context.Context, id string) (domain.User, error) {
	var u domain.User
	err := r.pool.QueryRow(ctx, `
		SELECT id::text, name, email, password_hash, role, department, email_verified, created_at
		FROM users
		WHERE id = $1::uuid
	`, id).
		Scan(&u.ID, &u.Name, &u.Email, &u.PasswordHash, &u.Role, &u.Department, &u.EmailVerified, &u.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.User{}, ErrUserNotFound
	}
	return u, err
}

func (r *PostgresAuthRepository) Register(ctx context.Context, name, email, passwordHash, role, department string, verified bool) (domain.User, error) {
	var u domain.User
	err := r.pool.QueryRow(ctx, `
		INSERT INTO users (name, email, password_hash, role, department, email_verified)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id::text, name, email, password_hash, role, department, email_verified, created_at
	`, strings.TrimSpace(name), strings.TrimSpace(strings.ToLower(email)), passwordHash, role, strings.TrimSpace(department), verified).
		Scan(&u.ID, &u.Name, &u.Email, &u.PasswordHash, &u.Role, &u.Department, &u.EmailVerified, &u.CreatedAt)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return domain.User{}, ErrEmailExists
		}
		return domain.User{}, err
	}
	return u, nil
}

func (r *PostgresAuthRepository) MarkEmailVerified(ctx context.Context, userID string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users SET email_verified = TRUE, updated_at = NOW() WHERE id = $1::uuid
	`, userID)
	return err
}

func (r *PostgresAuthRepository) UpdatePassword(ctx context.Context, userID, passwordHash string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1::uuid
	`, userID, passwordHash)
	return err
}

func (r *PostgresAuthRepository) CreateToken(ctx context.Context, userID, tokenHash, purpose string, expiresAt time.Time) error {
	// Batalkan token sebelumnya dengan tujuan yang sama agar hanya token terbaru yang berlaku
	_, _ = r.pool.Exec(ctx, `
		UPDATE email_tokens SET used_at = NOW()
		WHERE user_id = $1::uuid AND purpose = $2 AND used_at IS NULL
	`, userID, purpose)

	_, err := r.pool.Exec(ctx, `
		INSERT INTO email_tokens (user_id, token_hash, purpose, expires_at)
		VALUES ($1::uuid, $2, $3, $4)
	`, userID, tokenHash, purpose, expiresAt.UTC())
	return err
}

func (r *PostgresAuthRepository) ConsumeToken(ctx context.Context, tokenHash, purpose string) (string, error) {
	var userID string
	err := r.pool.QueryRow(ctx, `
		UPDATE email_tokens
		SET used_at = NOW()
		WHERE token_hash = $1
		  AND purpose = $2
		  AND used_at IS NULL
		  AND expires_at > NOW()
		RETURNING user_id::text
	`, tokenHash, purpose).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrTokenInvalid
	}
	return userID, err
}

// EnsureSeedPasswords menginisialisasi hash bcrypt asli hanya pada akun seed yang belum di-hash bcrypt
func (r *PostgresAuthRepository) EnsureSeedPasswords(ctx context.Context, adminHash, demoHash string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users
		SET password_hash = $1, email_verified = TRUE, role = 'admin', updated_at = NOW()
		WHERE LOWER(email) = 'aksando.zulkarnain@gmail.com'
		  AND password_hash NOT LIKE '$2%'
	`, adminHash)
	if err != nil {
		return err
	}

	_, err = r.pool.Exec(ctx, `
		UPDATE users
		SET password_hash = $1, email_verified = TRUE, updated_at = NOW()
		WHERE password_hash NOT LIKE '$2%'
	`, demoHash)
	return err
}
