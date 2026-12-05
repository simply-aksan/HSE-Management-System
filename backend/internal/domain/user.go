package domain

import (
	"errors"
	"strings"
	"time"
)

// User merepresentasikan pengguna sistem HSE (pekerja, supervisor, HSE officer, admin)
type User struct {
	ID            string    `json:"id"`
	Name          string    `json:"name"`
	Email         string    `json:"email"`
	PasswordHash  string    `json:"-"`
	Role          string    `json:"role"`
	Department    string    `json:"department"`
	EmailVerified bool      `json:"email_verified"`
	CreatedAt     time.Time `json:"created_at"`
}

// CreateUserInput adalah payload untuk menambahkan anggota tim K3 baru
type CreateUserInput struct {
	Name       string `json:"name"`
	Email      string `json:"email"`
	Role       string `json:"role"`
	Department string `json:"department"`
}

// UpdateUserInput adalah payload untuk mengubah peran atau departemen anggota
type UpdateUserInput struct {
	Role       string `json:"role"`
	Department string `json:"department"`
}

// IsValidUserRole memvalidasi role sesuai constraint tabel users
func IsValidUserRole(role string) bool {
	switch role {
	case "admin", "hse_officer", "supervisor", "worker":
		return true
	default:
		return false
	}
}

// Validate memeriksa kelengkapan data anggota baru
func (in *CreateUserInput) Validate() error {
	if strings.TrimSpace(in.Name) == "" {
		return errors.New("name wajib diisi")
	}
	email := strings.TrimSpace(strings.ToLower(in.Email))
	if email == "" || !strings.Contains(email, "@") {
		return errors.New("email tidak valid")
	}
	in.Email = email
	if !IsValidUserRole(in.Role) {
		return errors.New("role harus salah satu dari: admin, hse_officer, supervisor, worker")
	}
	return nil
}
