package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"hse-backend/internal/domain"
)

var ErrPermitNotFound = errors.New("izin kerja tidak ditemukan")

// PermitRepository adalah kontrak akses data untuk modul Permit to Work (PTW)
type PermitRepository interface {
	Create(ctx context.Context, input domain.CreatePermitInput) (domain.WorkPermit, error)
	List(ctx context.Context, status domain.PermitStatus, category domain.PermitCategory) ([]domain.WorkPermit, error)
	UpdateStatus(ctx context.Context, id string, status domain.PermitStatus, approvedBy *string) (domain.WorkPermit, error)
}

type MemoryPermitRepository struct {
	mu      sync.RWMutex
	permits []domain.WorkPermit
	seq     int
}

func NewMemoryPermitRepository() *MemoryPermitRepository {
	now := time.Now().UTC()
	approver := "11111111-1111-1111-1111-111111111102"
	return &MemoryPermitRepository{
		seq: 1,
		permits: []domain.WorkPermit{
			{
				ID:                "ptw-1",
				PermitCode:        fmt.Sprintf("PTW-%d-001", now.Year()),
				Title:             "Pengelasan struktur rak lantai 2",
				Category:          domain.PermitHotWork,
				Location:          "Workshop 1",
				RiskLevel:         domain.PermitRiskHigh,
				Status:            domain.PermitApproved,
				ValidFrom:         now.Add(-2 * time.Hour),
				ValidUntil:        now.Add(10 * time.Hour),
				RequestedBy:       "11111111-1111-1111-1111-111111111103",
				ApprovedBy:        &approver,
				SafetyPrecautions: "Siapkan 2 APAR CO2 dan fire watcher.",
				CreatedAt:         now.Add(-3 * time.Hour),
				UpdatedAt:         now.Add(-2 * time.Hour),
			},
		},
	}
}

func (r *MemoryPermitRepository) Create(_ context.Context, input domain.CreatePermitInput) (domain.WorkPermit, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	now := time.Now().UTC()
	r.seq++
	permit := domain.WorkPermit{
		ID:                fmt.Sprintf("ptw-%d", r.seq),
		PermitCode:        fmt.Sprintf("PTW-%d-%03d", now.Year(), r.seq),
		Title:             strings.TrimSpace(input.Title),
		Category:          input.Category,
		Location:          strings.TrimSpace(input.Location),
		RiskLevel:         input.RiskLevel,
		Status:            domain.PermitPendingApproval,
		ValidFrom:         input.ValidFrom.UTC(),
		ValidUntil:        input.ValidUntil.UTC(),
		RequestedBy:       input.RequestedBy,
		SafetyPrecautions: strings.TrimSpace(input.SafetyPrecautions),
		CreatedAt:         now,
		UpdatedAt:         now,
	}
	r.permits = append(r.permits, permit)
	return permit, nil
}

func (r *MemoryPermitRepository) List(_ context.Context, status domain.PermitStatus, category domain.PermitCategory) ([]domain.WorkPermit, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	out := make([]domain.WorkPermit, 0, len(r.permits))
	for i := len(r.permits) - 1; i >= 0; i-- {
		p := r.permits[i]
		if status != "" && p.Status != status {
			continue
		}
		if category != "" && p.Category != category {
			continue
		}
		out = append(out, p)
	}
	return out, nil
}

func (r *MemoryPermitRepository) UpdateStatus(_ context.Context, id string, status domain.PermitStatus, approvedBy *string) (domain.WorkPermit, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	for i := range r.permits {
		if r.permits[i].ID == id {
			r.permits[i].Status = status
			if approvedBy != nil && *approvedBy != "" {
				r.permits[i].ApprovedBy = approvedBy
			}
			r.permits[i].UpdatedAt = time.Now().UTC()
			return r.permits[i], nil
		}
	}
	return domain.WorkPermit{}, ErrPermitNotFound
}

type PostgresPermitRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresPermitRepository(pool *pgxpool.Pool) *PostgresPermitRepository {
	return &PostgresPermitRepository{pool: pool}
}

