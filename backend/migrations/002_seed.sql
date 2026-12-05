-- Seed Data Lengkap (8 Minggu Terakhir lintas 4 Area Kerja)
-- Menggunakan UUID deterministik agar aman dijalankan ulang (ON CONFLICT DO NOTHING).

INSERT INTO users (id, name, email, password_hash, role, department) VALUES
    ('11111111-1111-1111-1111-111111111101', 'Pak Hendra', 'hendra.admin@hse-demo.local', 'demo-hash-not-for-prod', 'admin', 'Management'),
    ('11111111-1111-1111-1111-111111111102', 'Rudi Hartono', 'rudi.hse@hse-demo.local', 'demo-hash-not-for-prod', 'hse_officer', 'HSE'),
    ('11111111-1111-1111-1111-111111111103', 'Andi Wijaya', 'andi.spv@hse-demo.local', 'demo-hash-not-for-prod', 'supervisor', 'Warehouse'),
    ('11111111-1111-1111-1111-111111111104', 'Budi Santoso', 'budi.worker@hse-demo.local', 'demo-hash-not-for-prod', 'worker', 'Operations')
ON CONFLICT (id) DO NOTHING;

-- Laporan Keselamatan lintas 8 minggu & 4 area (Gudang B, Workshop 1, Loading Dock, Area Boiler)
INSERT INTO safety_reports (id, report_code, type, title, description, location, severity, status, occurred_at, reported_by) VALUES
    ('22222222-2222-2222-2222-222222222201', 'HAZ-2026-001', 'hazard', 'Kabel panel listrik gudang B terkelupas', 'Ditemukan isolasi kabel utama dekat pintu keluar gudang B dalam kondisi terbuka.', 'Gudang B', 'high', 'action_required', NOW() - INTERVAL '4 hours', '11111111-1111-1111-1111-111111111104'),
    ('22222222-2222-2222-2222-222222222202', 'NM-2026-001', 'near_miss', 'Forklift hampir menabrak rak penyimpanan', 'Lantai licin karena tumpahan oli menyebabkan rem forklift selip di lorong 3.', 'Gudang B', 'medium', 'investigating', NOW() - INTERVAL '2 days', '11111111-1111-1111-1111-111111111103'),
    ('22222222-2222-2222-2222-222222222203', 'INC-2026-001', 'incident', 'Tangan operator tergores pelat besi tajam', 'Sarung tangan kerja robek saat memindahkan lembaran pelat di meja potong.', 'Workshop 1', 'medium', 'closed', NOW() - INTERVAL '48 days', '11111111-1111-1111-1111-111111111104'),
    ('22222222-2222-2222-2222-222222222204', 'HAZ-2026-002', 'hazard', 'Lampu penerangan jalur pejalan kaki redup', 'Dua lampu LED di koridor Loading Dock Gate 1 berkedip dan redup saat shift malam.', 'Loading Dock', 'low', 'closed', NOW() - INTERVAL '43 days', '11111111-1111-1111-1111-111111111103'),
    ('22222222-2222-2222-2222-222222222205', 'NM-2026-002', 'near_miss', 'Selang udara bertekanan terlepas dari coupler', 'Klem selang kompresor mengendur sehingga selang sempat mengibas di dekat pekerja.', 'Workshop 1', 'high', 'closed', NOW() - INTERVAL '36 days', '11111111-1111-1111-1111-111111111102'),
    ('22222222-2222-2222-2222-222222222206', 'HAZ-2026-003', 'hazard', 'Suhu permukaan pipa uap tanpa isolasi tinggi', 'Pelindung panas pada sambungan pipa sekunder area boiler terlepas.', 'Area Boiler', 'high', 'closed', NOW() - INTERVAL '30 days', '11111111-1111-1111-1111-111111111102'),
    ('22222222-2222-2222-2222-222222222207', 'INC-2026-002', 'incident', 'Pekerja terpeleset di ramp loading dock', 'Genangan air hujan di ramp menyebabkan pekerja terjatuh ringan pada lutut.', 'Loading Dock', 'medium', 'closed', NOW() - INTERVAL '24 days', '11111111-1111-1111-1111-111111111104'),
    ('22222222-2222-2222-2222-222222222208', 'HAZ-2026-004', 'hazard', 'Penumpukan palet melebihi batas tinggi rak', 'Tumpukan palet di zona C mencapai 4 tingkat tanpa pengikat plastik.', 'Gudang B', 'critical', 'open', NOW() - INTERVAL '18 days', '11111111-1111-1111-1111-111111111103'),
    ('22222222-2222-2222-2222-222222222209', 'NM-2026-003', 'near_miss', 'Baut pengunci roda troli material patah', 'Troli bermuatan 200 kg miring mendadak saat didorong menuju area perakitan.', 'Workshop 1', 'medium', 'closed', NOW() - INTERVAL '12 days', '11111111-1111-1111-1111-111111111104'),
    ('22222222-2222-2222-2222-222222222210', 'HAZ-2026-005', 'hazard', 'Sensor deteksi kebocoran gas perlu kalibrasi', 'Indikator kalibrasi di panel kontrol boiler sudah melewati batas tanggal bulanan.', 'Area Boiler', 'high', 'action_required', NOW() - INTERVAL '7 days', '11111111-1111-1111-1111-111111111102'),
    ('22222222-2222-2222-2222-222222222211', 'NM-2026-004', 'near_miss', 'Truk mundur terlalu dekat pembatas dermaga', 'Spotter tidak membawa senter sinyal saat truk kontainer masuk di malam hari.', 'Loading Dock', 'high', 'open', NOW() - INTERVAL '3 days', '11111111-1111-1111-1111-111111111103'),
    ('22222222-2222-2222-2222-222222222212', 'HAZ-2026-006', 'hazard', 'APAR di sudut timur tertutup kardus kemasan', 'Akses menuju APAR nomor 07 terhalang tumpukan karton pengiriman.', 'Gudang B', 'medium', 'open', NOW() - INTERVAL '1 day', '11111111-1111-1111-1111-111111111102')
