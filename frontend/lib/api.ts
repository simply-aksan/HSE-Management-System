import { dedupedFetch, getCached, invalidateCache, setCached } from "./cache";
import type {
  ActionPriority,
  ActionStatus,
  ActivityItem,
  CorrectiveAction,
  CreateActionInput,
  CreateInspectionInput,
  CreatePermitInput,
  CreateReportInput,
  CreateUserInput,
  DashboardSummary,
  HealthStatus,
  Inspection,
  InspectionCategory,
  PermitCategory,
  PermitStatus,
  ReportStatus,
  ReportType,
  SafetyReport,
  User,
  UserRole,
  WorkPermit,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error || `Request gagal (${res.status})`);
  }
  return body as T;
}

export function reportCacheKey(filters?: {
  type?: ReportType | "";
  status?: ReportStatus | "";
}): string {
  return `reports:${filters?.type ?? ""}:${filters?.status ?? ""}`;
}

export function inspectionCacheKey(filters?: {
  category?: InspectionCategory | "";
}): string {
  return `inspections:${filters?.category ?? ""}`;
}

export function actionCacheKey(filters?: {
  status?: ActionStatus | "";
  priority?: ActionPriority | "";
}): string {
  return `actions:${filters?.status ?? ""}:${filters?.priority ?? ""}`;
}

export function permitCacheKey(filters?: {
  status?: PermitStatus | "";
  category?: PermitCategory | "";
}): string {
  return `permits:${filters?.status ?? ""}:${filters?.category ?? ""}`;
}

export async function getHealth(): Promise<HealthStatus> {
  return request<HealthStatus>("/health");
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return dedupedFetch("dashboard", async () => {
    const res = await request<{ data: DashboardSummary }>(
      "/api/dashboard/summary"
    );
    return res.data;
  });
}

export async function listUsers(): Promise<User[]> {
  const cached = getCached<User[]>("users");
  if (cached && cached.length > 0) {
    return cached;
  }
  return dedupedFetch("users", async () => {
    const res = await request<{ data: User[] }>("/api/users");
    return res.data;
  });
}

export async function createUser(input: CreateUserInput): Promise<User> {
  const res = await request<{ data: User }>("/api/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
  invalidateCache("users");
  return res.data;
}

export async function updateUserRole(
  id: string,
  role: UserRole,
  department: string
): Promise<User> {
  const res = await request<{ data: User }>(`/api/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ role, department }),
  });
  invalidateCache("users");
  return res.data;
}

export async function listPermits(filters?: {
  status?: PermitStatus | "";
  category?: PermitCategory | "";
}): Promise<WorkPermit[]> {
  const key = permitCacheKey(filters);
  return dedupedFetch(key, async () => {
    const params = new URLSearchParams();
    if (filters?.status) params.set("status", filters.status);
    if (filters?.category) params.set("category", filters.category);
    const qs = params.toString();
    const res = await request<{ data: WorkPermit[] }>(
      `/api/permits${qs ? `?${qs}` : ""}`
    );
    return res.data;
  });
}

export async function createPermit(
  input: CreatePermitInput
): Promise<WorkPermit> {
  const res = await request<{ data: WorkPermit }>("/api/permits", {
    method: "POST",
    body: JSON.stringify(input),
  });
  invalidateCache("permits:", "activity");
  return res.data;
}

export async function updatePermitStatus(
  id: string,
  status: PermitStatus,
  approvedBy?: string
): Promise<WorkPermit> {
  const res = await request<{ data: WorkPermit }>(`/api/permits/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({
      status,
      ...(approvedBy ? { approved_by: approvedBy } : {}),
    }),
  });
  const existing = getCached<WorkPermit[]>("permits::");
  if (existing) {
    setCached(
      "permits::",
      existing.map((p) => (p.id === id ? res.data : p))
    );
  }
  invalidateCache("activity");
  return res.data;
}