func (r *PostgresPermitRepository) Create(ctx context.Context, input domain.CreatePermitInput) (domain.WorkPermit, error) {
	var seq int64
	if err := r.pool.QueryRow(ctx, `SELECT nextval('seq_permit_code')`).Scan(&seq); err != nil {
		return domain.WorkPermit{}, err
	}
	code := fmt.Sprintf("PTW-%d-%03d", time.Now().UTC().Year(), seq)

	var p domain.WorkPermit
	err := r.pool.QueryRow(ctx, `
		INSERT INTO work_permits (permit_code, title, category, location, risk_level, valid_from, valid_until, requested_by, safety_precautions)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8::uuid, $9)
		RETURNING id::text, permit_code, title, category, location, risk_level, status, valid_from, valid_until, requested_by::text, approved_by::text, safety_precautions, created_at, updated_at
	`, code, strings.TrimSpace(input.Title), string(input.Category), strings.TrimSpace(input.Location), string(input.RiskLevel), input.ValidFrom.UTC(), input.ValidUntil.UTC(), input.RequestedBy, strings.TrimSpace(input.SafetyPrecautions)).
		Scan(&p.ID, &p.PermitCode, &p.Title, &p.Category, &p.Location, &p.RiskLevel, &p.Status, &p.ValidFrom, &p.ValidUntil, &p.RequestedBy, &p.ApprovedBy, &p.SafetyPrecautions, &p.CreatedAt, &p.UpdatedAt)
	if isInvalidUUID(err) || isForeignKeyViolation(err) {
		return domain.WorkPermit{}, ErrInvalidReference
	}
	return p, err
}

func (r *PostgresPermitRepository) List(ctx context.Context, status domain.PermitStatus, category domain.PermitCategory) ([]domain.WorkPermit, error) {
	var conds []string
	var args []any

	if status != "" {
		args = append(args, string(status))
		conds = append(conds, fmt.Sprintf("status = $%d", len(args)))
	}
	if category != "" {
		args = append(args, string(category))
		conds = append(conds, fmt.Sprintf("category = $%d", len(args)))
	}

	query := `
		SELECT id::text, permit_code, title, category, location, risk_level, status, valid_from, valid_until, requested_by::text, approved_by::text, safety_precautions, created_at, updated_at
		FROM work_permits
	`
	if len(conds) > 0 {
		query += " WHERE " + strings.Join(conds, " AND ")
	}
	query += " ORDER BY created_at DESC"

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]domain.WorkPermit, 0)
	for rows.Next() {
		var p domain.WorkPermit
		if err := rows.Scan(&p.ID, &p.PermitCode, &p.Title, &p.Category, &p.Location, &p.RiskLevel, &p.Status, &p.ValidFrom, &p.ValidUntil, &p.RequestedBy, &p.ApprovedBy, &p.SafetyPrecautions, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		list = append(list, p)
	}
	return list, rows.Err()
}

func (r *PostgresPermitRepository) UpdateStatus(ctx context.Context, id string, status domain.PermitStatus, approvedBy *string) (domain.WorkPermit, error) {
	var p domain.WorkPermit
	err := r.pool.QueryRow(ctx, `
		UPDATE work_permits
		SET status = $2::text,
		    approved_by = COALESCE($3::uuid, approved_by),
		    updated_at = NOW()
		WHERE id = $1::uuid
		RETURNING id::text, permit_code, title, category, location, risk_level, status, valid_from, valid_until, requested_by::text, approved_by::text, safety_precautions, created_at, updated_at
	`, id, string(status), approvedBy).
		Scan(&p.ID, &p.PermitCode, &p.Title, &p.Category, &p.Location, &p.RiskLevel, &p.Status, &p.ValidFrom, &p.ValidUntil, &p.RequestedBy, &p.ApprovedBy, &p.SafetyPrecautions, &p.CreatedAt, &p.UpdatedAt)

	if errors.Is(err, pgx.ErrNoRows) || isInvalidUUID(err) {
		return domain.WorkPermit{}, ErrPermitNotFound
	}
	if isInvalidUUID(err) || isForeignKeyViolation(err) {
		return domain.WorkPermit{}, ErrInvalidReference
	}
	return p, err
}