ON CONFLICT (id) DO NOTHING;

-- 8 Sesi Inspeksi Mingguan (W1 sampai W8)
INSERT INTO inspections (id, inspection_code, title, location, category, status, overall_result, inspector_id, inspected_at) VALUES
    ('33333333-3333-3333-3333-333333333301', 'INS-2026-001', 'Inspeksi APAR & Jalur Evakuasi Gudang B', 'Gudang B', 'fire_safety', 'completed', 'pass_with_findings', '11111111-1111-1111-1111-111111111102', NOW() - INTERVAL '6 hours'),
    ('33333333-3333-3333-3333-333333333302', 'INS-2026-002', 'Audit Mingguan APD & Mesin Las', 'Workshop 1', 'ppe', 'completed', 'pass', '11111111-1111-1111-1111-111111111102', NOW() - INTERVAL '7 days'),
    ('33333333-3333-3333-3333-333333333303', 'INS-2026-003', 'Inspeksi Dermaga & Rambu Lalu Lintas Forklift', 'Loading Dock', 'housekeeping', 'completed', 'pass_with_findings', '11111111-1111-1111-1111-111111111103', NOW() - INTERVAL '14 days'),
    ('33333333-3333-3333-3333-333333333304', 'INS-2026-004', 'Pemeriksaan Panel Tekanan & Katup Boiler', 'Area Boiler', 'machinery', 'completed', 'pass', '11111111-1111-1111-1111-111111111102', NOW() - INTERVAL '21 days'),
    ('33333333-3333-3333-3333-333333333305', 'INS-2026-005', 'Audit Kelistrikan & Grounding Panel Utama', 'Gudang B', 'electrical', 'completed', 'fail', '11111111-1111-1111-1111-111111111102', NOW() - INTERVAL '28 days'),
    ('33333333-3333-3333-3333-333333333306', 'INS-2026-006', 'Inspeksi Kelengkapan APD Shift Pagi', 'Workshop 1', 'ppe', 'completed', 'pass', '11111111-1111-1111-1111-111111111103', NOW() - INTERVAL '35 days'),
    ('33333333-3333-3333-3333-333333333307', 'INS-2026-007', 'Pemeriksaan Kebersihan & Garis Batas Loading', 'Loading Dock', 'housekeeping', 'completed', 'pass_with_findings', '11111111-1111-1111-1111-111111111102', NOW() - INTERVAL '42 days'),
    ('33333333-3333-3333-3333-333333333308', 'INS-2026-008', 'Inspeksi Awal Sistem Proteksi Panas Boiler', 'Area Boiler', 'fire_safety', 'completed', 'pass_with_findings', '11111111-1111-1111-1111-111111111102', NOW() - INTERVAL '49 days')
ON CONFLICT (id) DO NOTHING;

