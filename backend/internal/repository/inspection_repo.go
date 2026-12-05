package repository

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	"hse-backend/internal/domain"
)

var ErrInspectionNotFound = errors.New("inspeksi tidak ditemukan")

// InspectionRepository adalah kontrak akses data untuk Safety Inspection & checklist item-nya
type InspectionRepository interface {
	Create(ctx context.Context, input domain.CreateInspectionInput) (domain.Inspection, error)
	List(ctx context.Context, category domain.InspectionCategory, status domain.InspectionStatus) ([]domain.Inspection, error)
	GetByID(ctx context.Context, id string) (domain.Inspection, error)
}

// MemoryInspectionRepository menyimpan data inspeksi sementara di RAM
type MemoryInspectionRepository struct {
	mu          sync.RWMutex
	inspections []domain.Inspection
	seq         int
	nextItemID  int
}

func NewMemoryInspectionRepository() *MemoryInspectionRepository {
	now := time.Now().UTC()
	resPassWithFindings := domain.ResultPassWithFindings
	inspectedAt := now.Add(-6 * time.Hour)

	return &MemoryInspectionRepository{
		seq:        1,
		nextItemID: 4,
		inspections: []domain.Inspection{
			{
				ID:             "ins-1",
				InspectionCode: fmt.Sprintf("INS-%d-001", now.Year()),
				Title:          "Inspeksi APAR & Jalur Evakuasi Gudang B",
				Location:       "Gudang B",
				Category:       domain.CategoryFireSafety,
				Status:         domain.InspectionCompleted,
				OverallResult:  &resPassWithFindings,
				InspectorID:    "Rudi Hartono",
				InspectedAt:    &inspectedAt,
				Items: []domain.InspectionItem{
					{
						ID:           "item-1",
						InspectionID: "ins-1",
						ItemName:     "Tekanan jarum APAR di zona hijau",
						IsCompliant:  true,
						Notes:        "Semua 4 unit tekanan normal",
						CreatedAt:    inspectedAt,
					},
					{
						ID:           "item-2",
						InspectionID: "ins-1",
						ItemName:     "Pintu darurat bebas hambatan",
						IsCompliant:  false,
						Notes:        "Ada palet kayu menghalangi akses keluar",
						CreatedAt:    inspectedAt,
					},
					{
						ID:           "item-3",
						InspectionID: "ins-1",
						ItemName:     "Rambu jalur evakuasi terlihat jelas",
						IsCompliant:  true,
						Notes:        "",
						CreatedAt:    inspectedAt,
					},
				},
				CreatedAt: inspectedAt,
				UpdatedAt: inspectedAt,
			},
		},
	}
}

func (r *MemoryInspectionRepository) Create(_ context.Context, input domain.CreateInspectionInput) (domain.Inspection, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	now := time.Now().UTC()
	r.seq++
	id := fmt.Sprintf("ins-%d", r.seq)

	items := make([]domain.InspectionItem, 0, len(input.Items))
	for _, inItem := range input.Items {
		items = append(items, domain.InspectionItem{
			ID:           fmt.Sprintf("item-%d", r.nextItemID),
			InspectionID: id,
			ItemName:     inItem.ItemName,
			IsCompliant:  inItem.IsCompliant,
			Notes:        inItem.Notes,
			CreatedAt:    now,
		})
		r.nextItemID++
	}

	result := domain.ComputeOverallResult(items)
	ins := domain.Inspection{
		ID:             id,
		InspectionCode: fmt.Sprintf("INS-%d-%03d", now.Year(), r.seq),
		Title:          input.Title,
		Location:       input.Location,
		Category:       input.Category,
		Status:         domain.InspectionCompleted,
		OverallResult:  &result,
		InspectorID:    input.InspectorID,
		InspectedAt:    &now,
		Items:          items,
		CreatedAt:      now,
		UpdatedAt:      now,
	}
	r.inspections = append(r.inspections, ins)
	return ins, nil
}

func (r *MemoryInspectionRepository) List(_ context.Context, category domain.InspectionCategory, status domain.InspectionStatus) ([]domain.Inspection, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	result := make([]domain.Inspection, 0, len(r.inspections))
	for i := len(r.inspections) - 1; i >= 0; i-- {
		ins := r.inspections[i]
		if category != "" && ins.Category != category {
			continue
		}
		if status != "" && ins.Status != status {
			continue
		}
		result = append(result, ins)
	}
	return result, nil
}

func (r *MemoryInspectionRepository) GetByID(_ context.Context, id string) (domain.Inspection, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	for _, ins := range r.inspections {
		if ins.ID == id {
			return ins, nil
		}
	}
	return domain.Inspection{}, ErrInspectionNotFound
}
