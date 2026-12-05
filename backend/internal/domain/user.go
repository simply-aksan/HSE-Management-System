package domain

import "time"

// User merepresentasikan pengguna sistem HSE (pekerja, supervisor, HSE officer, admin)
type User struct {
	ID         string    `json:"id"`
	Name       string    `json:"name"`
	Email      string    `json:"email"`
	Role       string    `json:"role"`
	Department string    `json:"department"`
	CreatedAt  time.Time `json:"created_at"`
}
