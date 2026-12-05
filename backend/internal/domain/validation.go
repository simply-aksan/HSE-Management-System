package domain

import (
	"errors"
	"strings"
)

// ValidatePhotoURL memastikan URL foto bukti hanya berasal dari upload lokal (/uploads/) atau HTTPS aman
func ValidatePhotoURL(raw string) error {
	u := strings.TrimSpace(raw)
	if u == "" {
		return nil
	}
	if strings.Contains(u, "..") || strings.ContainsAny(u, "\r\n<>\"'") {
		return errors.New("evidence_photo_url mengandung karakter tidak valid")
	}
	if strings.HasPrefix(u, "/uploads/") || strings.HasPrefix(u, "https://") {
		return nil
	}
	return errors.New("evidence_photo_url harus berupa path /uploads/ atau URL https:// yang valid")
}
