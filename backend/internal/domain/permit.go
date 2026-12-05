package domain

import (
	"errors"
	"strings"
	"time"
)

// PermitCategory mengelompokkan jenis pekerjaan berisiko tinggi
type PermitCategory string

const (
	PermitHotWork         PermitCategory = "hot_work"
	PermitWorkingAtHeight PermitCategory = "working_at_height"
	PermitConfinedSpace   PermitCategory = "confined_space"
	PermitElectricalLOTO  PermitCategory = "electrical_loto"
	PermitExcavation      PermitCategory = "excavation"
)

// PermitRiskLevel menandai tingkat bahaya pekerjaan
type PermitRiskLevel string

const (
	PermitRiskMedium   PermitRiskLevel = "medium"
	PermitRiskHigh     PermitRiskLevel = "high"
	PermitRiskCritical PermitRiskLevel = "critical"
)

// PermitStatus melacak persetujuan dan penutupan izin kerja
type PermitStatus string

const (
	PermitPendingApproval PermitStatus = "pending_approval"
	PermitApproved        PermitStatus = "approved"
	PermitRejected        PermitStatus = "rejected"
	PermitClosed          PermitStatus = "closed"
)

// WorkPermit merepresentasikan satu baris di tabel work_permits
type WorkPermit struct {
	ID                string          `json:"id"`
	PermitCode        string          `json:"permit_code"`
	Title             string          `json:"title"`
	Category          PermitCategory  `json:"category"`
	Location          string          `json:"location"`
	RiskLevel         PermitRiskLevel `json:"risk_level"`
	Status            PermitStatus    `json:"status"`
	ValidFrom         time.Time       `json:"valid_from"`
	ValidUntil        time.Time       `json:"valid_until"`
	RequestedBy       string          `json:"requested_by"`
	ApprovedBy        *string         `json:"approved_by,omitempty"`
	SafetyPrecautions string          `json:"safety_precautions"`
	CreatedAt         time.Time       `json:"created_at"`
	UpdatedAt         time.Time       `json:"updated_at"`
}

// CreatePermitInput adalah payload pengajuan Izin Kerja (PTW) baru
type CreatePermitInput struct {
	Title             string          `json:"title"`
	Category          PermitCategory  `json:"category"`
	Location          string          `json:"location"`
	RiskLevel         PermitRiskLevel `json:"risk_level"`
	ValidFrom         time.Time       `json:"valid_from"`
	ValidUntil        time.Time       `json:"valid_until"`
	RequestedBy       string          `json:"requested_by"`
	SafetyPrecautions string          `json:"safety_precautions"`
}

// Validate memeriksa kelengkapan izin kerja dan validitas rentang waktu
func (in *CreatePermitInput) Validate() error {
	if strings.TrimSpace(in.Title) == "" {
		return errors.New("title wajib diisi")
	}
	switch in.Category {
	case PermitHotWork, PermitWorkingAtHeight, PermitConfinedSpace, PermitElectricalLOTO, PermitExcavation:
	default:
		return errors.New("category harus salah satu dari: hot_work, working_at_height, confined_space, electrical_loto, excavation")
	}
	if strings.TrimSpace(in.Location) == "" {
		return errors.New("location wajib diisi")
	}
	switch in.RiskLevel {
	case PermitRiskMedium, PermitRiskHigh, PermitRiskCritical:
	default:
		return errors.New("risk_level harus salah satu dari: medium, high, critical")
	}
	if in.ValidFrom.IsZero() || in.ValidUntil.IsZero() {
		return errors.New("valid_from dan valid_until wajib diisi")
	}
	if !in.ValidUntil.After(in.ValidFrom) {
		return errors.New("valid_until harus lebih akhir dari valid_from")
	}
	if strings.TrimSpace(in.RequestedBy) == "" {
		return errors.New("requested_by wajib diisi")
	}
	return nil
}

// IsValidPermitStatus memvalidasi status izin kerja
func IsValidPermitStatus(s PermitStatus) bool {
	switch s {
	case PermitPendingApproval, PermitApproved, PermitRejected, PermitClosed:
		return true
	default:
		return false
	}
}
