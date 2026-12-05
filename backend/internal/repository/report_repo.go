package repository

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	"hse-backend/internal/domain"
)

var ErrReportNotFound = errors.New("laporan tidak ditemukan")

// ReportFilter digunakan untuk menyaring daftar laporan berdasarkan type atau status
type ReportFilter struct {
	Type   domain.ReportType
	Status domain.ReportStatus
}

// ReportRepository adalah kontrak akses data laporan.
// Dengan interface ini, handler tidak perlu tahu apakah data disimpan di memori atau PostgreSQL.
type ReportRepository interface {
	Create(ctx context.Context, input domain.CreateReportInput) (domain.SafetyReport, error)
	List(ctx context.Context, filter ReportFilter) ([]domain.SafetyReport, error)
	GetByID(ctx context.Context, id string) (domain.SafetyReport, error)
	UpdateStatus(ctx context.Context, id string, status domain.ReportStatus) (domain.SafetyReport, error)
}

// MemoryReportRepository menyimpan data sementara di RAM (digunakan sebelum PostgreSQL terhubung)
type MemoryReportRepository struct {
	mu      sync.RWMutex
	reports []domain.SafetyReport
	seq     map[domain.ReportType]int
	nextID  int
}

// NewMemoryReportRepository membuat repository memori beserta beberapa data contoh awal
func NewMemoryReportRepository() *MemoryReportRepository {
	now := time.Now().UTC()
	return &MemoryReportRepository{
		seq: map[domain.ReportType]int{
			domain.ReportTypeIncident: 0,
			domain.ReportTypeNearMiss: 1,
			domain.ReportTypeHazard:   1,
		},
		nextID: 3,
		reports: []domain.SafetyReport{
			{
				ID:          "rpt-1",
				ReportCode:  fmt.Sprintf("HAZ-%d-001", now.Year()),
				Type:        domain.ReportTypeHazard,
				Title:       "Kabel panel listrik gudang B terkelupas",
				Description: "Ditemukan isolasi kabel utama dekat pintu keluar gudang B dalam kondisi terbuka.",
				Location:    "Gudang B - Area Panel",
				Severity:    domain.SeverityHigh,
				Status:      domain.ReportStatusOpen,
				OccurredAt:  now.Add(-4 * time.Hour),
				ReportedBy:  "Budi Santoso",
				CreatedAt:   now.Add(-4 * time.Hour),
				UpdatedAt:   now.Add(-4 * time.Hour),
			},
			{
				ID:          "rpt-2",
				ReportCode:  fmt.Sprintf("NM-%d-001", now.Year()),
				Type:        domain.ReportTypeNearMiss,
				Title:       "Forklift hampir menabrak rak penyimpanan",
				Description: "Lantai licin karena tumpahan oli menyebabkan rem forklift selip di lorong 3.",
				Location:    "Warehouse Lorong 3",
				Severity:    domain.SeverityMedium,
				Status:      domain.ReportStatusInvestigating,
				OccurredAt:  now.Add(-2 * time.Hour),
				ReportedBy:  "Andi Wijaya",
				CreatedAt:   now.Add(-2 * time.Hour),
				UpdatedAt:   now.Add(-1 * time.Hour),
			},
		},
	}
}

func (r *MemoryReportRepository) Create(_ context.Context, input domain.CreateReportInput) (domain.SafetyReport, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	now := time.Now().UTC()
	occurredAt := now
	if input.OccurredAt != nil {
		occurredAt = input.OccurredAt.UTC()
	}

	r.seq[input.Type]++
	prefix := "RPT"
	switch input.Type {
	case domain.ReportTypeIncident:
		prefix = "INC"
	case domain.ReportTypeNearMiss:
		prefix = "NM"
	case domain.ReportTypeHazard:
		prefix = "HAZ"
	}

	report := domain.SafetyReport{
		ID:          fmt.Sprintf("rpt-%d", r.nextID),
		ReportCode:  fmt.Sprintf("%s-%d-%03d", prefix, now.Year(), r.seq[input.Type]),
		Type:        input.Type,
		Title:       input.Title,
		Description: input.Description,
		Location:    input.Location,
		Severity:    input.Severity,
		Status:      domain.ReportStatusOpen,
		OccurredAt:       occurredAt,
		ReportedBy:       input.ReportedBy,
		EvidencePhotoURL: input.EvidencePhotoURL,
		CreatedAt:        now,
		UpdatedAt:        now,
	}
	r.nextID++
	r.reports = append(r.reports, report)

	return report, nil
}

func (r *MemoryReportRepository) List(_ context.Context, filter ReportFilter) ([]domain.SafetyReport, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	result := make([]domain.SafetyReport, 0, len(r.reports))
	for i := len(r.reports) - 1; i >= 0; i-- {
		item := r.reports[i]
		if filter.Type != "" && item.Type != filter.Type {
			continue
		}
		if filter.Status != "" && item.Status != filter.Status {
			continue
		}
		result = append(result, item)
	}
	return result, nil
}

func (r *MemoryReportRepository) GetByID(_ context.Context, id string) (domain.SafetyReport, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	for _, item := range r.reports {
		if item.ID == id {
			return item, nil
		}
	}
	return domain.SafetyReport{}, ErrReportNotFound
}

func (r *MemoryReportRepository) UpdateStatus(_ context.Context, id string, status domain.ReportStatus) (domain.SafetyReport, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	for i := range r.reports {
		if r.reports[i].ID == id {
			r.reports[i].Status = status
			r.reports[i].UpdatedAt = time.Now().UTC()
			return r.reports[i], nil
		}
	}
	return domain.SafetyReport{}, ErrReportNotFound
}
