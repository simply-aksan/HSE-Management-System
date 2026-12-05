"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  DownloadSimple,
  GitBranch,
  Plus,
  Warning,
  Wrench,
} from "@phosphor-icons/react";
import { useAuth } from "@/components/AuthProvider";
import { KpiStrip } from "@/components/KpiStrip";
import { PageHeader } from "@/components/PageHeader";
import { PhotoUploadField } from "@/components/PhotoUploadField";
import {
  actionCacheKey,
  createReport,
  listActions,
  listReports,
  listUsers,
  reportCacheKey,
  resolveAssetURL,
  updateReportStatus,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import { downloadCSV } from "@/lib/export";
import type {
  CorrectiveAction,
  ReportStatus,
  ReportType,
  SafetyReport,
  Severity,
  User,
} from "@/lib/types";
import {
  ActionPriorityBadge,
  ActionStatusBadge,
  ReportStatusBadge,
  ReportTypeBadge,
  SeverityBadge,
  formatDateID,
  formatDateTimeID,
} from "@/components/StatusBadge";
import { SlideOverDrawer } from "@/components/SlideOverDrawer";
import { useToast } from "@/components/ToastProvider";

const TYPE_TABS: { value: ReportType | ""; label: string }[] = [
  { value: "", label: "Semua" },
  { value: "incident", label: "Incident" },
  { value: "near_miss", label: "Near-Miss" },
  { value: "hazard", label: "Hazard" },
];

export default function ReportsPage() {
  const { showToast } = useToast();
  const { user, hasRole } = useAuth();
  const canManageStatus = hasRole("admin", "hse_officer", "supervisor");
  const [typeFilter, setTypeFilter] = useState<ReportType | "">("");
  const [statusFilter, setStatusFilter] = useState<ReportStatus | "">("");

  const [reports, setReports] = useState<SafetyReport[]>(
    () => getCached<SafetyReport[]>(reportCacheKey()) ?? []
  );
  const [actions, setActions] = useState<CorrectiveAction[]>(
    () => getCached<CorrectiveAction[]>(actionCacheKey()) ?? []
  );
  const [users, setUsers] = useState<User[]>(
    () => getCached<User[]>("users") ?? []
  );
  const [loading, setLoading] = useState(
    () => getCached<SafetyReport[]>(reportCacheKey()) === undefined
  );
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Detail Traceability Drawer
  const [selectedReport, setSelectedReport] = useState<SafetyReport | null>(
    null
  );

  // Create Drawer State
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formType, setFormType] = useState<ReportType>("hazard");
  const [formTitle, setFormTitle] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formSeverity, setFormSeverity] = useState<Severity>("medium");
  const [formDescription, setFormDescription] = useState("");
  const [formReportedBy, setFormReportedBy] = useState("");
  const [formPhotoURL, setFormPhotoURL] = useState("");

  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setCreateOpen(true);
    }
    const f = params.get("focus");
    if (f) setFocusId(f);
  }, []);

  const loadData = useCallback(async () => {
    const key = reportCacheKey({ type: typeFilter, status: statusFilter });
    if (getCached<SafetyReport[]>(key) === undefined) {
      setLoading(true);
    }
    setError(null);
    try {
      const [rpts, acts, usrs] = await Promise.all([
        listReports({ type: typeFilter, status: statusFilter }),
        listActions(),
        listUsers(),
      ]);
      setReports(rpts);
      setActions(acts);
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
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (user && !formReportedBy) {
      setFormReportedBy(user.id);
    } else if (users.length > 0 && !formReportedBy) {
      setFormReportedBy(users[0].id);
    }
  }, [users, user, formReportedBy]);

  useEffect(() => {
    if (focusId && reports.length > 0) {
      const found = reports.find((r) => r.id === focusId);
      if (found) {
        setSelectedReport(found);
        setFocusId(null);
      }
    }
  }, [focusId, reports]);

  const userMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const u of users) m[u.id] = `${u.name} (${u.department || u.role})`;
    return m;
  }, [users]);

  const actionsByReport = useMemo(() => {
    const map: Record<string, CorrectiveAction[]> = {};
    for (const act of actions) {
      if (act.source_type === "safety_report" && act.safety_report_id) {
        if (!map[act.safety_report_id]) map[act.safety_report_id] = [];
        map[act.safety_report_id].push(act);
      }
    }
    return map;
  }, [actions]);

  const handleStatusChange = async (id: string, nextStatus: ReportStatus) => {
    setUpdatingId(id);
    try {
      const updated = await updateReportStatus(id, nextStatus);
      setReports((prev) => prev.map((r) => (r.id === id ? updated : r)));
      if (selectedReport?.id === id) {
        setSelectedReport(updated);
      }
      showToast("Status laporan diperbarui", {
        description: `${updated.report_code} kini berstatus ${nextStatus}`,
      });
    } catch (err) {
      showToast("Gagal memperbarui status", {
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
      const created = await createReport({
        type: formType,
        title: formTitle.trim(),
        description: formDescription.trim(),
        location: formLocation.trim(),
        severity: formSeverity,
        reported_by: formReportedBy,
        evidence_photo_url: formPhotoURL,
      });
      setFormTitle("");
      setFormLocation("");
      setFormDescription("");
      setFormSeverity("medium");
      setFormPhotoURL("");
      setCreateOpen(false);
      await loadData();
      showToast("Laporan keselamatan disimpan", {
        description: `Kode dokumen: ${created.report_code}`,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan laporan"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      `safetix-reports-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Kode",
        "Jenis",
        "Judul",
        "Lokasi",
        "Severity",
        "Status",
        "Pelapor",
        "Waktu Kejadian",
        "Deskripsi",
      ],
      reports.map((r) => [
        r.report_code,
        r.type,
        r.title,
        r.location,
        r.severity,
        r.status,
        userMap[r.reported_by] || r.reported_by,
        r.occurred_at,
        r.description,
      ])
    );
    showToast("CSV laporan diunduh", { variant: "info" });
  };

  const openCount = reports.filter((r) => r.status !== "closed").length;
  const severeCount = reports.filter(
    (r) => r.severity === "high" || r.severity === "critical"
  ).length;
  const closedCount = reports.filter((r) => r.status === "closed").length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Incident, Near-Miss & Hazard"
        subtitle="Klik salah satu laporan untuk melihat jejak audit serta daftar Corrective Action (CAPA) yang terhubung."
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={reports.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-40 transition"
            >
              <DownloadSimple size={15} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D1A12] px-4 py-2 text-xs font-medium text-white hover:bg-[#14291C] active:scale-[0.98] transition shadow-sm"
            >
              <Plus size={14} weight="bold" />
              <span>Buat Laporan</span>
            </button>
          </>
        }
      />

      <KpiStrip
        hero={{
          label: "Total Laporan Terdaftar",
          value: reports.length,
          suffix: "dokumen",
          delta: (
            <>
              <ArrowUpRight size={13} weight="bold" />
              <span>{closedCount} laporan telah ditutup</span>
            </>
          ),
          bars: [45, 62, 54, 78, 86],
        }}
        cards={[
          {
            label: "Temuan Masih Terbuka",
            value: openCount,
            suffix: "aktif",
            deltaTone: openCount > 0 ? "negative" : "positive",
            delta: (
              <>
                <ArrowDownRight size={13} weight="bold" />
                <span>Perlu investigasi atau CAPA</span>
              </>
            ),
            bars: [72, 58, 42, 80, 64],
            variant: "coral",
          },
          {
            label: "Risiko High & Critical",
            value: severeCount,
            suffix: "temuan",
            deltaTone: "neutral",
            delta: <span>Prioritas penanganan segera</span>,
            bars: [35, 70, 50, 82, 60],
            variant: "mixed",
          },
        ]}
      />

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200/80 bg-white p-1 self-start">
          {TYPE_TABS.map((tab) => {
            const active = typeFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setTypeFilter(tab.value)}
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
            className="rounded-full bg-[#0D1A12] px-3.5 py-1.5 text-xs font-medium text-white focus:outline-none cursor-pointer"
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
          {reports.map((rpt) => {
            const linkedCapas = actionsByReport[rpt.id] ?? [];
            return (
              <article
                key={rpt.id}
                onClick={() => setSelectedReport(rpt)}
                className="cursor-pointer rounded-2xl border border-slate-200/90 bg-white p-5 transition hover:border-emerald-600/40 hover:shadow-sm"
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
                      {linkedCapas.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                          <GitBranch size={12} />
                          <span>{linkedCapas.length} CAPA</span>
                        </span>
                      )}
                      {rpt.evidence_photo_url && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          <Camera size={12} />
                          <span>Foto Bukti</span>
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-semibold text-slate-900">
                      {rpt.title}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-[75ch] line-clamp-2">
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

                  {canManageStatus && (
                    <div
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 pt-2 lg:pt-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={`Ubah status ${rpt.report_code}`}
                        value={rpt.status}
                        disabled={updatingId === rpt.id}
                        onChange={(e) =>
                          void handleStatusChange(
                            rpt.id,
                            e.target.value as ReportStatus
                          )
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none disabled:opacity-50"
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
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98]"
                      >
                        <Wrench size={14} />
                        <span>Buat CAPA</span>
                      </Link>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Traceability Detail Drawer */}
      <SlideOverDrawer
        open={selectedReport !== null}
        onClose={() => setSelectedReport(null)}
        subtitle={selectedReport?.report_code}
        title={selectedReport?.title || ""}
        badge={
          selectedReport && (
            <>
              <ReportTypeBadge type={selectedReport.type} />
              <SeverityBadge severity={selectedReport.severity} />
              <ReportStatusBadge status={selectedReport.status} />
            </>
          )
        }
      >
        {selectedReport && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-500 block">Lokasi</span>
                  <span className="font-medium text-slate-900">
                    {selectedReport.location}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Waktu Kejadian</span>
                  <span className="font-mono text-slate-900">
                    {formatDateTimeID(selectedReport.occurred_at)}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 block">Dilaporkan Oleh</span>
                  <span className="font-medium text-slate-900">
                    {userMap[selectedReport.reported_by] ||
                      selectedReport.reported_by}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Kronologi & Deskripsi
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {selectedReport.description}
              </p>
            </div>

            {selectedReport.evidence_photo_url && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Foto Bukti Lapangan
                </h3>
                <a
                  href={resolveAssetURL(selectedReport.evidence_photo_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl overflow-hidden border border-slate-200"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveAssetURL(selectedReport.evidence_photo_url)}
                    alt="Foto bukti temuan"
                    className="w-full max-h-60 object-cover hover:opacity-95 transition"
                  />
                </a>
              </div>
            )}

            {canManageStatus && (
              <div className="space-y-2">
                <label
                  htmlFor="drawer-report-status"
                  className="text-xs font-semibold uppercase tracking-wide text-slate-500 block"
                >
                  Perbarui Status Penanganan
                </label>
                <select
                  id="drawer-report-status"
                  value={selectedReport.status}
                  disabled={updatingId === selectedReport.id}
                  onChange={(e) =>
                    void handleStatusChange(
                      selectedReport.id,
                      e.target.value as ReportStatus
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="open">Open</option>
                  <option value="investigating">Investigasi</option>
                  <option value="action_required">Perlu Tindakan</option>
                  <option value="closed">Selesai (Closed)</option>
                </select>
              </div>
            )}

            {/* Traceability Audit Thread */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GitBranch size={16} className="text-emerald-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Jejak Tindak Lanjut (CAPA)
                  </h3>
                </div>
                <Link
                  href={`/actions?new=1&source_type=safety_report&source_id=${selectedReport.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                >
                  <Plus size={14} weight="bold" />
                  <span>Tambah CAPA</span>
                </Link>
              </div>

              {(actionsByReport[selectedReport.id] ?? []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-5 text-center text-xs text-slate-500">
                  Belum ada Corrective Action yang ditugaskan untuk laporan ini.
                </div>
              ) : (
                <div className="relative pl-4 border-l-2 border-emerald-200 space-y-3">
                  {(actionsByReport[selectedReport.id] ?? []).map((act) => (
                    <div
                      key={act.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {act.action_code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <ActionPriorityBadge priority={act.priority} />
                          <ActionStatusBadge status={act.status} />
                        </div>
                      </div>
                      <p className="text-sm font-medium text-slate-900">
                        {act.title}
                      </p>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>
                          PIC: {userMap[act.assigned_to] || act.assigned_to}
                        </span>
                        <span className="font-mono">
                          Due: {formatDateID(act.due_date)}
                        </span>
                      </div>
                      <Link
                        href={`/actions?focus=${act.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline pt-1"
                      >
                        <span>Kelola CAPA ini</span>
                        <ArrowUpRight size={12} />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Slide-Over Create Report */}
      <SlideOverDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        subtitle="FORM PELAPORAN"
        title="Laporkan Temuan Keselamatan Baru"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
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
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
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
                onChange={(e) => setFormSeverity(e.target.value as Severity)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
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
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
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
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Dilaporkan Oleh
              </label>
              <select
                value={formReportedBy}
                onChange={(e) => setFormReportedBy(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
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
              rows={4}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Jelaskan kondisi di lapangan, potensi dampak, dan tindakan pengamanan awal bila ada."
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <PhotoUploadField
            label="Foto Bukti Kondisi Lapangan (Opsional)"
            value={formPhotoURL}
            onChange={setFormPhotoURL}
            helperText="Maksimal 5 MB · Berguna sebagai bukti sebelum perbaikan"
          />

          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#0D1A12] px-4 py-2 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
            >
              {submitting ? "Menyimpan..." : "Simpan Laporan"}
            </button>
          </div>
        </form>
      </SlideOverDrawer>
    </div>
  );
}
