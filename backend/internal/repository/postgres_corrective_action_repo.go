package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"hse-backend/internal/domain"
)

// PostgresCorrectiveActionRepository mengelola tabel corrective_actions di PostgreSQL
type PostgresCorrectiveActionRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresCorrectiveActionRepository(pool *pgxpool.Pool) *PostgresCorrectiveActionRepository {
	return &PostgresCorrectiveActionRepository{pool: pool}
}

func (r *PostgresCorrectiveActionRepository) Create(ctx context.Context, input domain.CreateCorrectiveActionInput) (domain.CorrectiveAction, error) {
	var seq int64
	if err := r.pool.QueryRow(ctx, `SELECT nextval('seq_action_code')`).Scan(&seq); err != nil {
		return domain.CorrectiveAction{}, err
	}
	code := fmt.Sprintf("CAPA-%d-%03d", time.Now().UTC().Year(), seq)

	var out domain.CorrectiveAction
	err := r.pool.QueryRow(ctx, `
		INSERT INTO corrective_actions (action_code, title, description, source_type, safety_report_id, inspection_id, assigned_to, priority, due_date, evidence_photo_url)
		VALUES ($1, $2, $3, $4, $5::uuid, $6::uuid, $7::uuid, $8, $9::date, $10)
		RETURNING id::text, action_code, title, description, source_type, safety_report_id::text, inspection_id::text, assigned_to::text, priority, status, to_char(due_date, 'YYYY-MM-DD'), completed_at, verification_notes, evidence_photo_url, created_at, updated_at
	`, code, input.Title, input.Description, string(input.SourceType), input.SafetyReportID, input.InspectionID, input.AssignedTo, string(input.Priority), input.DueDate, input.EvidencePhotoURL).
		Scan(&out.ID, &out.ActionCode, &out.Title, &out.Description, &out.SourceType, &out.SafetyReportID, &out.InspectionID, &out.AssignedTo, &out.Priority, &out.Status, &out.DueDate, &out.CompletedAt, &out.VerificationNotes, &out.EvidencePhotoURL, &out.CreatedAt, &out.UpdatedAt)

	if isInvalidUUID(err) || isForeignKeyViolation(err) {
		return domain.CorrectiveAction{}, ErrInvalidReference
	}
	return out, err
}

func (r *PostgresCorrectiveActionRepository) List(ctx context.Context, status domain.ActionStatus, priority domain.ActionPriority) ([]domain.CorrectiveAction, error) {
	var conds []string
	var args []any

	if status != "" {
		args = append(args, string(status))
		conds = append(conds, fmt.Sprintf("status = $%d", len(args)))
	}
	if priority != "" {
		args = append(args, string(priority))
		conds = append(conds, fmt.Sprintf("priority = $%d", len(args)))
	}

	query := `
		SELECT id::text, action_code, title, description, source_type, safety_report_id::text, inspection_id::text, assigned_to::text, priority, status, to_char(due_date, 'YYYY-MM-DD'), completed_at, verification_notes, evidence_photo_url, created_at, updated_at
		FROM corrective_actions
	`
	if len(conds) > 0 {
		query += " WHERE " + strings.Join(conds, " AND ")
	}
	query += " ORDER BY due_date ASC, created_at DESC"

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	actions := make([]domain.CorrectiveAction, 0)
	for rows.Next() {
		var act domain.CorrectiveAction
		if err := rows.Scan(&act.ID, &act.ActionCode, &act.Title, &act.Description, &act.SourceType, &act.SafetyReportID, &act.InspectionID, &act.AssignedTo, &act.Priority, &act.Status, &act.DueDate, &act.CompletedAt, &act.VerificationNotes, &act.EvidencePhotoURL, &act.CreatedAt, &act.UpdatedAt); err != nil {
			return nil, err
		}
		actions = append(actions, act)
	}
	return actions, rows.Err()
}

func (r *PostgresCorrectiveActionRepository) UpdateStatus(ctx context.Context, id string, status domain.ActionStatus, notes, evidencePhotoURL string) (domain.CorrectiveAction, error) {
	var act domain.CorrectiveAction
	err := r.pool.QueryRow(ctx, `
		UPDATE corrective_actions
		SET status = $2::text,
		    verification_notes = CASE WHEN $3::text <> '' THEN $3::text ELSE verification_notes END,
		    evidence_photo_url = CASE WHEN $4::text <> '' THEN $4::text ELSE evidence_photo_url END,
		    completed_at = CASE WHEN $2::text = 'closed' THEN NOW() ELSE completed_at END,
		    updated_at = NOW()
		WHERE id = $1::uuid
		RETURNING id::text, action_code, title, description, source_type, safety_report_id::text, inspection_id::text, assigned_to::text, priority, status, to_char(due_date, 'YYYY-MM-DD'), completed_at, verification_notes, evidence_photo_url, created_at, updated_at
	`, id, string(status), notes, evidencePhotoURL).
		Scan(&act.ID, &act.ActionCode, &act.Title, &act.Description, &act.SourceType, &act.SafetyReportID, &act.InspectionID, &act.AssignedTo, &act.Priority, &act.Status, &act.DueDate, &act.CompletedAt, &act.VerificationNotes, &act.EvidencePhotoURL, &act.CreatedAt, &act.UpdatedAt)

	if errors.Is(err, pgx.ErrNoRows) || isInvalidUUID(err) {
		return domain.CorrectiveAction{}, ErrActionNotFound
	}
	return act, err
}
