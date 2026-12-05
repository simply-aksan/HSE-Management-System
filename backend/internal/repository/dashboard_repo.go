package repository

import (
	"context"
	"math"
	"time"

	"hse-backend/internal/domain"
)

// DashboardRepository menghitung ringkasan KPI untuk Safety Performance Dashboard
type DashboardRepository interface {
	GetSummary(ctx context.Context) (domain.DashboardSummary, error)
}

// MemoryDashboardRepository mengagregasi metrik dari ketiga repository memori
type MemoryDashboardRepository struct {
	reports     ReportRepository
	inspections InspectionRepository
	actions     CorrectiveActionRepository
}

func NewMemoryDashboardRepository(
	reports ReportRepository,
	inspections InspectionRepository,
	actions CorrectiveActionRepository,
) *MemoryDashboardRepository {
	return &MemoryDashboardRepository{
		reports:     reports,
		inspections: inspections,
		actions:     actions,
	}
}

func (r *MemoryDashboardRepository) GetSummary(ctx context.Context) (domain.DashboardSummary, error) {
	reports, err := r.reports.List(ctx, ReportFilter{})
	if err != nil {
		return domain.DashboardSummary{}, err
	}
	inspections, err := r.inspections.List(ctx, "", "")
	if err != nil {
		return domain.DashboardSummary{}, err
	}
	actions, err := r.actions.List(ctx, "", "")
	if err != nil {
		return domain.DashboardSummary{}, err
	}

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

	for _, rpt := range reports {
		summary.Reports.Total++
		summary.Reports.ByType[string(rpt.Type)]++
		summary.Reports.BySeverity[string(rpt.Severity)]++
		if rpt.Status == domain.ReportStatusClosed {
			summary.Reports.ClosedCount++
		} else {
			summary.Reports.OpenCount++
		}
	}

	totalItems := 0
	compliantItems := 0
	for _, ins := range inspections {
		summary.Inspections.Total++
		if ins.Status == domain.InspectionCompleted {
			summary.Inspections.Completed++
		}
		for _, item := range ins.Items {
			totalItems++
			if item.IsCompliant {
				compliantItems++
			}
		}
	}
	if totalItems > 0 {
		rate := (float64(compliantItems) / float64(totalItems)) * 100
		summary.Inspections.CompliantItemRate = math.Round(rate*10) / 10
	}

	today := time.Now().UTC().Format("2006-01-02")
	for _, act := range actions {
		summary.Actions.Total++
		switch act.Status {
		case domain.ActionOpen:
			summary.Actions.Open++
		case domain.ActionInProgress, domain.ActionPendingVerification:
			summary.Actions.InProgress++
		case domain.ActionClosed:
			summary.Actions.Closed++
		}
		if act.Status != domain.ActionClosed && act.DueDate < today {
			summary.Actions.OverdueCount++
		}
	}

	return summary, nil
}
