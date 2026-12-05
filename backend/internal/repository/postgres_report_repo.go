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

// PostgresReportRepository mengelola tabel safety_reports di PostgreSQL
type PostgresReportRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresReportRepository(pool *pgxpool.Pool) *PostgresReportRepository {
	return &PostgresReportRepository{pool: pool}
}

func (r *PostgresReportRepository) Create(ctx context.Context, input domain.CreateReportInput) (domain.SafetyReport, error) {
	now := time.Now().UTC()
	occurredAt := now
	if input.OccurredAt != nil {
		occurredAt = input.OccurredAt.UTC()
	}

	prefix := "RPT"
	switch input.Type {
	case domain.ReportTypeIncident:
		prefix = "INC"
	case domain.ReportTypeNearMiss:
		prefix = "NM"
	case domain.ReportTypeHazard:
		prefix = "HAZ"
	}

	var seq int64
	if err := r.pool.QueryRow(ctx, `SELECT nextval('seq_report_code')`).Scan(&seq); err != nil {
		return domain.SafetyReport{}, err
	}
	reportCode := fmt.Sprintf("%s-%d-%03d", prefix, now.Year(), seq)

	var out domain.SafetyReport
	err := r.pool.QueryRow(ctx, `
		INSERT INTO safety_reports (report_code, type, title, description, location, severity, occurred_at, reported_by, evidence_photo_url)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8::uuid, $9)
		RETURNING id::text, report_code, type, title, description, location, severity, status, occurred_at, reported_by::text, evidence_photo_url, created_at, updated_at
	`, reportCode, string(input.Type), input.Title, input.Description, input.Location, string(input.Severity), occurredAt, input.ReportedBy, input.EvidencePhotoURL).
		Scan(&out.ID, &out.ReportCode, &out.Type, &out.Title, &out.Description, &out.Location, &out.Severity, &out.Status, &out.OccurredAt, &out.ReportedBy, &out.EvidencePhotoURL, &out.CreatedAt, &out.UpdatedAt)

	if isInvalidUUID(err) || isForeignKeyViolation(err) {
		return domain.SafetyReport{}, ErrInvalidReference
	}
	return out, err
}

func (r *PostgresReportRepository) List(ctx context.Context, filter ReportFilter) ([]domain.SafetyReport, error) {
	var conds []string
	var args []any

	if filter.Type != "" {
		args = append(args, string(filter.Type))
		conds = append(conds, fmt.Sprintf("type = $%d", len(args)))
	}
	if filter.Status != "" {
		args = append(args, string(filter.Status))
		conds = append(conds, fmt.Sprintf("status = $%d", len(args)))
	}

	query := `
		SELECT id::text, report_code, type, title, description, location, severity, status, occurred_at, reported_by::text, evidence_photo_url, created_at, updated_at
		FROM safety_reports
	`
	if len(conds) > 0 {
		query += " WHERE " + strings.Join(conds, " AND ")
	}
	query += " ORDER BY occurred_at DESC, created_at DESC"

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	reports := make([]domain.SafetyReport, 0)
	for rows.Next() {
		var item domain.SafetyReport
		if err := rows.Scan(&item.ID, &item.ReportCode, &item.Type, &item.Title, &item.Description, &item.Location, &item.Severity, &item.Status, &item.OccurredAt, &item.ReportedBy, &item.EvidencePhotoURL, &item.CreatedAt, &item.UpdatedAt); err != nil {
			return nil, err
		}
		reports = append(reports, item)
	}
	return reports, rows.Err()
}

func (r *PostgresReportRepository) GetByID(ctx context.Context, id string) (domain.SafetyReport, error) {
	var item domain.SafetyReport
	err := r.pool.QueryRow(ctx, `
		SELECT id::text, report_code, type, title, description, location, severity, status, occurred_at, reported_by::text, evidence_photo_url, created_at, updated_at
		FROM safety_reports
		WHERE id = $1::uuid
	`, id).Scan(&item.ID, &item.ReportCode, &item.Type, &item.Title, &item.Description, &item.Location, &item.Severity, &item.Status, &item.OccurredAt, &item.ReportedBy, &item.EvidencePhotoURL, &item.CreatedAt, &item.UpdatedAt)

	if errors.Is(err, pgx.ErrNoRows) || isInvalidUUID(err) {
		return domain.SafetyReport{}, ErrReportNotFound
	}
	return item, err
}

func (r *PostgresReportRepository) UpdateStatus(ctx context.Context, id string, status domain.ReportStatus) (domain.SafetyReport, error) {
	var item domain.SafetyReport
	err := r.pool.QueryRow(ctx, `
		UPDATE safety_reports
		SET status = $2, updated_at = NOW()
		WHERE id = $1::uuid
		RETURNING id::text, report_code, type, title, description, location, severity, status, occurred_at, reported_by::text, evidence_photo_url, created_at, updated_at
	`, id, string(status)).Scan(&item.ID, &item.ReportCode, &item.Type, &item.Title, &item.Description, &item.Location, &item.Severity, &item.Status, &item.OccurredAt, &item.ReportedBy, &item.EvidencePhotoURL, &item.CreatedAt, &item.UpdatedAt)

	if errors.Is(err, pgx.ErrNoRows) || isInvalidUUID(err) {
		return domain.SafetyReport{}, ErrReportNotFound
	}
	return item, err
}
