# UI Consistency & Supporting HSE Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harmonize `/reports`, `/inspections`, and `/actions` with the Dashboard's Dark Forest + Rounded Light Canvas aesthetic, and add three supporting HSE modules: Team & Role Directory (`/team`), Permit to Work (`/permits`), and Audit Activity & Settings (`/settings`).

**Architecture:** Frontend shares reusable header, KPI strip (`#0B1A11` dark hero + white metric cards), and `#0D1A12` filter pill primitives across all routes while retaining the existing `lib/cache.ts` client cache. Backend extends the Repository-Handler pattern (`net/http` + `pgx/v5`) with `003_permits.sql` and user/activity endpoints while preserving the in-memory fallback for unit tests.

**Tech Stack:** Next.js 16.5 (App Router, TypeScript, Tailwind CSS v4, `@phosphor-icons/react`), Go 1.27 (`net/http`, `pgx/v5`), PostgreSQL 17.

**Spec:** User request (2026-12-05) — unify sub-page UI styling with `/` Dashboard and build supporting HSE features.

## Global Constraints

- Aesthetic: Dark Forest `#09130C` outer frame + `#F7F9F8` rounded canvas, `#0B1A11` dark hero KPI cards, `#DCE8DC` sage summary cards, `#0D1A12` primary buttons & filter pills, `border-slate-200/80 rounded-2xl` cards.
- Icons & Copy: Strictly use `@phosphor-icons/react`; zero emojis anywhere in UI or code.
- Numbers & Codes: Use `font-mono tabular-nums` for all metrics, document codes, and dates.
- Interactive Performance: Preserve `lib/cache.ts` synchronous cache initialization and `SlideOverDrawer` (no heavy `backdrop-blur` on full-screen overlays).
- Dual-Storage Parity: Every backend repository interface must keep both `Postgres*Repository` and `Memory*Repository` implementations passing `go test ./...`.

## Review Focus

- Creating a Permit to Work with invalid `risk_type` or `valid_until` earlier than `valid_from` -> API returns `400 Bad Request` with clear Indonesian validation message.
- Creating a Team User with a duplicate `email` -> PostgreSQL unique violation maps cleanly to `409 Conflict` instead of an opaque `500`.
- Updating a Permit status using an invalid transition or unknown ID -> API returns `400` or `404` and does not corrupt existing permit rows.
- Switching between `/`, `/reports`, `/inspections`, `/actions`, `/team`, `/permits`, and `/settings` with an empty or cold cache -> Pages render cleanly without React hydration mismatch (`new Date()` never called during render/prerender).
- Submitting a form while backend is offline -> Inline error shows inside the drawer and `ToastProvider` displays an error toast without clearing user input.

---

### Task 1: Unify Sub-Page Visual Language (`/reports`, `/inspections`, `/actions`)

**Files:**
- Create: `frontend/components/PageHeader.tsx`
- Create: `frontend/components/KpiStrip.tsx`
- Modify: `frontend/app/reports/page.tsx`
- Modify: `frontend/app/inspections/page.tsx`
- Modify: `frontend/app/actions/page.tsx`

**Interfaces:**
- Produces:
  - `PageHeader({ title, subtitle, actions }: { title: string; subtitle: string; actions?: ReactNode })`
  - `KpiStrip({ hero, cards }: { hero: KpiHeroProps; cards: KpiCardProps[] })`
- Consumes: `MiniBarSparkline` from `frontend/components/DashboardCharts.tsx`.

- [ ] **Step 1: Create `PageHeader` in `frontend/components/PageHeader.tsx`**

Export `PageHeader` matching the Dashboard header (`text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-900`, `text-xs text-slate-500 mt-0.5` subtitle, right-aligned `actions` slot with `no-print`).

- [ ] **Step 2: Create `KpiStrip` in `frontend/components/KpiStrip.tsx`**

Export `KpiStrip` rendering the 3-column strip (`grid-cols-1 md:grid-cols-3 gap-4`): slot 0 as `#0B1A11` dark hero card with radial emerald glow and `MiniBarSparkline`, slots 1–2 as crisp `rounded-2xl border border-slate-200/80 bg-white p-5` cards with `MiniBarSparkline`.