-- Item Checklist untuk seluruh 8 sesi inspeksi
INSERT INTO inspection_items (id, inspection_id, item_name, is_compliant, notes) VALUES
    ('44444444-4444-4444-4444-444444444401', '33333333-3333-3333-3333-333333333301', 'Tekanan jarum APAR di zona hijau', TRUE, 'Semua 4 unit tekanan normal'),
    ('44444444-4444-4444-4444-444444444402', '33333333-3333-3333-3333-333333333301', 'Pintu darurat bebas hambatan', FALSE, 'Ada palet kayu menghalangi akses keluar'),
    ('44444444-4444-4444-4444-444444444403', '33333333-3333-3333-3333-333333333301', 'Rambu jalur evakuasi terlihat jelas', TRUE, ''),

    ('44444444-4444-4444-4444-444444444404', '33333333-3333-3333-3333-333333333302', 'Kacamata las dan kedok terpakai standar', TRUE, 'Seluruh operator patuh'),
    ('44444444-4444-4444-4444-444444444405', '33333333-3333-3333-3333-333333333302', 'Sarung tangan tahan panas kondisi layak', TRUE, 'Stok baru sudah terdistribusi'),
    ('44444444-4444-4444-4444-444444444406', '33333333-3333-3333-3333-333333333302', 'Ventilasi asap pengelasan aktif', TRUE, ''),

    ('44444444-4444-4444-4444-444444444407', '33333333-3333-3333-3333-333333333303', 'Garis kuning jalur forklift masih jelas', TRUE, ''),
    ('44444444-4444-4444-4444-444444444408', '33333333-3333-3333-3333-333333333303', 'Permukaan ramp kering & anti-slip', FALSE, 'Perlu penambahan karet anti-slip di sisi kiri'),
    ('44444444-4444-4444-4444-444444444409', '33333333-3333-3333-3333-333333333303', 'Wheel chock terpasang pada truk parkir', TRUE, ''),

    ('44444444-4444-4444-4444-444444444410', '33333333-3333-3333-3333-333333333304', 'Pressure gauge dalam batas aman (<= 8 bar)', TRUE, 'Stabil di 6.4 bar'),
    ('44444444-4444-4444-4444-444444444411', '33333333-3333-3333-3333-333333333304', 'Safety valve bebas korosi & kebocoran', TRUE, ''),
    ('44444444-4444-4444-4444-444444444412', '33333333-3333-3333-3333-333333333304', 'Log suhu harian terisi lengkap', TRUE, ''),

    ('44444444-4444-4444-4444-444444444413', '33333333-3333-3333-3333-333333333305', 'Pintu panel listrik terkunci rapat', FALSE, 'Kunci pengaman rusak'),
    ('44444444-4444-4444-4444-444444444414', '33333333-3333-3333-3333-333333333305', 'Kabel utama terisolasi sempurna', FALSE, 'Ditemukan bagian terkelupas'),
    ('44444444-4444-4444-4444-444444444415', '33333333-3333-3333-3333-333333333305', 'Label tegangan tinggi terpasang', TRUE, ''),

    ('44444444-4444-4444-4444-444444444416', '33333333-3333-3333-3333-333333333306', 'Sepatu safety digunakan seluruh personel', TRUE, ''),
    ('44444444-4444-4444-4444-444444444417', '33333333-3333-3333-3333-333333333306', 'Pelindung telinga tersedia di area gerinda', TRUE, ''),

    ('44444444-4444-4444-4444-444444444418', '33333333-3333-3333-3333-333333333307', 'Lampu sorot dermaga menyala normal', FALSE, '1 titik lampu mati'),
    ('44444444-4444-4444-4444-444444444419', '33333333-3333-3333-3333-333333333307', 'Area bebas ceceran oli & sampah kemasan', TRUE, ''),

    ('44444444-4444-4444-4444-444444444420', '33333333-3333-3333-3333-333333333308', 'Isolasi panas pipa uap terpasang utuh', FALSE, 'Bagian siku pipa butuh jaket isolasi baru'),
    ('44444444-4444-4444-4444-444444444421', '33333333-3333-3333-3333-333333333308', 'Alat pemadam CO2 siap pakai', TRUE, '')
ON CONFLICT (id) DO NOTHING;

