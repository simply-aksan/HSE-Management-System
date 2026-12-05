package mailer

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net"
	"net/mail"
	"net/smtp"
	"strings"
	"time"
)

// Config menyimpan pengaturan SMTP dan base URL frontend untuk tautan email
type Config struct {
	Host       string
	Port       string
	User       string
	Pass       string
	From       string
	AppBaseURL string
	SkipMX     bool
}

// Mailer mengirim email verifikasi & reset password lewat SMTP asli atau fallback console lokal
type Mailer struct {
	cfg Config
}

func New(cfg Config) *Mailer {
	if strings.TrimSpace(cfg.Port) == "" {
		cfg.Port = "587"
	}
	if strings.TrimSpace(cfg.AppBaseURL) == "" {
		cfg.AppBaseURL = "http://localhost:3000"
	}
	cfg.AppBaseURL = strings.TrimRight(cfg.AppBaseURL, "/")
	if strings.TrimSpace(cfg.From) == "" && cfg.User != "" {
		cfg.From = fmt.Sprintf("SafetixHSE <%s>", cfg.User)
	}
	return &Mailer{cfg: cfg}
}

func (m *Mailer) IsSMTPConfigured() bool {
	return strings.TrimSpace(m.cfg.Host) != "" &&
		strings.TrimSpace(m.cfg.User) != "" &&
		strings.TrimSpace(m.cfg.Pass) != ""
}

// ValidateEmailDomain memeriksa format email serta keberadaan DNS MX record domain asli
func (m *Mailer) ValidateEmailDomain(ctx context.Context, email string) error {
	addr, err := mail.ParseAddress(strings.TrimSpace(email))
	if err != nil || addr.Address == "" {
		return errors.New("format email tidak valid")
	}
	parts := strings.Split(addr.Address, "@")
	if len(parts) != 2 || !strings.Contains(parts[1], ".") {
		return errors.New("domain email tidak valid")
	}
	domain := strings.ToLower(parts[1])

	// Lewati pengecekan MX untuk domain .local demo atau saat unit test offline
	if m.cfg.SkipMX || strings.HasSuffix(domain, ".local") {
		return nil
	}

	lookupCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	mxRecords, err := net.DefaultResolver.LookupMX(lookupCtx, domain)
	if err != nil || len(mxRecords) == 0 {
		return errors.New("domain email tidak ditemukan atau tidak menerima email (MX record tidak valid)")
	}
	return nil
}

// SendVerificationEmail mengirim tautan verifikasi akun baru
func (m *Mailer) SendVerificationEmail(toEmail, name, rawToken string) error {
	link := fmt.Sprintf("%s/verify-email?token=%s", m.cfg.AppBaseURL, rawToken)
	subject := "Verifikasi Email Akun SafetixHSE"
	body := fmt.Sprintf(
		"Halo %s,\r\n\r\nTerima kasih telah mendaftar di SafetixHSE.\r\nSilakan verifikasi alamat email Anda dengan membuka tautan berikut (berlaku 24 jam):\r\n%s\r\n\r\nJika Anda tidak merasa mendaftar, abaikan email ini.\r\n",
		name, link,
	)
	return m.deliver(toEmail, subject, body, "VERIFY_EMAIL", link)
}

// SendPasswordResetEmail mengirim tautan reset password (berlaku 15 menit)
func (m *Mailer) SendPasswordResetEmail(toEmail, name, rawToken string) error {
	link := fmt.Sprintf("%s/reset-password?token=%s", m.cfg.AppBaseURL, rawToken)
	subject := "Reset Password Akun SafetixHSE"
	body := fmt.Sprintf(
		"Halo %s,\r\n\r\nKami menerima permintaan reset password untuk akun SafetixHSE Anda.\r\nBuka tautan berikut untuk membuat password baru (berlaku 15 menit):\r\n%s\r\n\r\nJika Anda tidak meminta reset password, abaikan email ini.\r\n",
		name, link,
	)
	return m.deliver(toEmail, subject, body, "RESET_PASSWORD", link)
}

func (m *Mailer) deliver(toEmail, subject, body, tag, link string) error {
	if !m.IsSMTPConfigured() {
		log.Printf("\n========== [SAFETIX MAILER - MODE LOKAL (%s)] ==========\nTujuan : %s\nSubjek : %s\nTautan : %s\n(Isi SMTP_HOST, SMTP_USER, SMTP_PASS di backend/.env untuk kirim ke inbox asli)\n========================================================\n", tag, toEmail, subject, link)
		return nil
	}

	msg := strings.Join([]string{
		fmt.Sprintf("From: %s", m.cfg.From),
		fmt.Sprintf("To: %s", toEmail),
		fmt.Sprintf("Subject: %s", subject),
		"MIME-Version: 1.0",
		"Content-Type: text/plain; charset=UTF-8",
		"",
		body,
	}, "\r\n")

	auth := smtp.PlainAuth("", m.cfg.User, m.cfg.Pass, m.cfg.Host)
	addr := net.JoinHostPort(m.cfg.Host, m.cfg.Port)
	if err := smtp.SendMail(addr, auth, m.cfg.User, []string{toEmail}, []byte(msg)); err != nil {
		return fmt.Errorf("gagal mengirim email via SMTP: %w", err)
	}
	log.Printf("[SAFETIX MAILER] Email %s terkirim via SMTP ke %s", tag, toEmail)
	return nil
}
