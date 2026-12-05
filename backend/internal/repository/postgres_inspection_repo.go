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

// PostgresInspectionRepository mengelola tabel inspections dan inspection_items menggunakan transaksi
type PostgresInspectionRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresInspectionRepository(pool *pgxpool.Pool) *PostgresInspectionRepository {
	return &PostgresInspectionRepository{pool: pool}
}

func (r *PostgresInspectionRepository) Create(ctx context.Context, input domain.CreateInspectionInput) (domain.Inspection, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		if isInvalidUUID(err) || isForeignKeyViolation(err) {
			return domain.Inspection{}, ErrInvalidReference
		}
		return domain.Inspection{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	now := time.Now().UTC()
	var seq int64
	if err := tx.QueryRow(ctx, `SELECT nextval('seq_inspection_code')`).Scan(&seq); err != nil {
		return domain.Inspection{}, err
	}
	code := fmt.Sprintf("INS-%d-%03d", now.Year(), seq)

	// Hitung overall_result dari item input sebelum insert
	tempItems := make([]domain.InspectionItem, len(input.Items))
	for i, it := range input.Items {
		tempItems[i] = domain.InspectionItem{IsCompliant: it.IsCompliant}
	}
	overall := domain.ComputeOverallResult(tempItems)

	var ins domain.Inspection
	err = tx.QueryRow(ctx, `
		INSERT INTO inspections (inspection_code, title, location, category, status, overall_result, inspector_id, inspected_at)
		VALUES ($1, $2, $3, $4, 'completed', $5, $6::uuid, NOW())
		RETURNING id::text, inspection_code, title, location, category, status, overall_result, inspector_id::text, inspected_at, created_at, updated_at
	`, code, input.Title, input.Location, string(input.Category), string(overall), input.InspectorID).
		Scan(&ins.ID, &ins.InspectionCode, &ins.Title, &ins.Location, &ins.Category, &ins.Status, &ins.OverallResult, &ins.InspectorID, &ins.InspectedAt, &ins.CreatedAt, &ins.UpdatedAt)
	if err != nil {
		if isInvalidUUID(err) || isForeignKeyViolation(err) {
			return domain.Inspection{}, ErrInvalidReference
		}
		return domain.Inspection{}, err
	}

	ins.Items = make([]domain.InspectionItem, 0, len(input.Items))
	for _, inItem := range input.Items {
		var saved domain.InspectionItem
		err = tx.QueryRow(ctx, `
			INSERT INTO inspection_items (inspection_id, item_name, is_compliant, notes)
			VALUES ($1::uuid, $2, $3, $4)
			RETURNING id::text, inspection_id::text, item_name, is_compliant, notes, created_at
		`, ins.ID, inItem.ItemName, inItem.IsCompliant, inItem.Notes).
			Scan(&saved.ID, &saved.InspectionID, &saved.ItemName, &saved.IsCompliant, &saved.Notes, &saved.CreatedAt)
		if err != nil {
			return domain.Inspection{}, err
		}
		ins.Items = append(ins.Items, saved)
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.Inspection{}, err
	}
	return ins, nil
}

func (r *PostgresInspectionRepository) List(ctx context.Context, category domain.InspectionCategory, status domain.InspectionStatus) ([]domain.Inspection, error) {
	var conds []string
	var args []any

	if category != "" {
		args = append(args, string(category))
		conds = append(conds, fmt.Sprintf("category = $%d", len(args)))
	}
	if status != "" {
		args = append(args, string(status))
		conds = append(conds, fmt.Sprintf("status = $%d", len(args)))
	}

	query := `
		SELECT id::text, inspection_code, title, location, category, status, overall_result, inspector_id::text, inspected_at, created_at, updated_at
		FROM inspections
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

	inspections := make([]domain.Inspection, 0)
	for rows.Next() {
		var ins domain.Inspection
		if err := rows.Scan(&ins.ID, &ins.InspectionCode, &ins.Title, &ins.Location, &ins.Category, &ins.Status, &ins.OverallResult, &ins.InspectorID, &ins.InspectedAt, &ins.CreatedAt, &ins.UpdatedAt); err != nil {
			return nil, err
		}
		ins.Items = []domain.InspectionItem{}
		inspections = append(inspections, ins)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	// Muat seluruh item checklist sekaligus dalam 1 query (menghindari N+1 query)
	if len(inspections) > 0 {
		ids := make([]string, len(inspections))
		byID := make(map[string]int, len(inspections))
		for i, ins := range inspections {
			ids[i] = ins.ID
			byID[ins.ID] = i
		}

		itemRows, err := r.pool.Query(ctx, `
			SELECT id::text, inspection_id::text, item_name, is_compliant, notes, created_at
			FROM inspection_items
			WHERE inspection_id = ANY($1::uuid[])
			ORDER BY created_at ASC
		`, ids)
		if err != nil {
			return nil, err
		}
		defer itemRows.Close()

		for itemRows.Next() {
			var item domain.InspectionItem
			if err := itemRows.Scan(&item.ID, &item.InspectionID, &item.ItemName, &item.IsCompliant, &item.Notes, &item.CreatedAt); err != nil {
				return nil, err
			}
			if idx, ok := byID[item.InspectionID]; ok {
				inspections[idx].Items = append(inspections[idx].Items, item)
			}
		}
		if err := itemRows.Err(); err != nil {
			return nil, err
		}
	}
	return inspections, nil
}

func (r *PostgresInspectionRepository) GetByID(ctx context.Context, id string) (domain.Inspection, error) {
	var ins domain.Inspection
	err := r.pool.QueryRow(ctx, `
		SELECT id::text, inspection_code, title, location, category, status, overall_result, inspector_id::text, inspected_at, created_at, updated_at
		FROM inspections
		WHERE id = $1::uuid
	`, id).Scan(&ins.ID, &ins.InspectionCode, &ins.Title, &ins.Location, &ins.Category, &ins.Status, &ins.OverallResult, &ins.InspectorID, &ins.InspectedAt, &ins.CreatedAt, &ins.UpdatedAt)

	if errors.Is(err, pgx.ErrNoRows) || isInvalidUUID(err) {
		return domain.Inspection{}, ErrInspectionNotFound
	}
	if err != nil {
		if isInvalidUUID(err) || isForeignKeyViolation(err) {
			return domain.Inspection{}, ErrInvalidReference
		}
		return domain.Inspection{}, err
	}

	items, err := r.loadItems(ctx, ins.ID)
	if err != nil {
		if isInvalidUUID(err) || isForeignKeyViolation(err) {
			return domain.Inspection{}, ErrInvalidReference
		}
		return domain.Inspection{}, err
	}
	ins.Items = items
	return ins, nil
}

func (r *PostgresInspectionRepository) loadItems(ctx context.Context, inspectionID string) ([]domain.InspectionItem, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id::text, inspection_id::text, item_name, is_compliant, notes, created_at
		FROM inspection_items
		WHERE inspection_id = $1::uuid
		ORDER BY created_at ASC
	`, inspectionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]domain.InspectionItem, 0)
	for rows.Next() {
		var item domain.InspectionItem
		if err := rows.Scan(&item.ID, &item.InspectionID, &item.ItemName, &item.IsCompliant, &item.Notes, &item.CreatedAt); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}