export async function listActivity(): Promise<ActivityItem[]> {
  return dedupedFetch("activity", async () => {
    const res = await request<{ data: ActivityItem[] }>("/api/activity");
    return res.data;
  });
}

export async function listReports(filters?: {
  type?: ReportType | "";
  status?: ReportStatus | "";
}): Promise<SafetyReport[]> {
  const key = reportCacheKey(filters);
  return dedupedFetch(key, async () => {
    const params = new URLSearchParams();
    if (filters?.type) params.set("type", filters.type);
    if (filters?.status) params.set("status", filters.status);
    const qs = params.toString();
    const res = await request<{ data: SafetyReport[] }>(
      `/api/reports${qs ? `?${qs}` : ""}`
    );
    return res.data;
  });
}

export async function createReport(
  input: CreateReportInput
): Promise<SafetyReport> {
  const res = await request<{ data: SafetyReport }>("/api/reports", {
    method: "POST",
    body: JSON.stringify(input),
  });
  invalidateCache("reports:", "dashboard");
  return res.data;
}

export async function updateReportStatus(
  id: string,
  status: ReportStatus
): Promise<SafetyReport> {
  const res = await request<{ data: SafetyReport }>(
    `/api/reports/${id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
  const existing = getCached<SafetyReport[]>("reports::");
  if (existing) {
    setCached(
      "reports::",
      existing.map((r) => (r.id === id ? res.data : r))
    );
  }
  invalidateCache("dashboard");
  return res.data;
}

export async function listInspections(filters?: {
  category?: InspectionCategory | "";
}): Promise<Inspection[]> {
  const key = inspectionCacheKey(filters);
  return dedupedFetch(key, async () => {
    const params = new URLSearchParams();
    if (filters?.category) params.set("category", filters.category);
    const qs = params.toString();
    const res = await request<{ data: Inspection[] }>(
      `/api/inspections${qs ? `?${qs}` : ""}`
    );
    return res.data;
  });
}

export async function createInspection(
  input: CreateInspectionInput
): Promise<Inspection> {
  const res = await request<{ data: Inspection }>("/api/inspections", {
    method: "POST",
    body: JSON.stringify(input),
  });
  invalidateCache("inspections:", "dashboard");
  return res.data;
}

export async function listActions(filters?: {
  status?: ActionStatus | "";
  priority?: ActionPriority | "";
}): Promise<CorrectiveAction[]> {
  const key = actionCacheKey(filters);
  return dedupedFetch(key, async () => {
    const params = new URLSearchParams();
    if (filters?.status) params.set("status", filters.status);
    if (filters?.priority) params.set("priority", filters.priority);
    const qs = params.toString();
    const res = await request<{ data: CorrectiveAction[] }>(
      `/api/actions${qs ? `?${qs}` : ""}`
    );
    return res.data;
  });
}

export async function createAction(
  input: CreateActionInput
): Promise<CorrectiveAction> {
  const res = await request<{ data: CorrectiveAction }>("/api/actions", {
    method: "POST",
    body: JSON.stringify(input),
  });
  invalidateCache("actions:", "dashboard");
  return res.data;
}

export async function updateActionStatus(
  id: string,
  status: ActionStatus,
  verificationNotes: string
): Promise<CorrectiveAction> {
  const res = await request<{ data: CorrectiveAction }>(
    `/api/actions/${id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({
        status,
        verification_notes: verificationNotes,
      }),
    }
  );
  const existing = getCached<CorrectiveAction[]>("actions::");
  if (existing) {
    setCached(
      "actions::",
      existing.map((a) => (a.id === id ? res.data : a))
    );
  }
  invalidateCache("dashboard");
  return res.data;
}

// Memuat data inti di background setelah aplikasi terbuka agar pindah tab langsung instan
export function prefetchCoreHSEData(): void {
  void Promise.allSettled([
    listUsers(),
    getDashboardSummary(),
    listReports(),
    listInspections(),
    listActions(),
    listPermits(),
  ]);
}
