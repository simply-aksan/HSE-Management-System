package repository

import (
	"context"
	"sort"

	"github.com/jackc/pgx/v5/pgxpool"
	"hse-backend/internal/domain"
)

// ActivityRepository menyajikan jejak aktivitas terbaru di seluruh modul HSE
type ActivityRepository interface {
	ListRecent(ctx context.Context, limit int) ([]domain.ActivityItem, error)
}

type MemoryActivityRepository struct {
	reports     ReportRepository
	inspections InspectionRepository
	actions     CorrectiveActionRepository
}

func NewMemoryActivityRepository(
	reports ReportRepository,
	inspections InspectionRepository,
	actions CorrectiveActionRepository,
) *MemoryActivityRepository {
	return &MemoryActivityRepository{
		reports:     reports,
		inspections: inspections,
		actions:     actions,
	}
}

func (r *MemoryActivityRepository) ListRecent(ctx context.Context, limit int) ([]domain.ActivityItem, error) {
	if limit <= 0 {
		limit = 20
	}
	var items []domain.ActivityItem

	rpts, err := r.reports.List(ctx, ReportFilter{})
	if err != nil {
		return nil, err
	}
	for _, rpt := range rpts {
		items = append(items, domain.ActivityItem{
			ID:         "rpt-" + rpt.ID,
			EntityType: "safety_report",
			Code:       rpt.ReportCode,
			Title:      rpt.Title,
			Status:     string(rpt.Status),
			Actor:      rpt.ReportedBy,
			Timestamp:  rpt.UpdatedAt,
		})
	}

	insList, err := r.inspections.List(ctx, "", "")
	if err != nil {
		return nil, err
	}
	for _, ins := range insList {
		items = append(items, domain.ActivityItem{
			ID:         "ins-" + ins.ID,
			EntityType: "inspection",
			Code:       ins.InspectionCode,
			Title:      ins.Title,
			Status:     string(ins.Status),
			Actor:      ins.InspectorID,
			Timestamp:  ins.UpdatedAt,
		})
	}

	acts, err := r.actions.List(ctx, "", "")
	if err != nil {
		return nil, err
	}
	for _, act := range acts {
		items = append(items, domain.ActivityItem{
			ID:         "act-" + act.ID,
			EntityType: "corrective_action",
			Code:       act.ActionCode,
			Title:      act.Title,
			Status:     string(act.Status),
			Actor:      act.AssignedTo,
			Timestamp:  act.UpdatedAt,
		})
	}

	sort.Slice(items, func(i, j int) bool {
		return items[i].Timestamp.After(items[j].Timestamp)
	})
	if len(items) > limit {
		items = items[:limit]
	}
	return items, nil
}

type PostgresActivityRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresActivityRepository(pool *pgxpool.Pool) *PostgresActivityRepository {
	return &PostgresActivityRepository{pool: pool}
}

func (r *PostgresActivityRepository) ListRecent(ctx context.Context, limit int) ([]domain.ActivityItem, error) {
	if limit <= 0 || limit > 100 {
		limit = 25
	}

	rows, err := r.pool.Query(ctx, `
		SELECT id, entity_type, code, title, status, actor, updated_at
		FROM (
			SELECT sr.id::text AS id, 'safety_report' AS entity_type, sr.report_code AS code, sr.title, sr.status, COALESCE(u.name, sr.reported_by::text) AS actor, sr.updated_at
			FROM safety_reports sr
			LEFT JOIN users u ON u.id = sr.reported_by
			UNION ALL
			SELECT i.id::text, 'inspection', i.inspection_code, i.title, i.status, COALESCE(u.name, i.inspector_id::text), i.updated_at
			FROM inspections i
			LEFT JOIN users u ON u.id = i.inspector_id
			UNION ALL
			SELECT ca.id::text, 'corrective_action', ca.action_code, ca.title, ca.status, COALESCE(u.name, ca.assigned_to::text), ca.updated_at
			FROM corrective_actions ca
			LEFT JOIN users u ON u.id = ca.assigned_to
			UNION ALL
			SELECT wp.id::text, 'work_permit', wp.permit_code, wp.title, wp.status, COALESCE(u.name, wp.requested_by::text), wp.updated_at
			FROM work_permits wp
			LEFT JOIN users u ON u.id = wp.requested_by
		) combined
		ORDER BY updated_at DESC
		LIMIT $1
	`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]domain.ActivityItem, 0)
	for rows.Next() {
		var it domain.ActivityItem
		if err := rows.Scan(&it.ID, &it.EntityType, &it.Code, &it.Title, &it.Status, &it.Actor, &it.Timestamp); err != nil {
			return nil, err
		}
		items = append(items, it)
	}
	return items, rows.Err()
}