- [ ] **Step 3: Refactor `frontend/app/reports/page.tsx`, `inspections/page.tsx`, and `actions/page.tsx`**

Replace old headers with `PageHeader`, add a contextual 3-card `KpiStrip` at the top of each page (computed from live page data), update primary CTA buttons to `bg-[#0D1A12] hover:bg-[#14291C] text-white rounded-xl`, and style tabs/filter pills with `bg-[#0D1A12] text-white` active state and `border-slate-200/80 rounded-2xl` card borders.

- [ ] **Step 4: Run `npm run build` inside `frontend/`**

Run: `Set-Location "frontend"; npm run build`
Expected: `Compiled successfully`, TypeScript 0 errors, all routes static-rendered cleanly.

---

### Task 2: Backend — User Management (`POST`/`PATCH /api/users`) & Activity Feed (`GET /api/activity`)

**Files:**
- Create: `backend/internal/domain/activity.go`
- Modify: `backend/internal/domain/user.go`
- Modify: `backend/internal/repository/user_repo.go`
- Modify: `backend/internal/handler/user_handler.go`
- Create: `backend/internal/repository/activity_repo.go`
- Create: `backend/internal/handler/activity_handler.go`
- Modify: `backend/main.go`
- Create: `backend/internal/handler/user_activity_test.go`

**Interfaces:**
- Produces:
  - `domain.CreateUserInput` with `(in *CreateUserInput) Validate() error`
  - `domain.ActivityItem` (`id`, `entity_type`, `code`, `title`, `action`, `actor`, `timestamp`)
  - `repository.ErrEmailExists`
  - `UserRepository.Create(ctx, CreateUserInput) (domain.User, error)` and `UpdateRole(ctx, id, role, department string) (domain.User, error)`
  - `ActivityRepository.ListRecent(ctx, limit int) ([]domain.ActivityItem, error)`
- Consumes: `pgxpool.Pool` in `Postgres*Repository`, `writeJSON`/`writeError` in `internal/handler/response.go`.

- [ ] **Step 1: Write failing tests in `backend/internal/handler/user_activity_test.go`**