-- Corrective Actions (CAPA) lengkap lintas status
INSERT INTO corrective_actions (id, action_code, title, description, source_type, safety_report_id, inspection_id, assigned_to, priority, status, due_date, completed_at, verification_notes) VALUES
    ('55555555-5555-5555-5555-555555555501', 'CAPA-2026-001', 'Ganti isolasi kabel panel listrik Gudang B', 'Pasang pelindung kabel standar IP65 dan kunci pintu panel.', 'safety_report', '22222222-2222-2222-2222-222222222201', NULL, '11111111-1111-1111-1111-111111111103', 'high', 'in_progress', CURRENT_DATE + 2, NULL, ''),
    ('55555555-5555-5555-5555-555555555502', 'CAPA-2026-002', 'Pindahkan palet kayu dari depan pintu darurat', 'Bersihkan area akses pintu darurat Gudang B dan beri garis kuning batas steril.', 'inspection', NULL, '33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111103', 'urgent', 'open', CURRENT_DATE + 1, NULL, ''),
    ('55555555-5555-5555-5555-555555555503', 'CAPA-2026-003', 'Pengadaan sarung tangan tahan potong Level 5', 'Ganti seluruh sarung tangan kerja di lini pemotongan Workshop 1.', 'safety_report', '22222222-2222-2222-2222-222222222203', NULL, '11111111-1111-1111-1111-111111111102', 'medium', 'closed', CURRENT_DATE - 35, NOW() - INTERVAL '34 days', 'Seluruh operator Workshop 1 telah menerima sarung tangan baru.'),
    ('55555555-5555-5555-5555-555555555504', 'CAPA-2026-004', 'Ganti 2 unit lampu LED koridor Loading Dock', 'Pemasangan lampu LED 50W tahan cuaca di jalur pejalan kaki.', 'safety_report', '22222222-2222-2222-2222-222222222204', NULL, '11111111-1111-1111-1111-111111111103', 'low', 'closed', CURRENT_DATE - 30, NOW() - INTERVAL '29 days', 'Pencahayaan kembali >150 lux sesuai standar K3.'),
    ('55555555-5555-5555-5555-555555555505', 'CAPA-2026-005', 'Pasang safety whip-check pada selang kompresor', 'Tambahkan kawat pengaman anti-lepas di semua titik sambungan udara bertekanan.', 'safety_report', '22222222-2222-2222-2222-222222222205', NULL, '11111111-1111-1111-1111-111111111102', 'high', 'closed', CURRENT_DATE - 22, NOW() - INTERVAL '20 days', 'Sudah terpasang di 6 jalur kompresor dan diuji tekan.'),
    ('55555555-5555-5555-5555-555555555506', 'CAPA-2026-006', 'Pasang jaket isolasi panas pipa uap Boiler', 'Pasang jaket isolasi fiberglass baru + rambu suhu tinggi.', 'inspection', NULL, '33333333-3333-3333-3333-333333333308', '11111111-1111-1111-1111-111111111102', 'high', 'closed', CURRENT_DATE - 18, NOW() - INTERVAL '16 days', 'Suhu permukaan luar turun ke <45C.'),
    ('55555555-5555-5555-5555-555555555507', 'CAPA-2026-007', 'Pemasangan karet anti-slip di ramp Loading Dock', 'Tempelkan strip anti-slip sepanjang sisi kiri dan kanan ramp truk.', 'inspection', NULL, '33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111103', 'high', 'pending_verification', CURRENT_DATE + 1, NULL, 'Strip terpasang, menunggu verifikasi lapangan HSE Officer.'),
    ('55555555-5555-5555-5555-555555555508', 'CAPA-2026-008', 'Kalibrasi sensor deteksi gas Area Boiler', 'Jadwalkan teknisi vendor untuk kalibrasi ulang sensor gas & sertifikat.', 'safety_report', '22222222-2222-2222-2222-222222222210', NULL, '11111111-1111-1111-1111-111111111102', 'urgent', 'in_progress', CURRENT_DATE + 2, NULL, ''),
    ('55555555-5555-5555-5555-555555555509', 'CAPA-2026-009', 'Turunkan tumpukan palet Zona C ke maksimal 3 tingkat', 'Atur ulang layout penyimpanan Zona C dan beri garis batas tinggi maksimal.', 'safety_report', '22222222-2222-2222-2222-222222222208', NULL, '11111111-1111-1111-1111-111111111103', 'urgent', 'open', CURRENT_DATE - 1, NULL, '')
ON CONFLICT (id) DO NOTHING;

-- Pastikan sequence kode dokumen tetap berada di atas kode seed
SELECT setval('seq_report_code', GREATEST(100, (SELECT nextval('seq_report_code'))));
SELECT setval('seq_inspection_code', GREATEST(100, (SELECT nextval('seq_inspection_code'))));
SELECT setval('seq_action_code', GREATEST(100, (SELECT nextval('seq_action_code'))));
