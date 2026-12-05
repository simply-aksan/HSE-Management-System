-- Migrasi 005: Optimasi Index PostgreSQL, Integritas Case-Insensitive Email & Performa Audit Feed
-- Berdasarkan audit supabase-postgres-best-practices.

-- 1. Unique index case-insensitive pada email (mempercepat login LOWER(email) dan cegah duplikat beda kapital)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_lower_email ON users (LOWER(email));

-- 2. Foreign Key & Filter Indexes yang sebelumnya belum ada (menghindari sequential scan saat JOIN / DELETE)
CREATE INDEX IF NOT EXISTS idx_safety_reports_reported_by ON safety_reports (reported_by);
CREATE INDEX IF NOT EXISTS idx_safety_reports_updated_at ON safety_reports (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_inspections_inspector_id ON inspections (inspector_id);
CREATE INDEX IF NOT EXISTS idx_inspections_category ON inspections (category);
CREATE INDEX IF NOT EXISTS idx_inspections_updated_at ON inspections (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_corrective_actions_report_id ON corrective_actions (safety_report_id) WHERE safety_report_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_corrective_actions_inspection_id ON corrective_actions (inspection_id) WHERE inspection_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_corrective_actions_updated_at ON corrective_actions (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_work_permits_requested_by ON work_permits (requested_by);
CREATE INDEX IF NOT EXISTS idx_work_permits_approved_by ON work_permits (approved_by) WHERE approved_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_work_permits_updated_at ON work_permits (updated_at DESC);

-- 3. Partial index untuk token aktif yang belum dipakai (mempercepat verifikasi & reset password)
CREATE INDEX IF NOT EXISTS idx_email_tokens_active_hash ON email_tokens (token_hash, purpose) WHERE used_at IS NULL;
