-- Migrasi 003: Permit to Work (Izin Kerja Berisiko Tinggi)
CREATE TABLE IF NOT EXISTS work_permits (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    permit_code        VARCHAR(30) UNIQUE NOT NULL,
    title              VARCHAR(200) NOT NULL,
    category           VARCHAR(40) NOT NULL CHECK (category IN ('hot_work', 'working_at_height', 'confined_space', 'electrical_loto', 'excavation')),
    location           VARCHAR(150) NOT NULL,
    risk_level         VARCHAR(20) NOT NULL CHECK (risk_level IN ('medium', 'high', 'critical')),
    status             VARCHAR(30) NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'approved', 'rejected', 'closed')),
    valid_from         TIMESTAMPTZ NOT NULL,
    valid_until        TIMESTAMPTZ NOT NULL,
    requested_by       UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    approved_by        UUID REFERENCES users(id) ON DELETE RESTRICT,
    safety_precautions TEXT NOT NULL DEFAULT '',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_permit_validity CHECK (valid_until > valid_from)
);

CREATE INDEX IF NOT EXISTS idx_work_permits_status ON work_permits(status);
CREATE INDEX IF NOT EXISTS idx_work_permits_valid_until ON work_permits(valid_until);
CREATE SEQUENCE IF NOT EXISTS seq_permit_code START 100;

-- Seed 3 izin kerja awal
INSERT INTO work_permits (id, permit_code, title, category, location, risk_level, status, valid_from, valid_until, requested_by, approved_by, safety_precautions) VALUES
    ('66666666-6666-6666-6666-666666666601', 'PTW-2026-001', 'Pengelasan struktur rak lantai 2', 'hot_work', 'Workshop 1', 'high', 'approved', NOW() - INTERVAL '2 hours', NOW() + INTERVAL '10 hours', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111102', 'Siapkan 2 unit APAR CO2, fire blanket, dan fire watcher aktif selama pengelasan.'),
    ('66666666-6666-6666-6666-666666666602', 'PTW-2026-002', 'Isolasi & perbaikan panel distribusi utama', 'electrical_loto', 'Gudang B', 'critical', 'pending_approval', NOW() + INTERVAL '1 hour', NOW() + INTERVAL '8 hours', '11111111-1111-1111-1111-111111111103', NULL, 'Pasang gembok LOTO pribadi, verifikasi zero-voltage dengan multimeter terkalibrasi.'),
    ('66666666-6666-6666-6666-666666666603', 'PTW-2026-003', 'Pembersihan & inspeksi internal tangki kondensat', 'confined_space', 'Area Boiler', 'critical', 'closed', NOW() - INTERVAL '5 days', NOW() - INTERVAL '4 days', '11111111-1111-1111-1111-111111111104', '11111111-1111-1111-1111-111111111102', 'Uji kadar O2 (19.5-23.5%), pasang blower ventilasi kontinu, dan standby rescue harness.')
ON CONFLICT (id) DO NOTHING;

SELECT setval('seq_permit_code', GREATEST(100, (SELECT nextval('seq_permit_code'))));
