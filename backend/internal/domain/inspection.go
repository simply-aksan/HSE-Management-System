package domain

import (
	"errors"
	"strings"
	"time"
)

// InspectionCategory mengelompokkan area pemeriksaan keselamatan rutin
type InspectionCategory string

const (
	CategoryFireSafety   InspectionCategory = "fire_safety"
	CategoryPPE          InspectionCategory = "ppe"
	CategoryMachinery    InspectionCategory = "machinery"
	CategoryHousekeeping InspectionCategory = "housekeeping"
	CategoryElectrical   InspectionCategory = "electrical"
	CategoryOther        InspectionCategory = "other"
)

// InspectionStatus menunjukkan status pelaksanaan inspeksi
type InspectionStatus string

const (
	InspectionScheduled  InspectionStatus = "scheduled"
	InspectionInProgress InspectionStatus = "in_progress"
	InspectionCompleted  InspectionStatus = "completed"
)

// InspectionResult adalah hasil akhir keseluruhan checklist inspeksi
type InspectionResult string

const (
	ResultPass             InspectionResult = "pass"
	ResultPassWithFindings InspectionResult = "pass_with_findings"
	ResultFail             InspectionResult = "fail"
)

// Inspection merepresentasikan satu sesi Safety Inspection beserta daftar item checklist-nya
type Inspection struct {
	ID             string             `json:"id"`
	InspectionCode string             `json:"inspection_code"`
	Title          string             `json:"title"`
	Location       string             `json:"location"`
	Category       InspectionCategory `json:"category"`
	Status         InspectionStatus   `json:"status"`
	OverallResult  *InspectionResult  `json:"overall_result,omitempty"`
	InspectorID    string             `json:"inspector_id"`
	InspectedAt    *time.Time         `json:"inspected_at,omitempty"`
	Items          []InspectionItem   `json:"items"`
	CreatedAt      time.Time          `json:"created_at"`
	UpdatedAt      time.Time          `json:"updated_at"`
}

// InspectionItem merepresentasikan satu titik periksa di dalam checklist inspeksi
type InspectionItem struct {
	ID           string    `json:"id"`
	InspectionID string    `json:"inspection_id"`
	ItemName     string    `json:"item_name"`
	IsCompliant  bool      `json:"is_compliant"`
	Notes        string    `json:"notes"`
	CreatedAt    time.Time `json:"created_at"`
}

// CreateInspectionItemInput adalah input item checklist saat membuat/mengisi inspeksi
type CreateInspectionItemInput struct {
	ItemName    string `json:"item_name"`
	IsCompliant bool   `json:"is_compliant"`
	Notes       string `json:"notes"`
}

// CreateInspectionInput adalah payload JSON untuk membuat Safety Inspection baru
type CreateInspectionInput struct {
	Title       string                      `json:"title"`
	Location    string                      `json:"location"`
	Category    InspectionCategory          `json:"category"`
	InspectorID string                      `json:"inspector_id"`
	Items       []CreateInspectionItemInput `json:"items"`
}

// Validate memeriksa validitas input pembuatan inspeksi
func (in *CreateInspectionInput) Validate() error {
	if strings.TrimSpace(in.Title) == "" {
		return errors.New("title wajib diisi")
	}
	if strings.TrimSpace(in.Location) == "" {
		return errors.New("location wajib diisi")
	}
	switch in.Category {
	case CategoryFireSafety, CategoryPPE, CategoryMachinery, CategoryHousekeeping, CategoryElectrical, CategoryOther:
	default:
		return errors.New("category harus salah satu dari: fire_safety, ppe, machinery, housekeeping, electrical, other")
	}
	if strings.TrimSpace(in.InspectorID) == "" {
		return errors.New("inspector_id wajib diisi")
	}
	if len(in.Items) == 0 {
		return errors.New("minimal harus ada 1 item checklist inspeksi")
	}
	for _, item := range in.Items {
		if strings.TrimSpace(item.ItemName) == "" {
			return errors.New("setiap item checklist wajib memiliki item_name")
		}
	}
	return nil
}

// ComputeOverallResult menghitung kesimpulan inspeksi otomatis berdasarkan item checklist
func ComputeOverallResult(items []InspectionItem) InspectionResult {
	if len(items) == 0 {
		return ResultPass
	}
	nonCompliant := 0
	for _, item := range items {
		if !item.IsCompliant {
			nonCompliant++
		}
	}
	if nonCompliant == 0 {
		return ResultPass
	}
	// Jika lebih dari setengah item tidak patuh, tandai sebagai fail
	if nonCompliant*2 > len(items) {
		return ResultFail
	}
	return ResultPassWithFindings
}
