package domain

// DashboardSummary berisi metrik KPI untuk Safety Performance Dashboard
type DashboardSummary struct {
	Reports     ReportMetrics     `json:"reports"`
	Inspections InspectionMetrics `json:"inspections"`
	Actions     ActionMetrics     `json:"actions"`
}

// ReportMetrics merangkum statistik Incident, Near-Miss, dan Hazard
type ReportMetrics struct {
	Total          int            `json:"total"`
	OpenCount      int            `json:"open_count"`
	ClosedCount    int            `json:"closed_count"`
	ByType         map[string]int `json:"by_type"`
	BySeverity     map[string]int `json:"by_severity"`
}

// InspectionMetrics merangkum tingkat kepatuhan inspeksi keselamatan
type InspectionMetrics struct {
	Total             int     `json:"total"`
	Completed         int     `json:"completed"`
	CompliantItemRate float64 `json:"compliant_item_rate_percent"`
}

// ActionMetrics merangkum status penyelesaian Corrective Action (CAPA)
type ActionMetrics struct {
	Total        int `json:"total"`
	Open         int `json:"open"`
	InProgress   int `json:"in_progress"`
	Closed       int `json:"closed"`
	OverdueCount int `json:"overdue_count"`
}
