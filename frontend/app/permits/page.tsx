"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle,
  DownloadSimple,
  FileLock,
  Plus,
  XCircle,
} from "@phosphor-icons/react";
import {
  createPermit,
  listPermits,
  listUsers,
  permitCacheKey,
  updatePermitStatus,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import { downloadCSV } from "@/lib/export";
import type {
  PermitCategory,
  PermitRiskLevel,
  PermitStatus,
  User,
  WorkPermit,
} from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { KpiStrip } from "@/components/KpiStrip";
import { PageHeader } from "@/components/PageHeader";
import { SlideOverDrawer } from "@/components/SlideOverDrawer";
import {
  PERMIT_CATEGORY_LABELS,
  PermitRiskBadge,
  PermitStatusBadge,
  formatDateTimeID,
} from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";

const STATUS_TABS: { value: PermitStatus | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "pending_approval", label: "Menunggu Persetujuan" },
  { value: "approved", label: "Disetujui" },
  { value: "closed", label: "Ditutup" },
  { value: "rejected", label: "Ditolak" },
];

export default function PermitsPage() {
  const { showToast } = useToast();
  const { hasRole } = useAuth();
  const canRequestPermit = hasRole("admin", "hse_officer", "supervisor");
  const canApprovePermit = hasRole("admin", "hse_officer");
  const [statusFilter, setStatusFilter] = useState<PermitStatus | "">("");

  const [permits, setPermits] = useState<WorkPermit[]>(
    () => getCached<WorkPermit[]>(permitCacheKey()) ?? []
  );
  const [users, setUsers] = useState<User[]>(
    () => getCached<User[]>("users") ?? []
  );
  const [loading, setLoading] = useState(
    () => getCached<WorkPermit[]>(permitCacheKey()) === undefined
  );
  const [error, setError] = useState<string | null>(null);

  // Detail & Approval Drawer
  const [selectedPermit, setSelectedPermit] = useState<WorkPermit | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  // Create Drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PermitCategory>("hot_work");
  const [location, setLocation] = useState("Workshop 1");
  const [riskLevel, setRiskLevel] = useState<PermitRiskLevel>("high");
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [requestedBy, setRequestedBy] = useState("");
  const [safetyPrecautions, setSafetyPrecautions] = useState("");

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const now = new Date();
      const toLocalInput = (d: Date) =>
        new Date(d.getTime() - d.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16);
      const end = new Date(now.getTime() + 8 * 60 * 60 * 1000);
      setValidFrom(toLocalInput(now));
      setValidUntil(toLocalInput(end));

      const params = new URLSearchParams(window.location.search);
      if (params.get("new") === "1") setCreateOpen(true);
      const f = params.get("focus");
      if (f) setFocusId(f);
    });
    return () => {
      active = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [ptwList, usrList] = await Promise.all([
        listPermits({ status: statusFilter }),
        listUsers(),
      ]);
      setError(null);
      setPermits(ptwList);
      setUsers(usrList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat daftar izin kerja"
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    void Promise.all([listPermits({ status: statusFilter }), listUsers()])
      .then(([ptwList, usrList]) => {
        if (!active) return;
        setError(null);
        setPermits(ptwList);
        setUsers(usrList);
        if (focusId) {
          const found = ptwList.find((p) => p.id === focusId);
          if (found) {
            setSelectedPermit(found);
            setFocusId(null);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Gagal memuat daftar izin kerja"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, focusId]);

  const effectiveRequestedBy =
    requestedBy ||
    users.find((u) => u.role === "supervisor")?.id ||
    users[0]?.id ||
    "";

  const userMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const u of users) m[u.id] = u.name;
    return m;
  }, [users]);

  const defaultApproverId = useMemo(() => {
    const officer = users.find(
      (u) => u.role === "hse_officer" || u.role === "admin"
    );
    return officer?.id || users[0]?.id;
  }, [users]);

  const activeApproved = permits.filter((p) => p.status === "approved").length;
  const pendingCount = permits.filter(
    (p) => p.status === "pending_approval"
  ).length;
  const closedCount = permits.filter((p) => p.status === "closed").length;

  const handleStatusUpdate = async (id: string, status: PermitStatus) => {
    setUpdatingId(id);
    try {
      const updated = await updatePermitStatus(
        id,
        status,
        status === "approved" || status === "rejected"
          ? defaultApproverId
          : undefined
      );
      setPermits((prev) => prev.map((p) => (p.id === id ? updated : p)));
      setSelectedPermit(updated);
      showToast("Status Izin Kerja diperbarui", {
        description: `${updated.permit_code} → ${status}`,
      });
    } catch (err) {
      showToast("Gagal memperbarui izin kerja", {
        description:
          err instanceof Error ? err.message : "Terjadi kesalahan server",
        variant: "error",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !location.trim() || !validFrom || !validUntil) {
      setFormError("Judul, lokasi, dan rentang waktu izin wajib diisi.");
      return;
    }

    const fromISO = new Date(validFrom).toISOString();
    const untilISO = new Date(validUntil).toISOString();
    if (untilISO <= fromISO) {
      setFormError("Waktu selesai harus lebih akhir dari waktu mulai.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPermit({
        title: title.trim(),
        category,
        location: location.trim(),
        risk_level: riskLevel,
        valid_from: fromISO,
        valid_until: untilISO,
        requested_by: effectiveRequestedBy,
        safety_precautions: safetyPrecautions.trim(),
      });
      setTitle("");
      setSafetyPrecautions("");
      setCreateOpen(false);
      await loadData();
      showToast("Pengajuan Izin Kerja tersimpan", {
        description: `${created.permit_code} menunggu persetujuan HSE Officer`,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal mengajukan izin kerja"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      `safetix-permits-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Kode",
        "Judul Pekerjaan",
        "Kategori",
        "Lokasi",
        "Risiko",
        "Status",
        "Mulai",
        "Berakhir",
        "Pemohon",
      ],
      permits.map((p) => [
        p.permit_code,
        p.title,
        PERMIT_CATEGORY_LABELS[p.category],
        p.location,
        p.risk_level,
        p.status,
        p.valid_from,
        p.valid_until,
        userMap[p.requested_by] || p.requested_by,
      ])
    );
    showToast("CSV Izin Kerja diunduh", { variant: "info" });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Izin Kerja (PTW)"
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={permits.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(11,25,16,0.05)] hover:border-line-strong hover:bg-white active:scale-[0.98] disabled:opacity-40 transition"
            >
              <DownloadSimple size={15} />
              <span>Export CSV</span>
            </button>
            {canRequestPermit && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D1A12] px-4 py-2 text-xs font-medium text-white hover:bg-[#14291C] active:scale-[0.98] transition shadow-sm"
              >
                <Plus size={14} weight="bold" />
                <span>Ajukan Izin Kerja</span>
              </button>
            )}
          </>
        }
      />

      <KpiStrip
        hero={{
          label: "Izin Kerja Aktif Berjalan",
          value: activeApproved,
          suffix: "aktif",
          delta: (
            <>
              <ArrowUpRight size={13} weight="bold" />
              <span>Terverifikasi pengawas K3</span>
            </>
          ),
          bars: [48, 60, 74, 65, 84],
        }}
        cards={[
          {
            label: "Menunggu Persetujuan",
            value: pendingCount,
            suffix: "antrean",
            deltaTone: pendingCount > 0 ? "negative" : "positive",
            delta: (
              <>
                <ArrowDownRight size={13} weight="bold" />
                <span>Butuh review HSE Officer</span>
              </>
            ),
            bars: [76, 52, 64, 48, 70],
            variant: "coral",
          },
          {
            label: "Izin Selesai Ditutup",
            value: closedCount,
            suffix: "arsip",
            deltaTone: "positive",
            delta: <span>Pekerjaan tuntas aman</span>,
            bars: [38, 56, 70, 62, 86],
            variant: "mixed",
          },
        ]}
      />

      {/* Status Filter Tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-line bg-recessed p-1">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-[#0D1A12] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-line bg-card"
            />
          ))}
        </div>
      ) : permits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-card p-12 text-center">
          <FileLock size={32} className="mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Belum ada izin kerja pada filter ini
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {permits.map((ptw) => (
            <article
              key={ptw.id}
              onClick={() => setSelectedPermit(ptw)}
              className="cursor-pointer rounded-2xl border border-line bg-card p-5 shadow-[0_1px_3px_rgba(11,25,16,0.06)] transition hover:border-emerald-700/50 hover:shadow-md"
            >
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {ptw.permit_code}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {PERMIT_CATEGORY_LABELS[ptw.category]}
                    </span>
                    <PermitRiskBadge risk={ptw.risk_level} />
                    <PermitStatusBadge status={ptw.status} />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {ptw.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {ptw.location} ·{" "}
                    {userMap[ptw.requested_by] || ptw.requested_by} ·{" "}
                    <span className="font-mono">
                      {formatDateTimeID(ptw.valid_from)} →{" "}
                      {formatDateTimeID(ptw.valid_until)}
                    </span>
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Drawer Persetujuan & Detail Izin Kerja */}
      <SlideOverDrawer
        open={selectedPermit !== null}
        onClose={() => setSelectedPermit(null)}
        subtitle={selectedPermit?.permit_code}
        title={selectedPermit?.title || ""}
        badge={
          selectedPermit && (
            <>
              <PermitRiskBadge risk={selectedPermit.risk_level} />
              <PermitStatusBadge status={selectedPermit.status} />
            </>
          )
        }
      >
        {selectedPermit && (
          <div className="space-y-6">
            <div className="rounded-xl border border-line bg-recessed/55 p-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Kategori</span>
                <span className="font-medium text-slate-900">
                  {PERMIT_CATEGORY_LABELS[selectedPermit.category]}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Lokasi</span>
                <span className="font-medium text-slate-900">
                  {selectedPermit.location}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Mulai Berlaku</span>
                <span className="font-mono text-slate-900">
                  {formatDateTimeID(selectedPermit.valid_from)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Berakhir</span>
                <span className="font-mono text-slate-900">
                  {formatDateTimeID(selectedPermit.valid_until)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Pemohon</span>
                <span className="font-medium text-slate-900">
                  {userMap[selectedPermit.requested_by] ||
                    selectedPermit.requested_by}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Penyetuju</span>
                <span className="font-medium text-slate-900">
                  {selectedPermit.approved_by
                    ? userMap[selectedPermit.approved_by] ||
                      selectedPermit.approved_by
                    : "Belum diproses"}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Persyaratan Pengamanan (Safety Precautions)
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed rounded-xl border border-line bg-white p-4">
                {selectedPermit.safety_precautions ||
                  "Tidak ada catatan pengamanan tambahan."}
              </p>
            </div>

            <div className="pt-4 border-t border-line space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Keputusan & Siklus Izin Kerja
              </p>
              {!canApprovePermit ? (
                <p className="rounded-xl border border-line bg-recessed/55 p-3 text-xs text-slate-600">
                  Hanya <strong>HSE Officer</strong> atau <strong>Admin</strong>{" "}
                  yang memiliki otoritas menyetujui, menolak, atau menutup Izin
                  Kerja.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {selectedPermit.status === "pending_approval" && (
                    <>
                      <button
                        type="button"
                        disabled={updatingId === selectedPermit.id}
                        onClick={() =>
                          void handleStatusUpdate(selectedPermit.id, "approved")
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-50"
                      >
                        <CheckCircle size={16} weight="bold" />
                        <span>Setujui Izin Kerja</span>
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === selectedPermit.id}
                        onClick={() =>
                          void handleStatusUpdate(selectedPermit.id, "rejected")
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-800 hover:bg-rose-100 active:scale-[0.98] disabled:opacity-50"
                      >
                        <XCircle size={16} weight="bold" />
                        <span>Tolak Pengajuan</span>
                      </button>
                    </>
                  )}

                  {selectedPermit.status === "approved" && (
                    <button
                      type="button"
                      disabled={updatingId === selectedPermit.id}
                      onClick={() =>
                        void handleStatusUpdate(selectedPermit.id, "closed")
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D1A12] px-4 py-2 text-xs font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
                    >
                      <CheckCircle size={16} weight="bold" />
                      <span>Tutup Izin (Pekerjaan Selesai)</span>
                    </button>
                  )}

                  {(selectedPermit.status === "closed" ||
                    selectedPermit.status === "rejected") && (
                    <p className="text-xs text-slate-500">
                      Izin kerja ini sudah berstatus final (
                      {selectedPermit.status}).
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Drawer Ajukan Izin Kerja Baru */}
      <SlideOverDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        subtitle="PERMIT TO WORK"
        title="Ajukan Izin Kerja Berisiko Tinggi"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {formError}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Nama Pekerjaan
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Pengelasan pipa chiller atap gedung"
              className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Kategori Pekerjaan
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PermitCategory)}
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {Object.entries(PERMIT_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Tingkat Risiko
              </label>
              <select
                value={riskLevel}
                onChange={(e) =>
                  setRiskLevel(e.target.value as PermitRiskLevel)
                }
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="medium">Medium Risk</option>
                <option value="high">High Risk</option>
                <option value="critical">Critical Risk</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Lokasi Kerja
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Pemohon
              </label>
              <select
                value={effectiveRequestedBy}
                onChange={(e) => setRequestedBy(e.target.value)}
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Mulai Berlaku
              </label>
              <input
                type="datetime-local"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Berakhir Pada
              </label>
              <input
                type="datetime-local"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Tindakan Pengamanan Wajib (APD / LOTO / Fire Watch)
            </label>
            <textarea
              rows={3}
              value={safetyPrecautions}
              onChange={(e) => setSafetyPrecautions(e.target.value)}
              placeholder="Tuliskan checklist pengendalian risiko sebelum pekerjaan dimulai..."
              className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-line/70">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-line-strong bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#edf2ef]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#0D1A12] px-4 py-2 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? "Mengirim..." : "Ajukan Izin Kerja"}
            </button>
          </div>
        </form>
      </SlideOverDrawer>
    </div>
  );
}
