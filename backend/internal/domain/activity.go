package domain

import "time"

// ActivityItem merepresentasikan satu baris jejak aktivitas lintas modul HSE
type ActivityItem struct {
	ID         string    `json:"id"`
	EntityType string    `json:"entity_type"`
	Code       string    `json:"code"`
	Title      string    `json:"title"`
	Status     string    `json:"status"`
	Actor      string    `json:"actor"`
	Timestamp  time.Time `json:"timestamp"`
}
