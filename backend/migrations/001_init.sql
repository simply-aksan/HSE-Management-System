-- Migrasi Awal: Skema Database HSE & Safety Management System
-- Kompatibel penuh dengan PostgreSQL lokal (v13+) maupun Supabase saat migrasi nanti.

-- 1. Tabel Pengguna (Pekerja, Supervisor, HSE Officer, Admin)
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(180) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role          VARCHAR(30) NOT NULL CHECK (role IN ('admin', 'hse_officer', 'supervisor', 'worker')),
    department    VARCHAR(100) NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Laporan Keselamatan (Incident, Near-Miss, Hazard Identification)
CREATE TABLE IF NOT EXISTS safety_reports (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_code VARCHAR(30) UNIQUE NOT NULL, -- Contoh: INC-2026-001, NM-2026-004, HAZ-2026-012
    type        VARCHAR(20) NOT NULL CHECK (type IN ('incident', 'near_miss', 'hazard')),
    title       VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    location    VARCHAR(150) NOT NULL,
    severity    VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    status      VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'action_required', 'closed')),
    occurred_at TIMESTAMPTZ NOT NULL,
    reported_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Inspeksi Keselamatan (Header Inspeksi Rutin)
CREATE TABLE IF NOT EXISTS inspections (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inspection_code VARCHAR(30) UNIQUE NOT NULL, -- Contoh: INS-2026-001
    title           VARCHAR(200) NOT NULL,
    location        VARCHAR(150) NOT NULL,
    category        VARCHAR(50) NOT NULL CHECK (category IN ('fire_safety', 'ppe', 'machinery', 'housekeeping', 'electrical', 'other')),
    status          VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed')),
    overall_result  VARCHAR(30) CHECK (overall_result IN ('pass', 'pass_with_findings', 'fail')),
    inspector_id    UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    inspected_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Item Checklist Inspeksi (Detail per titik pemeriksaan)
CREATE TABLE IF NOT EXISTS inspection_items (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inspection_id UUID NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
    item_name     VARCHAR(200) NOT NULL,
    is_compliant  BOOLEAN NOT NULL DEFAULT TRUE,
    notes         TEXT NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabel Corrective Action Tracking (CAPA / Tindak Lanjut Perbaikan)
CREATE TABLE IF NOT EXISTS corrective_actions (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action_code        VARCHAR(30) UNIQUE NOT NULL, -- Contoh: CAPA-2026-001
    title              VARCHAR(200) NOT NULL,
    description        TEXT NOT NULL DEFAULT '',
    source_type        VARCHAR(20) NOT NULL CHECK (source_type IN ('safety_report', 'inspection')),
    safety_report_id   UUID REFERENCES safety_reports(id) ON DELETE CASCADE,
    inspection_id      UUID REFERENCES inspections(id) ON DELETE CASCADE,
    assigned_to        UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    priority           VARCHAR(20) NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    status             VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'pending_verification', 'closed')),
    due_date           DATE NOT NULL,
    completed_at       TIMESTAMPTZ,
    verification_notes TEXT NOT NULL DEFAULT '',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Memastikan setiap corrective action berasal dari tepat 1 sumber (report ATAU inspection)
    CONSTRAINT chk_corrective_action_source CHECK (
        (source_type = 'safety_report' AND safety_report_id IS NOT NULL AND inspection_id IS NULL) OR
        (source_type = 'inspection'    AND inspection_id IS NOT NULL AND safety_report_id IS NULL)
    )
);

-- Index untuk mempercepat query filter dan dashboard
CREATE INDEX IF NOT EXISTS idx_safety_reports_type_status ON safety_reports(type, status);
CREATE INDEX IF NOT EXISTS idx_safety_reports_occurred_at ON safety_reports(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_inspections_status ON inspections(status);
CREATE INDEX IF NOT EXISTS idx_inspection_items_inspection_id ON inspection_items(inspection_id);
CREATE INDEX IF NOT EXISTS idx_corrective_actions_status_due ON corrective_actions(status, due_date);
CREATE INDEX IF NOT EXISTS idx_corrective_actions_assigned_to ON corrective_actions(assigned_to);

-- Sequence untuk menghasilkan nomor kode dokumen yang unik & aman saat request bersamaan
CREATE SEQUENCE IF NOT EXISTS seq_report_code START 100;
CREATE SEQUENCE IF NOT EXISTS seq_inspection_code START 100;
CREATE SEQUENCE IF NOT EXISTS seq_action_code START 100;
