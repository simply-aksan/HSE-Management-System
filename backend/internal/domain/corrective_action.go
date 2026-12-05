package domain

import (
	"errors"
	"strings"
	"time"
)

// ActionSourceType menandai asal pemicu Corrective Action (dari laporan atau inspeksi)
type ActionSourceType string

const (
	SourceSafetyReport ActionSourceType = "safety_report"
	SourceInspection   ActionSourceType = "inspection"
)

// ActionPriority menentukan urgensi penyelesaian tindakan perbaikan
type ActionPriority string

const (
	PriorityLow    ActionPriority = "low"
	PriorityMedium ActionPriority = "medium"
	PriorityHigh   ActionPriority = "high"
	PriorityUrgent ActionPriority = "urgent"
)

// ActionStatus melacak progres Corrective Action (CAPA)
type ActionStatus string

const (
	ActionOpen                ActionStatus = "open"
	ActionInProgress          ActionStatus = "in_progress"
	ActionPendingVerification ActionStatus = "pending_verification"
	ActionClosed              ActionStatus = "closed"
)

// CorrectiveAction merepresentasikan satu baris di tabel corrective_actions
type CorrectiveAction struct {
	ID                string           `json:"id"`
	ActionCode        string           `json:"action_code"`
	Title             string           `json:"title"`
	Description       string           `json:"description"`
	SourceType        ActionSourceType `json:"source_type"`
	SafetyReportID    *string          `json:"safety_report_id,omitempty"`
	InspectionID      *string          `json:"inspection_id,omitempty"`
	AssignedTo        string           `json:"assigned_to"`
	Priority          ActionPriority   `json:"priority"`
	Status            ActionStatus     `json:"status"`
	DueDate           string           `json:"due_date"` // Format YYYY-MM-DD agar konsisten dengan tipe DATE PostgreSQL
	CompletedAt       *time.Time       `json:"completed_at,omitempty"`
	VerificationNotes string           `json:"verification_notes"`
	EvidencePhotoURL  string           `json:"evidence_photo_url"`
	CreatedAt         time.Time        `json:"created_at"`
	UpdatedAt         time.Time        `json:"updated_at"`
}

// CreateCorrectiveActionInput adalah payload JSON untuk membuat CAPA baru
type CreateCorrectiveActionInput struct {
	Title            string           `json:"title"`
	Description      string           `json:"description"`
	SourceType       ActionSourceType `json:"source_type"`
	SafetyReportID   *string          `json:"safety_report_id,omitempty"`
	InspectionID     *string          `json:"inspection_id,omitempty"`
	AssignedTo       string           `json:"assigned_to"`
	Priority         ActionPriority   `json:"priority"`
	DueDate          string           `json:"due_date"` // YYYY-MM-DD
	EvidencePhotoURL string           `json:"evidence_photo_url,omitempty"`
}

// Validate memastikan sumber pemicu (report atau inspection) dan field wajib valid
func (in *CreateCorrectiveActionInput) Validate() error {
	if strings.TrimSpace(in.Title) == "" {
		return errors.New("title wajib diisi")
	}

	switch in.SourceType {
	case SourceSafetyReport:
		if in.SafetyReportID == nil || strings.TrimSpace(*in.SafetyReportID) == "" || in.InspectionID != nil {
			return errors.New("untuk source_type safety_report, safety_report_id wajib diisi dan inspection_id harus kosong")
		}
	case SourceInspection:
		if in.InspectionID == nil || strings.TrimSpace(*in.InspectionID) == "" || in.SafetyReportID != nil {
			return errors.New("untuk source_type inspection, inspection_id wajib diisi dan safety_report_id harus kosong")
		}
	default:
		return errors.New("source_type harus safety_report atau inspection")
	}

	if strings.TrimSpace(in.AssignedTo) == "" {
		return errors.New("assigned_to wajib diisi")
	}

	switch in.Priority {
	case PriorityLow, PriorityMedium, PriorityHigh, PriorityUrgent:
	default:
		return errors.New("priority harus salah satu dari: low, medium, high, urgent")
	}

	if _, err := time.Parse("2006-01-02", in.DueDate); err != nil {
		return errors.New("due_date harus berformat YYYY-MM-DD")
	}
	if err := ValidatePhotoURL(in.EvidencePhotoURL); err != nil {
		return err
	}

	return nil
}

// IsValidActionStatus memeriksa apakah status termasuk nilai yang diizinkan
func IsValidActionStatus(s ActionStatus) bool {
	switch s {
	case ActionOpen, ActionInProgress, ActionPendingVerification, ActionClosed:
		return true
	default:
		return false
	}
}
