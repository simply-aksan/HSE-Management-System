package repository

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	"hse-backend/internal/domain"
)

var ErrActionNotFound = errors.New("corrective action tidak ditemukan")

// CorrectiveActionRepository adalah kontrak akses data untuk modul CAPA
type CorrectiveActionRepository interface {
	Create(ctx context.Context, input domain.CreateCorrectiveActionInput) (domain.CorrectiveAction, error)
	List(ctx context.Context, status domain.ActionStatus, priority domain.ActionPriority) ([]domain.CorrectiveAction, error)
	UpdateStatus(ctx context.Context, id string, status domain.ActionStatus, notes, evidencePhotoURL string) (domain.CorrectiveAction, error)
}

// MemoryCorrectiveActionRepository menyimpan data CAPA sementara di RAM
type MemoryCorrectiveActionRepository struct {
	mu      sync.RWMutex
	actions []domain.CorrectiveAction
	seq     int
}

func NewMemoryCorrectiveActionRepository() *MemoryCorrectiveActionRepository {
	now := time.Now().UTC()
	reportID := "rpt-1"
	inspectionID := "ins-1"

	return &MemoryCorrectiveActionRepository{
		seq: 2,
		actions: []domain.CorrectiveAction{
			{
				ID:             "act-1",
				ActionCode:     fmt.Sprintf("CAPA-%d-001", now.Year()),
				Title:          "Ganti isolasi kabel panel listrik Gudang B",
				Description:    "Pasang pelindung kabel standar IP65 dan kunci pintu panel.",
				SourceType:     domain.SourceSafetyReport,
				SafetyReportID: &reportID,
				AssignedTo:     "Tim Teknisi Listrik",
				Priority:       domain.PriorityHigh,
				Status:         domain.ActionInProgress,
				DueDate:        now.AddDate(0, 0, 3).Format("2006-01-02"),
				CreatedAt:      now.Add(-3 * time.Hour),
				UpdatedAt:      now.Add(-1 * time.Hour),
			},
			{
				ID:           "act-2",
				ActionCode:   fmt.Sprintf("CAPA-%d-002", now.Year()),
				Title:        "Pindahkan palet kayu dari depan pintu darurat",
				Description:  "Bersihkan area akses pintu darurat Gudang B dan beri garis kuning batas steril.",
				SourceType:   domain.SourceInspection,
				InspectionID: &inspectionID,
				AssignedTo:   "Kepala Shift Gudang B",
				Priority:     domain.PriorityUrgent,
				Status:       domain.ActionOpen,
				DueDate:      now.AddDate(0, 0, 1).Format("2006-01-02"),
				CreatedAt:    now.Add(-5 * time.Hour),
				UpdatedAt:    now.Add(-5 * time.Hour),
			},
		},
	}
}

func (r *MemoryCorrectiveActionRepository) Create(_ context.Context, input domain.CreateCorrectiveActionInput) (domain.CorrectiveAction, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	now := time.Now().UTC()
	r.seq++

	action := domain.CorrectiveAction{
		ID:             fmt.Sprintf("act-%d", r.seq),
		ActionCode:     fmt.Sprintf("CAPA-%d-%03d", now.Year(), r.seq),
		Title:          input.Title,
		Description:    input.Description,
		SourceType:     input.SourceType,
		SafetyReportID: input.SafetyReportID,
		InspectionID:   input.InspectionID,
		AssignedTo:     input.AssignedTo,
		Priority:       input.Priority,
		Status:           domain.ActionOpen,
		DueDate:          input.DueDate,
		EvidencePhotoURL: input.EvidencePhotoURL,
		CreatedAt:        now,
		UpdatedAt:        now,
	}
	r.actions = append(r.actions, action)
	return action, nil
}

func (r *MemoryCorrectiveActionRepository) List(_ context.Context, status domain.ActionStatus, priority domain.ActionPriority) ([]domain.CorrectiveAction, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	result := make([]domain.CorrectiveAction, 0, len(r.actions))
	for i := len(r.actions) - 1; i >= 0; i-- {
		act := r.actions[i]
		if status != "" && act.Status != status {
			continue
		}
		if priority != "" && act.Priority != priority {
			continue
		}
		result = append(result, act)
	}
	return result, nil
}

func (r *MemoryCorrectiveActionRepository) UpdateStatus(_ context.Context, id string, status domain.ActionStatus, notes, evidencePhotoURL string) (domain.CorrectiveAction, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	for i := range r.actions {
		if r.actions[i].ID == id {
			now := time.Now().UTC()
			r.actions[i].Status = status
			if notes != "" {
				r.actions[i].VerificationNotes = notes
			}
			if evidencePhotoURL != "" {
				r.actions[i].EvidencePhotoURL = evidencePhotoURL
			}
			if status == domain.ActionClosed {
				r.actions[i].CompletedAt = &now
			}
			r.actions[i].UpdatedAt = now
			return r.actions[i], nil
		}
	}
	return domain.CorrectiveAction{}, ErrActionNotFound
}
