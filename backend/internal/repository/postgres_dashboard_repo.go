package repository

import (
	"context"
	"math"

	"github.com/jackc/pgx/v5/pgxpool"
	"hse-backend/internal/domain"
)

// PostgresDashboardRepository menghitung KPI dashboard langsung menggunakan agregasi SQL
type PostgresDashboardRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresDashboardRepository(pool *pgxpool.Pool) *PostgresDashboardRepository {
	return &PostgresDashboardRepository{pool: pool}
}

func (r *PostgresDashboardRepository) GetSummary(ctx context.Context) (domain.DashboardSummary, error) {
	summary := domain.DashboardSummary{
		Reports: domain.ReportMetrics{
			ByType: map[string]int{
				string(domain.ReportTypeIncident): 0,
				string(domain.ReportTypeNearMiss): 0,
				string(domain.ReportTypeHazard):   0,
			},
			BySeverity: map[string]int{
				string(domain.SeverityLow):      0,
				string(domain.SeverityMedium):   0,
				string(domain.SeverityHigh):     0,
				string(domain.SeverityCritical): 0,
			},
		},
	}

	// 1. Agregasi safety_reports (Go tidak mengizinkan &map[key], jadi kita scan ke variabel lokal dulu)
	var incCount, nmCount, hazCount int
	var lowCount, medCount, highCount, critCount int
	err := r.pool.QueryRow(ctx, `
		SELECT
			COUNT(*),
			COUNT(*) FILTER (WHERE status <> 'closed'),
			COUNT(*) FILTER (WHERE status = 'closed'),
			COUNT(*) FILTER (WHERE type = 'incident'),
			COUNT(*) FILTER (WHERE type = 'near_miss'),
			COUNT(*) FILTER (WHERE type = 'hazard'),
			COUNT(*) FILTER (WHERE severity = 'low'),
			COUNT(*) FILTER (WHERE severity = 'medium'),
			COUNT(*) FILTER (WHERE severity = 'high'),
			COUNT(*) FILTER (WHERE severity = 'critical')
		FROM safety_reports
	`).Scan(
		&summary.Reports.Total,
		&summary.Reports.OpenCount,
		&summary.Reports.ClosedCount,
		&incCount,
		&nmCount,
		&hazCount,
		&lowCount,
		&medCount,
		&highCount,
		&critCount,
	)
	if err != nil {
		return domain.DashboardSummary{}, err
	}
	summary.Reports.ByType["incident"] = incCount
	summary.Reports.ByType["near_miss"] = nmCount
	summary.Reports.ByType["hazard"] = hazCount
	summary.Reports.BySeverity["low"] = lowCount
	summary.Reports.BySeverity["medium"] = medCount
	summary.Reports.BySeverity["high"] = highCount
	summary.Reports.BySeverity["critical"] = critCount

	// 2. Agregasi inspections & inspection_items
	var totalItems, compliantItems int
	err = r.pool.QueryRow(ctx, `
		SELECT
			(SELECT COUNT(*) FROM inspections),
			(SELECT COUNT(*) FROM inspections WHERE status = 'completed'),
			(SELECT COUNT(*) FROM inspection_items),
			(SELECT COUNT(*) FROM inspection_items WHERE is_compliant = TRUE)
	`).Scan(&summary.Inspections.Total, &summary.Inspections.Completed, &totalItems, &compliantItems)
	if err != nil {
		return domain.DashboardSummary{}, err
	}
	if totalItems > 0 {
		rate := (float64(compliantItems) / float64(totalItems)) * 100
		summary.Inspections.CompliantItemRate = math.Round(rate*10) / 10
	}

	// 3. Agregasi corrective_actions
	err = r.pool.QueryRow(ctx, `
		SELECT
			COUNT(*),
			COUNT(*) FILTER (WHERE status = 'open'),
			COUNT(*) FILTER (WHERE status IN ('in_progress', 'pending_verification')),
			COUNT(*) FILTER (WHERE status = 'closed'),
			COUNT(*) FILTER (WHERE status <> 'closed' AND due_date < CURRENT_DATE)
		FROM corrective_actions
	`).Scan(
		&summary.Actions.Total,
		&summary.Actions.Open,
		&summary.Actions.InProgress,
		&summary.Actions.Closed,
		&summary.Actions.OverdueCount,
	)
	if err != nil {
		return domain.DashboardSummary{}, err
	}

	return summary, nil
}
