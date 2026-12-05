"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Warning, Wrench, X } from "@phosphor-icons/react";
import {
  createReport,
  listReports,
  listUsers,
  reportCacheKey,
  updateReportStatus,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import type {
  ReportStatus,
  ReportType,
  SafetyReport,
  Severity,
  User,
} from "@/lib/types";
import {
  ReportStatusBadge,
  ReportTypeBadge,
  SeverityBadge,
  formatDateTimeID,
} from "@/components/StatusBadge";

const TYPE_TABS: { value: ReportType | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "incident", label: "Incident" },
  { value: "near_miss", label: "Near-Miss" },
  { value: "hazard", label: "Hazard" },
];

export default function ReportsPage() {
  const [typeFilter, setTypeFilter] = useState<ReportType | "">("");
  const [statusFilter, setStatusFilter] = useState<ReportStatus | "">("");

  const [reports, setReports] = useState<SafetyReport[]>(
    () => getCached<SafetyReport[]>(reportCacheKey()) ?? []
  );
  const [users, setUsers] = useState<User[]>(
    () => getCached<User[]>("users") ?? []
  );
  const [loading, setLoading] = useState(
    () => getCached<SafetyReport[]>(reportCacheKey()) === undefined
  );
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formType, setFormType] = useState<ReportType>("hazard");
  const [formTitle, setFormTitle] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formSeverity, setFormSeverity] = useState<Severity>("medium");
  const [formDescription, setFormDescription] = useState("");
  const [formReportedBy, setFormReportedBy] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setModalOpen(true);
    }
  }, []);

  const loadData = useCallback(async () => {
    const key = reportCacheKey({ type: typeFilter, status: statusFilter });
    if (getCached<SafetyReport[]>(key) === undefined) {
      setLoading(true);
    }
    setError(null);
    try {
      const [rpts, usrs] = await Promise.all([
        listReports({ type: typeFilter, status: statusFilter }),
        listUsers(),
      ]);
      setReports(rpts);
      setUsers(usrs);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat daftar laporan"
      );
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (users.length > 0 && !formReportedBy) {
      setFormReportedBy(users[0].id);
    }
  }, [users, formReportedBy]);

  const userMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const u of users) m[u.id] = `${u.name} (${u.department || u.role})`;
    return m;
  }, [users]);

  const handleStatusChange = async (id: string, nextStatus: ReportStatus) => {
    setUpdatingId(id);
    try {
      const updated = await updateReportStatus(id, nextStatus);
      setReports((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui status laporan"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formTitle.trim() || !formLocation.trim() || !formDescription.trim()) {
      setFormError("Judul, lokasi, dan deskripsi kronologi wajib diisi.");
      return;
    }
    if (!formReportedBy) {
      setFormError("Pilih pelapor terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      await createReport({
        type: formType,
        title: formTitle.trim(),
        description: formDescription.trim(),
        location: formLocation.trim(),
        severity: formSeverity,
        reported_by: formReportedBy,
      });
      setFormTitle("");
      setFormLocation("");
      setFormDescription("");
      setFormSeverity("medium");
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan laporan"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Pelaporan Kejadian & Potensi Bahaya
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Incident, Near-Miss & Hazard
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-[65ch]">
            Catat insiden kerja, kejadian hampir celaka (near-miss), dan temuan
            potensi bahaya lapangan untuk ditindaklanjuti.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 active:scale-[0.98] transition"
        >
          <Plus size={16} weight="bold" />
          <span>Buat Laporan</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 self-start">
          {TYPE_TABS.map((tab) => {
            const active = typeFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setTypeFilter(tab.value)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="status-filter"
            className="text-xs font-medium text-slate-600"
          >
            Status:
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as ReportStatus | "")
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="open">Open</option>
            <option value="investigating">Investigasi</option>
            <option value="action_required">Perlu Tindakan</option>
            <option value="closed">Selesai</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Warning size={32} className="mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Belum ada laporan untuk filter ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ubah filter di atas atau buat laporan keselamatan baru.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((rpt) => (
            <article
              key={rpt.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300"
            >
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {rpt.report_code}
                    </span>
                    <ReportTypeBadge type={rpt.type} />
                    <SeverityBadge severity={rpt.severity} />
                    <ReportStatusBadge status={rpt.status} />
                  </div>

                  <h2 className="text-base font-semibold text-slate-900">
                    {rpt.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-[75ch]">
                    {rpt.description}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                    <span>Lokasi: {rpt.location}</span>
                    <span>
                      Pelapor: {userMap[rpt.reported_by] || rpt.reported_by}
                    </span>
                    <span>Kejadian: {formatDateTimeID(rpt.occurred_at)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 pt-2 lg:pt-0">
                  <select
                    aria-label={`Ubah status ${rpt.report_code}`}
                    value={rpt.status}
                    disabled={updatingId === rpt.id}
                    onChange={(e) =>
                      handleStatusChange(rpt.id, e.target.value as ReportStatus)
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none disabled:opacity-50"
                  >
                    <option value="open">Status: Open</option>
                    <option value="investigating">Status: Investigasi</option>
                    <option value="action_required">
                      Status: Perlu Tindakan
                    </option>
                    <option value="closed">Status: Selesai</option>
                  </select>

                  <Link
                    href={`/actions?new=1&source_type=safety_report&source_id=${rpt.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98]"
                  >
                    <Wrench size={14} />
                    <span>Buat CAPA</span>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Buat Laporan */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Laporkan Temuan Keselamatan
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Jenis Laporan
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as ReportType)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="hazard">Hazard (Potensi Bahaya)</option>
                    <option value="near_miss">Near-Miss (Hampir Celaka)</option>
                    <option value="incident">Incident (Kecelakaan)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Tingkat Keparahan
                  </label>
                  <select
                    value={formSeverity}
                    onChange={(e) =>
                      setFormSeverity(e.target.value as Severity)
                    }
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Judul Singkat Temuan
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Contoh: Genangan oli di jalur forklift lorong 2"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Lokasi Kejadian
                  </label>
                  <input
                    type="text"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="Contoh: Gudang B - Lorong 2"
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Dilaporkan Oleh
                  </label>
                  <select
                    value={formReportedBy}
                    onChange={(e) => setFormReportedBy(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.department || u.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Deskripsi & Kronologi
                </label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Jelaskan kondisi di lapangan, potensi dampak, dan tindakan pengamanan awal bila ada."
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-50"
                >
                  {submitting ? "Menyimpan..." : "Simpan Laporan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