```go
func TestUserAndActivityEndpoints(t *testing.T) {
	// 1. POST /api/users with valid payload -> 201 Created
	// 2. POST /api/users with duplicate email -> 409 Conflict
	// 3. POST /api/users with invalid role -> 400 Bad Request
	// 4. PATCH /api/users/{id} updating role & department -> 200 OK
	// 5. GET /api/activity -> 200 OK with non-empty data slice
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `Set-Location "backend"; go test -v ./internal/handler -run TestUserAndActivityEndpoints`
Expected: FAIL (missing `CreateUserInput`, `NewActivityHandler`, `RegisterRoutes` methods).

- [ ] **Step 3: Implement `CreateUserInput.Validate()` and `UserRepository` mutations**

Update `domain/user.go` (roles: `admin`, `hse_officer`, `supervisor`, `worker`), implement `Create` & `UpdateRole` in `MemoryUserRepository` and `PostgresUserRepository` (mapping PostgreSQL SQLSTATE `23505` via `pgconn.PgError` to `ErrEmailExists`), and wire `POST /api/users` + `PATCH /api/users/{id}` in `user_handler.go`.

- [ ] **Step 4: Implement `ActivityItem`, `ActivityRepository`, and `ActivityHandler`**

Create `domain/activity.go`, `repository/activity_repo.go` (PostgreSQL `UNION ALL` across `safety_reports`, `inspections`, `corrective_actions` ordered by `updated_at DESC LIMIT $1`; Memory fallback aggregating from memory repos), `handler/activity_handler.go` (`GET /api/activity`), and register in `backend/main.go`.

- [ ] **Step 5: Run backend tests**

Run: `Set-Location "backend"; go test -v ./...`
Expected: PASS on all handler tests including `TestUserAndActivityEndpoints`.

---

### Task 3: Backend — Permit to Work (PTW) Module

**Files:**
- Create: `backend/migrations/003_permits.sql`
- Create: `backend/internal/domain/permit.go`
- Create: `backend/internal/repository/permit_repo.go`
- Create: `backend/internal/handler/permit_handler.go`
- Modify: `backend/main.go`
- Modify: `backend/internal/repository/activity_repo.go` (include `work_permits` events in `ListRecent`)
- Create: `backend/internal/handler/permit_handler_test.go`

**Interfaces:**
- Produces:
  - `domain.WorkPermit`, `domain.CreatePermitInput`, `domain.PermitStatus`, `domain.PermitCategory`
  - `repository.PermitRepository` (`Create`, `List`, `UpdateStatus`)
  - Routes: `GET /api/permits`, `POST /api/permits`, `PATCH /api/permits/{id}/status`
- Consumes: `users(id)` FK in PostgreSQL, `writeJSON`/`writeError` in `internal/handler/response.go`.

- [ ] **Step 1: Create `backend/migrations/003_permits.sql`**

Define `work_permits` table (`id UUID PK`, `permit_code VARCHAR(30) UNIQUE`, `title`, `category CHECK ('hot_work','working_at_height','confined_space','electrical_loto','excavation')`, `location`, `risk_level CHECK ('medium','high','critical')`, `status CHECK ('pending_approval','approved','rejected','closed')`, `valid_from TIMESTAMPTZ`, `valid_until TIMESTAMPTZ`, `requested_by UUID REFERENCES users(id)`, `approved_by UUID REFERENCES users(id)`, `safety_precautions TEXT`, `created_at`, `updated_at`), `seq_permit_code START 100`, and 3 realistic initial seed rows (`PTW-2026-001`..`003`).

- [ ] **Step 2: Write failing tests in `backend/internal/handler/permit_handler_test.go`**

```go
func TestPermitEndpoints(t *testing.T) {
	// 1. GET /api/permits -> 200 OK
	// 2. POST /api/permits with valid_until before valid_from -> 400 Bad Request
	// 3. POST /api/permits valid -> 201 Created with status "pending_approval"
	// 4. PATCH /api/permits/{id}/status to "approved" with approved_by -> 200 OK
	// 5. PATCH /api/permits/missing/status -> 404 Not Found
}
```

- [ ] **Step 3: Run test to verify it fails**

Run: `Set-Location "backend"; go test -v ./internal/handler -run TestPermitEndpoints`
Expected: FAIL (undefined `NewPermitHandler`, `NewMemoryPermitRepository`).

- [ ] **Step 4: Implement `domain/permit.go`, `repository/permit_repo.go`, `handler/permit_handler.go`, and wire in `main.go`**

Implement validation (`valid_until` must be after `valid_from`, valid `category` and `risk_level`), `MemoryPermitRepository`, `PostgresPermitRepository`, and HTTP handlers.

- [ ] **Step 5: Apply `003_permits.sql` to local PostgreSQL and run tests**

Run:
1. `& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h localhost -p 5432 -d hse_db -v ON_ERROR_STOP=1 -f "backend\migrations\003_permits.sql"`
2. `Set-Location "backend"; go build ./...; go test -v ./...`
Expected: Migration applies cleanly and all Go tests PASS.

---

### Task 4: Frontend — Team & Roles Directory (`/team`)

**Files:**
- Modify: `frontend/lib/types.ts`
- Modify: `frontend/lib/api.ts`
- Create: `frontend/app/team/page.tsx`

**Interfaces:**
- Produces: `createUser(input)`, `updateUserRole(id, role, department)` in `frontend/lib/api.ts`; `/team` route.
- Consumes: `PageHeader`, `KpiStrip`, `SlideOverDrawer`, `useToast`, `listUsers`, `listReports`, `listActions`.

- [ ] **Step 1: Add `CreateUserInput`, `WorkPermit`, `ActivityItem` types & API functions in `types.ts` and `api.ts`**

Add typed wrappers (`createUser`, `updateUserRole`, `listPermits`, `createPermit`, `updatePermitStatus`, `listActivity`) with `dedupedFetch` caching and cache invalidation.

- [ ] **Step 2: Implement `frontend/app/team/page.tsx`**

Build the Team & Roles page matching Dashboard styling:
- `PageHeader` (`Tim & Peran K3`) + `+ Tambah Anggota` `#0D1A12` button.
- `KpiStrip`: Dark hero card (`Total Personel Aktif`), White card (`HSE Officer & Supervisor`), White card (`Beban CAPA Aktif`).
- Role filter pills (`Semua`, `Admin`, `HSE Officer`, `Supervisor`, `Worker`) + clean member table showing initials badge, department, role badge, open CAPAs assigned, and reports submitted.
- `SlideOverDrawer` to add a new member (`POST /api/users`) and edit an existing member's role/department (`PATCH /api/users/{id}`).

