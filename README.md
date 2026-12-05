# HSE Management System

Health, Safety, and Environment (HSE) Management System terdiri dari backend REST API (Go + PostgreSQL) dan frontend web app (Next.js + React + Tailwind CSS).

## Struktur Project

```text
.
├── backend/    # Go REST API, domain logic, repository, dan SQL migrations
└── frontend/   # Next.js App Router web application
```

## Tech Stack

- **Backend:** Go (`hse-backend`), PostgreSQL (`pgx/v5`)
- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Phosphor Icons

## Menjalankan Secara Lokal

### 1. Backend

```powershell
cd backend
cp .env.example .env
# Sesuaikan konfigurasi database di .env, lalu jalankan migrasi di backend/migrations/
go run .
```

### 2. Frontend

```powershell
cd frontend
npm install
npm run dev
```
