-- Migrasi 004: Autentikasi (Email Verification, Password Reset Tokens) & Foto Bukti Lapangan

-- 1. Tambah kolom email_verified pada tabel users
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- Pastikan akun seed lama langsung terverifikasi
UPDATE users SET email_verified = TRUE WHERE email LIKE '%@hse-demo.local';

-- 2. Tabel token verifikasi email & reset password (disimpan sebagai SHA-256 hash)
CREATE TABLE IF NOT EXISTS email_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    purpose    VARCHAR(30) NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_tokens_user_purpose ON email_tokens(user_id, purpose);
CREATE INDEX IF NOT EXISTS idx_email_tokens_expires ON email_tokens(expires_at);

-- 3. Tambah kolom foto bukti lapangan pada safety_reports & corrective_actions
ALTER TABLE safety_reports
    ADD COLUMN IF NOT EXISTS evidence_photo_url TEXT NOT NULL DEFAULT '';

ALTER TABLE corrective_actions
    ADD COLUMN IF NOT EXISTS evidence_photo_url TEXT NOT NULL DEFAULT '';

-- 4. Master Admin menggunakan email utama pemilik sistem
INSERT INTO users (id, name, email, password_hash, role, department, email_verified) VALUES
    ('11111111-1111-1111-1111-111111111100', 'Aksando Zulkarnain', 'aksando.zulkarnain@gmail.com', 'PENDING_BCRYPT_INIT', 'admin', 'Management', TRUE)
ON CONFLICT (email) DO UPDATE
    SET role = 'admin',
        email_verified = TRUE;