---

### Task 5: Frontend — Permit to Work Page (`/permits`)

**Files:**
- Modify: `frontend/components/StatusBadge.tsx`
- Create: `frontend/app/permits/page.tsx`

**Interfaces:**
- Produces: `PermitStatusBadge`, `PermitCategoryBadge`, `PERMIT_CATEGORY_LABELS` in `StatusBadge.tsx`; `/permits` route.
- Consumes: `PageHeader`, `KpiStrip`, `SlideOverDrawer`, `downloadCSV`, `useToast`, `listPermits`, `createPermit`, `updatePermitStatus`, `listUsers`.

- [ ] **Step 1: Add Permit badges and category labels to `frontend/components/StatusBadge.tsx`**

Export `PermitStatusBadge` (`pending_approval`, `approved`, `rejected`, `closed`) and `PERMIT_CATEGORY_LABELS`.

- [ ] **Step 2: Implement `frontend/app/permits/page.tsx`**

Build the Permit to Work workflow page matching Dashboard styling:
- `PageHeader` (`Izin Kerja Risiko Tinggi (PTW)`) + `Export CSV` + `+ Ajukan Izin Kerja`.
- `KpiStrip`: Dark hero card (`Izin Kerja Aktif / Approved`), White card (`Menunggu Persetujuan`), White card (`Izin Selesai Ditutup`).
- Status filter tabs (`Semua`, `Menunggu Persetujuan`, `Disetujui`, `Ditolak`, `Ditutup`) + clean permit cards showing `permit_code`, validity window (`valid_from` -> `valid_until`), location, requester, and safety precautions.
- `SlideOverDrawer` detail view allowing an HSE Officer/Admin to **Setujui (Approve)**, **Tolak (Reject)**, or **Tutup Izin Kerja (Close)**, plus `SlideOverDrawer` creation form.

---

### Task 6: Frontend — Navigation, Audit Activity & Settings (`/settings`) + Full Verification

**Files:**
- Modify: `frontend/components/AppShell.tsx`
- Modify: `frontend/components/CommandPalette.tsx`
- Create: `frontend/app/settings/page.tsx`

**Interfaces:**
- Produces: `/settings` route; updated `NAV_ITEMS` (`Dashboard`, `Insiden & Hazard`, `Safety Inspection`, `Corrective Action`, `Izin Kerja (PTW)`, `Tim & Peran`) + bottom `Pengaturan & Audit` link matching reference sidebar layout.
- Consumes: `listActivity`, `getHealth`, `PageHeader`, `KpiStrip`.

- [ ] **Step 1: Implement `frontend/app/settings/page.tsx`**

Display:
- Workspace & SLA Configuration card (`Target Kepatuhan K3`, `Default Tenggat CAPA`, stored cleanly in `localStorage` via `useEffect`).
- Database & Supabase Migration Readiness panel (shows live `/health` storage mode + checklist of migrations `001_init.sql`, `002_seed.sql`, `003_permits.sql`).
- Live **Audit Activity Log** feed (`GET /api/activity`) showing latest system events across Reports, Inspections, CAPAs, and Permits.

- [ ] **Step 2: Wire `/team`, `/permits`, and `/settings` into `AppShell.tsx` and `CommandPalette.tsx`**

Add `Izin Kerja (PTW)` and `Tim & Peran` to `NAV_ITEMS`, add `Pengaturan` above `User Account` in the Dark Forest sidebar (matching the reference screenshot's `Settings` placement), and add Permit + Route items to `CommandPalette.tsx`.

- [ ] **Step 3: Full Verification**

Run:
1. `Set-Location "backend"; go build ./...; go test -v ./...`
2. `Set-Location "frontend"; npm run build`
Expected: All Go tests PASS and Next.js production build exits with code 0 across all 7 routes (`/`, `/reports`, `/inspections`, `/actions`, `/permits`, `/team`, `/settings`).
