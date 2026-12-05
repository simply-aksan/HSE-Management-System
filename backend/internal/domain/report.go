package domain

import (
	"errors"
	"strings"
	"time"
)

// ReportType membedakan 3 jenis laporan utama di modul pelaporan HSE
type ReportType string

const (
	ReportTypeIncident ReportType = "incident"
	ReportTypeNearMiss ReportType = "near_miss"
	ReportTypeHazard   ReportType = "hazard"
)

// Severity menunjukkan tingkat keparahan atau risiko temuan
type Severity string

const (
	SeverityLow      Severity = "low"
	SeverityMedium   Severity = "medium"
	SeverityHigh     Severity = "high"
	SeverityCritical Severity = "critical"
)

// ReportStatus menunjukkan alur hidup (lifecycle) penanganan laporan
type ReportStatus string

const (
	ReportStatusOpen           ReportStatus = "open"
	ReportStatusInvestigating  ReportStatus = "investigating"
	ReportStatusActionRequired ReportStatus = "action_required"
	ReportStatusClosed         ReportStatus = "closed"
)

// SafetyReport merepresentasikan satu baris data di tabel safety_reports
type SafetyReport struct {
	ID          string       `json:"id"`
	ReportCode  string       `json:"report_code"`
	Type        ReportType   `json:"type"`
	Title       string       `json:"title"`
	Description string       `json:"description"`
	Location    string       `json:"location"`
	Severity    Severity     `json:"severity"`
	Status      ReportStatus `json:"status"`
	OccurredAt       time.Time    `json:"occurred_at"`
	ReportedBy       string       `json:"reported_by"`
	EvidencePhotoURL string       `json:"evidence_photo_url"`
	CreatedAt        time.Time    `json:"created_at"`
	UpdatedAt        time.Time    `json:"updated_at"`
}

// CreateReportInput adalah payload JSON yang dikirim client saat membuat laporan baru
type CreateReportInput struct {
	Type             ReportType `json:"type"`
	Title            string     `json:"title"`
	Description      string     `json:"description"`
	Location         string     `json:"location"`
	Severity         Severity   `json:"severity"`
	OccurredAt       *time.Time `json:"occurred_at,omitempty"`
	ReportedBy       string     `json:"reported_by"`
	EvidencePhotoURL string     `json:"evidence_photo_url,omitempty"`
}

// Validate memastikan input sesuai aturan bisnis sebelum masuk ke database
func (in *CreateReportInput) Validate() error {
	switch in.Type {
	case ReportTypeIncident, ReportTypeNearMiss, ReportTypeHazard:
	default:
		return errors.New("type harus salah satu dari: incident, near_miss, hazard")
	}

	if strings.TrimSpace(in.Title) == "" {
		return errors.New("title wajib diisi")
	}
	if strings.TrimSpace(in.Description) == "" {
		return errors.New("description wajib diisi")
	}
	if strings.TrimSpace(in.Location) == "" {
		return errors.New("location wajib diisi")
	}

	switch in.Severity {
	case SeverityLow, SeverityMedium, SeverityHigh, SeverityCritical:
	default:
		return errors.New("severity harus salah satu dari: low, medium, high, critical")
	}

	if strings.TrimSpace(in.ReportedBy) == "" {
		return errors.New("reported_by wajib diisi")
	}
	if err := ValidatePhotoURL(in.EvidencePhotoURL); err != nil {
		return err
	}

	return nil
}

// IsValidStatus memeriksa apakah status termasuk nilai yang diizinkan
func IsValidStatus(s ReportStatus) bool {
	switch s {
	case ReportStatusOpen, ReportStatusInvestigating, ReportStatusActionRequired, ReportStatusClosed:
		return true
	default:
		return false
	}
}
