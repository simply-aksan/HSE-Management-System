-- Seed Data Awal untuk Development & Demo Lokal
-- Menggunakan UUID deterministik agar relasi mudah dipahami dan aman dijalankan ulang (ON CONFLICT DO NOTHING).

INSERT INTO users (id, name, email, password_hash, role, department) VALUES
    ('11111111-1111-1111-1111-111111111101', 'Pak Hendra', 'hendra.admin@hse-demo.local', 'demo-hash-not-for-prod', 'admin', 'Management'),
    ('11111111-1111-1111-1111-111111111102', 'Rudi Hartono', 'rudi.hse@hse-demo.local', 'demo-hash-not-for-prod', 'hse_officer', 'HSE'),
    ('11111111-1111-1111-1111-111111111103', 'Andi Wijaya', 'andi.spv@hse-demo.local', 'demo-hash-not-for-prod', 'supervisor', 'Warehouse'),
    ('11111111-1111-1111-1111-111111111104', 'Budi Santoso', 'budi.worker@hse-demo.local', 'demo-hash-not-for-prod', 'worker', 'Operations')
ON CONFLICT (id) DO NOTHING;

INSERT INTO safety_reports (id, report_code, type, title, description, location, severity, status, occurred_at, reported_by) VALUES
    ('22222222-2222-2222-2222-222222222201', 'HAZ-2026-001', 'hazard', 'Kabel panel listrik gudang B terkelupas', 'Ditemukan isolasi kabel utama dekat pintu keluar gudang B dalam kondisi terbuka.', 'Gudang B - Area Panel', 'high', 'action_required', NOW() - INTERVAL '4 hours', '11111111-1111-1111-1111-111111111104'),
    ('22222222-2222-2222-2222-222222222202', 'NM-2026-001', 'near_miss', 'Forklift hampir menabrak rak penyimpanan', 'Lantai licin karena tumpahan oli menyebabkan rem forklift selip di lorong 3.', 'Warehouse Lorong 3', 'medium', 'investigating', NOW() - INTERVAL '2 hours', '11111111-1111-1111-1111-111111111103')
ON CONFLICT (id) DO NOTHING;

INSERT INTO inspections (id, inspection_code, title, location, category, status, overall_result, inspector_id, inspected_at) VALUES
    ('33333333-3333-3333-3333-333333333301', 'INS-2026-001', 'Inspeksi APAR & Jalur Evakuasi Gudang B', 'Gudang B', 'fire_safety', 'completed', 'pass_with_findings', '11111111-1111-1111-1111-111111111102', NOW() - INTERVAL '6 hours')
ON CONFLICT (id) DO NOTHING;

INSERT INTO inspection_items (id, inspection_id, item_name, is_compliant, notes) VALUES
    ('44444444-4444-4444-4444-444444444401', '33333333-3333-3333-3333-333333333301', 'Tekanan jarum APAR di zona hijau', TRUE, 'Semua 4 unit tekanan normal'),
    ('44444444-4444-4444-4444-444444444402', '33333333-3333-3333-3333-333333333301', 'Pintu darurat bebas hambatan', FALSE, 'Ada palet kayu menghalangi akses keluar'),
    ('44444444-4444-4444-4444-444444444403', '33333333-3333-3333-3333-333333333301', 'Rambu jalur evakuasi terlihat jelas', TRUE, '')
ON CONFLICT (id) DO NOTHING;

INSERT INTO corrective_actions (id, action_code, title, description, source_type, safety_report_id, inspection_id, assigned_to, priority, status, due_date) VALUES
    ('55555555-5555-5555-5555-555555555501', 'CAPA-2026-001', 'Ganti isolasi kabel panel listrik Gudang B', 'Pasang pelindung kabel standar IP65 dan kunci pintu panel.', 'safety_report', '22222222-2222-2222-2222-222222222201', NULL, '11111111-1111-1111-1111-111111111103', 'high', 'in_progress', CURRENT_DATE + 3),
    ('55555555-5555-5555-5555-555555555502', 'CAPA-2026-002', 'Pindahkan palet kayu dari depan pintu darurat', 'Bersihkan area akses pintu darurat Gudang B dan beri garis kuning batas steril.', 'inspection', NULL, '33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111103', 'urgent', 'open', CURRENT_DATE + 1)
ON CONFLICT (id) DO NOTHING;
