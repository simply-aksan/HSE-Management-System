"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  DownloadSimple,
  Kanban,
  ListBullets,
  Plus,
  Wrench,
} from "@phosphor-icons/react";
import { useAuth } from "@/components/AuthProvider";
import { KpiStrip } from "@/components/KpiStrip";
import { PageHeader } from "@/components/PageHeader";
import { PhotoUploadField } from "@/components/PhotoUploadField";
import {
  actionCacheKey,
  createAction,
  inspectionCacheKey,
  listActions,
  listInspections,
  listReports,
  listUsers,
  reportCacheKey,
  resolveAssetURL,
  updateActionStatus,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import { downloadCSV } from "@/lib/export";
import type {
  ActionPriority,
  ActionSourceType,
  ActionStatus,
  CorrectiveAction,
  Inspection,
  SafetyReport,
  User,
} from "@/lib/types";
import {
  ActionPriorityBadge,
  ActionStatusBadge,
  formatDateID,
  formatDateTimeID,
} from "@/components/StatusBadge";
import { SlideOverDrawer } from "@/components/SlideOverDrawer";
import { useToast } from "@/components/ToastProvider";

const KANBAN_COLUMNS: {
  status: ActionStatus;
  label: string;
  dotColor: string;
}[] = [
  { status: "open", label: "Open", dotColor: "bg-amber-500" },
  { status: "in_progress", label: "Dikerjakan", dotColor: "bg-sky-500" },
  {
    status: "pending_verification",
    label: "Verifikasi",
    dotColor: "bg-orange-500",
  },
  { status: "closed", label: "Ditutup", dotColor: "bg-emerald-600" },
];

export default function ActionsPage() {
  const { showToast } = useToast();
  const { hasRole } = useAuth();
  const canCreateOrUpdate = hasRole("admin", "hse_officer", "supervisor");
  const canCloseAction = hasRole("admin", "hse_officer");
  const [viewMode, setViewMode] = useState<"list" | "kanban">("kanban");
  const [statusFilter, setStatusFilter] = useState<ActionStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<ActionPriority | "">("");

  const [actions, setActions] = useState<CorrectiveAction[]>(
    () => getCached<CorrectiveAction[]>(actionCacheKey()) ?? []
  );
  const [reports, setReports] = useState<SafetyReport[]>(
    () => getCached<SafetyReport[]>(reportCacheKey()) ?? []
  );
  const [inspections, setInspections] = useState<Inspection[]>(
    () => getCached<Inspection[]>(inspectionCacheKey()) ?? []
  );
  const [users, setUsers] = useState<User[]>(
    () => getCached<User[]>("users") ?? []
  );

  const [loading, setLoading] = useState(
    () => getCached<CorrectiveAction[]>(actionCacheKey()) === undefined
  );
  const [error, setError] = useState<string | null>(null);
  const [todayISO, setTodayISO] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);

  // Drawer Create CAPA
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sourceType, setSourceType] =
    useState<ActionSourceType>("safety_report");
  const [sourceId, setSourceId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [priority, setPriority] = useState<ActionPriority>("high");
  const [dueDate, setDueDate] = useState("");

  // Drawer Update Status & Verification Notes
  const [editingAction, setEditingAction] = useState<CorrectiveAction | null>(
    null
  );
  const [nextStatus, setNextStatus] = useState<ActionStatus>("in_progress");
  const [verificationNotes, setVerificationNotes] = useState("");
  const [evidencePhotoURL, setEvidencePhotoURL] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    const now = new Date();
    setTodayISO(now.toISOString().slice(0, 10));
    const defaultDue = new Date(now);
    defaultDue.setDate(defaultDue.getDate() + 3);
    setDueDate(defaultDue.toISOString().slice(0, 10));

    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setCreateOpen(true);
    }
    const st = params.get("source_type");
    const sid = params.get("source_id");
    if (st === "safety_report" || st === "inspection") {
      setSourceType(st);
    }
    if (sid) {
      setSourceId(sid);
    }
    const f = params.get("focus");
    if (f) setFocusId(f);
  }, []);

  const loadData = useCallback(async () => {
    const key = actionCacheKey({
      status: statusFilter,
      priority: priorityFilter,
    });
    if (getCached<CorrectiveAction[]>(key) === undefined) {
      setLoading(true);
    }
    setError(null);
    try {
      const [actList, rptList, insList, usrList] = await Promise.all([
        listActions({ status: statusFilter, priority: priorityFilter }),
        listReports(),
        listInspections(),
        listUsers(),
      ]);
      setActions(actList);
      setReports(rptList);
      setInspections(insList);
      setUsers(usrList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar corrective action"
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (users.length > 0 && !assignedTo) {
      const spv = users.find((u) => u.role === "supervisor") || users[0];
      setAssignedTo(spv.id);
    }
  }, [users, assignedTo]);

  useEffect(() => {
    if (sourceType === "safety_report") {
      if (reports.length > 0 && !reports.some((r) => r.id === sourceId)) {
        setSourceId(reports[0].id);
      }
    } else if (
      inspections.length > 0 &&
      !inspections.some((i) => i.id === sourceId)
    ) {
      setSourceId(inspections[0].id);
    }
  }, [sourceType, reports, inspections, sourceId]);

  const openUpdateDrawer = useCallback((act: CorrectiveAction) => {
    setEditingAction(act);
    setNextStatus(act.status);
    setVerificationNotes(act.verification_notes || "");
    setEvidencePhotoURL(act.evidence_photo_url || "");
  }, []);

  useEffect(() => {
    if (focusId && actions.length > 0) {
      const found = actions.find((a) => a.id === focusId);
      if (found) {
        openUpdateDrawer(found);
        setFocusId(null);
      }
    }
  }, [focusId, actions, openUpdateDrawer]);

  const userMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const u of users) m[u.id] = u.name;
    return m;
  }, [users]);

  const reportCodeMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const r of reports) m[r.id] = `${r.report_code} — ${r.title}`;
    return m;
  }, [reports]);

  const inspectionCodeMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const i of inspections) m[i.id] = `${i.inspection_code} — ${i.title}`;
    return m;
  }, [inspections]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim() || !sourceId || !assignedTo || !dueDate) {
      setFormError(
        "Judul, sumber temuan, PIC, dan tenggat waktu wajib diisi."
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createAction({
        title: title.trim(),
        description: description.trim(),
        source_type: sourceType,
        ...(sourceType === "safety_report"
          ? { safety_report_id: sourceId }
          : { inspection_id: sourceId }),
        assigned_to: assignedTo,
        priority,
        due_date: dueDate,
      });
      setTitle("");
      setDescription("");
      setCreateOpen(false);
      await loadData();
      showToast("Corrective Action dibuat", {
        description: `${created.action_code} ditugaskan ke ${
          userMap[created.assigned_to] || "PIC"
        }`,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal membuat corrective action"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAction) return;
    setUpdatingStatus(true);
    try {
      const updated = await updateActionStatus(
        editingAction.id,
        nextStatus,
        verificationNotes.trim(),
        evidencePhotoURL
      );
      setActions((prev) =>
        prev.map((a) => (a.id === editingAction.id ? updated : a))
      );
      setEditingAction(null);
      showToast("Progres CAPA disimpan", {
        description: `${updated.action_code} → ${nextStatus}`,
      });
    } catch (err) {
      showToast("Gagal memperbarui CAPA", {
        description:
          err instanceof Error ? err.message : "Terjadi kesalahan server",
        variant: "error",
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      `safetix-capa-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Kode",
        "Judul",
        "Sumber",
        "Prioritas",
        "Status",
        "PIC",
        "Tenggat",
        "Catatan Verifikasi",
      ],
      actions.map((act) => [
        act.action_code,
        act.title,
        act.source_type === "safety_report" && act.safety_report_id
          ? reportCodeMap[act.safety_report_id] || act.safety_report_id
          : act.inspection_id
          ? inspectionCodeMap[act.inspection_id] || act.inspection_id
          : "-",
        act.priority,
        act.status,
        userMap[act.assigned_to] || act.assigned_to,
        act.due_date,
        act.verification_notes,
      ])
    );
    showToast("CSV CAPA diunduh", { variant: "info" });
  };

  const getSourceLabel = (act: CorrectiveAction) =>
    act.source_type === "safety_report" && act.safety_report_id
      ? reportCodeMap[act.safety_report_id] || act.safety_report_id
      : act.inspection_id
      ? inspectionCodeMap[act.inspection_id] || act.inspection_id
      : "-";

  const closedActions = actions.filter((a) => a.status === "closed").length;
  const activeActions = actions.filter((a) => a.status !== "closed").length;
  const overdueActions = actions.filter(
    (a) => todayISO !== "" && a.status !== "closed" && a.due_date < todayISO
  ).length;
  const closurePct =
    actions.length > 0 ? Math.round((closedActions / actions.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Corrective Action Tracking (CAPA)"
        subtitle="Pantau alur perbaikan dari Open hingga Ditutup lewat tampilan papan Kanban atau daftar terperinci."
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={actions.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-40 transition"
            >
              <DownloadSimple size={15} />
              <span>Export CSV</span>
            </button>
            {canCreateOrUpdate && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D1A12] px-4 py-2 text-xs font-medium text-white hover:bg-[#14291C] active:scale-[0.98] transition shadow-sm"
              >
                <Plus size={14} weight="bold" />
                <span>Tambah CAPA</span>
              </button>
            )}
          </>
        }
      />

      <KpiStrip
        hero={{
          label: "Tingkat Penutupan CAPA",
          value: `${closurePct}%`,
          delta: (
            <>
              <ArrowUpRight size={13} weight="bold" />
              <span>
                {closedActions} dari {actions.length} tindakan selesai
              </span>
            </>
          ),
          bars: [40, 56, 68, 78, 90],
        }}
        cards={[
          {
            label: "Tindakan Dalam Progres",
            value: activeActions,
            suffix: "aktif",
            deltaTone: "neutral",
            delta: <span>Open, dikerjakan & verifikasi</span>,
            bars: [55, 75, 48, 66, 70],
            variant: "mixed",
          },
          {
            label: "Melewati Tenggat (Overdue)",
            value: overdueActions,
            suffix: "terlambat",
            deltaTone: overdueActions > 0 ? "negative" : "positive",
            delta: (
              <>
                <ArrowDownRight size={13} weight="bold" />
                <span>
                  {overdueActions === 0
                    ? "Semua sesuai jadwal"
                    : "Perlu eskalasi PIC"}
                </span>
              </>
            ),
            bars: [60, 42, 74, 38, 65],
            variant: "coral",
          },
        ]}
      />

      {/* Controls: View Toggle + Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200/80 bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode("kanban")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              viewMode === "kanban"
                ? "bg-[#0D1A12] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Kanban size={15} />
            <span>Papan Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              viewMode === "list"
                ? "bg-[#0D1A12] text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ListBullets size={15} />
            <span>Daftar</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {viewMode === "list" && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="capa-status"
                className="text-xs font-medium text-slate-600"
              >
                Status:
              </label>
              <select
                id="capa-status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as ActionStatus | "")
                }
                className="rounded-full bg-[#0D1A12] px-3.5 py-1.5 text-xs font-medium text-white focus:outline-none cursor-pointer"
              >
                <option value="">Semua Status</option>
                <option value="open">Open</option>
                <option value="in_progress">Dikerjakan</option>
                <option value="pending_verification">
                  Menunggu Verifikasi
                </option>
                <option value="closed">Ditutup</option>
              </select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <label
              htmlFor="capa-priority"
              className="text-xs font-medium text-slate-600"
            >
              Prioritas:
            </label>
            <select
              id="capa-priority"
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as ActionPriority | "")
              }
              className="rounded-full bg-[#0D1A12] px-3.5 py-1.5 text-xs font-medium text-white focus:outline-none cursor-pointer"
            >
              <option value="">Semua Prioritas</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : actions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Wrench size={32} className="mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Tidak ada corrective action ditemukan
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tambahkan CAPA baru dari temuan laporan atau inspeksi.
          </p>
        </div>
      ) : viewMode === "kanban" ? (
        /* Kanban Board View */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {KANBAN_COLUMNS.map((col) => {
            const colItems = actions.filter((a) => a.status === col.status);
            return (
              <section
                key={col.status}
                className="rounded-2xl border border-slate-200/90 bg-slate-100/70 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.dotColor}`} />
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                      {col.label}
                    </h2>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                    {colItems.length}
                  </span>
                </div>

                {colItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-3 py-6 text-center text-[11px] text-slate-400">
                    Kosong
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {colItems.map((act) => {
                      const isOverdue =
                        todayISO !== "" &&
                        act.status !== "closed" &&
                        act.due_date < todayISO;
                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => openUpdateDrawer(act)}
                          className="w-full text-left rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 hover:border-emerald-600/40 hover:shadow-sm active:scale-[0.99] transition"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-slate-500">
                              {act.action_code}
                            </span>
                            <ActionPriorityBadge priority={act.priority} />
                          </div>
                          <p className="text-sm font-medium text-slate-900 leading-snug">
                            {act.title}
                          </p>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                            <span className="truncate">
                              {userMap[act.assigned_to] || act.assigned_to}
                            </span>
                            <span
                              className={`font-mono shrink-0 ${
                                isOverdue
                                  ? "text-rose-700 font-semibold"
                                  : "text-slate-500"
                              }`}
                            >
                              {formatDateID(act.due_date)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="space-y-3">
          {actions.map((act) => {
            const isOverdue =
              todayISO !== "" &&
              act.status !== "closed" &&
              act.due_date < todayISO;

            return (
              <article
                key={act.id}
                onClick={() => openUpdateDrawer(act)}
                className="cursor-pointer rounded-2xl border border-slate-200/90 bg-white p-5 transition hover:border-emerald-600/40 hover:shadow-sm"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {act.action_code}
                      </span>
                      <ActionPriorityBadge priority={act.priority} />
                      <ActionStatusBadge status={act.status} />
                      {isOverdue && (
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">
                          Terlambat
                        </span>
                      )}
                      {act.evidence_photo_url && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          <Camera size={12} />
                          <span>Bukti Perbaikan</span>
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-semibold text-slate-900">
                      {act.title}
                    </h2>
                    {act.description && (
                      <p className="text-sm text-slate-600 max-w-[75ch]">
                        {act.description}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                      <span>Sumber: {getSourceLabel(act)}</span>
                      <span>
                        PIC: {userMap[act.assigned_to] || act.assigned_to}
                      </span>
                      <span className="font-mono">
                        Tenggat: {formatDateID(act.due_date)}
                      </span>
                      {act.completed_at && (
                        <span>
                          Ditutup: {formatDateTimeID(act.completed_at)}
                        </span>
                      )}
                    </div>

                    {act.verification_notes && (
                      <p className="text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-200/70 rounded-lg px-3 py-2 mt-2">
                        Catatan Verifikasi: {act.verification_notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openUpdateDrawer(act);
                    }}
                    className="self-start shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
                  >
                    Perbarui Progres
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Slide-Over Tambah CAPA */}
      <SlideOverDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        subtitle="TINDAK LANJUT PERBAIKAN"
        title="Buat Corrective Action (CAPA)"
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
                Sumber Temuan
              </label>
              <select
                value={sourceType}
                onChange={(e) =>
                  setSourceType(e.target.value as ActionSourceType)
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="safety_report">Laporan Kejadian/Hazard</option>
                <option value="inspection">Hasil Inspeksi</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Prioritas
              </label>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as ActionPriority)
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Referensi Dokumen Sumber
            </label>
            <select
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              {sourceType === "safety_report"
                ? reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.report_code} — {r.title}
                    </option>
                  ))
                : inspections.map((ins) => (
                    <option key={ins.id} value={ins.id}>
                      {ins.inspection_code} — {ins.title}
                    </option>
                  ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Judul Tindakan Perbaikan
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Pasang pelindung kabel dan rambu peringatan"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Penanggung Jawab (PIC)
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.department || u.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Tenggat Waktu
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Detail Instruksi Perbaikan
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Langkah perbaikan teknis yang harus dilakukan..."
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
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
              {submitting ? "Menyimpan..." : "Simpan CAPA"}
            </button>
          </div>
        </form>
      </SlideOverDrawer>

      {/* Slide-Over Update Progres CAPA */}
      <SlideOverDrawer
        open={editingAction !== null}
        onClose={() => setEditingAction(null)}
        subtitle={editingAction?.action_code}
        title={editingAction?.title || ""}
        badge={
          editingAction && (
            <>
              <ActionPriorityBadge priority={editingAction.priority} />
              <ActionStatusBadge status={editingAction.status} />
            </>
          )
        }
      >
        {editingAction && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs">
              <div>
                <span className="text-slate-500 block">Sumber Temuan</span>
                <span className="font-medium text-slate-900">
                  {getSourceLabel(editingAction)}
                </span>
                <div className="mt-1">
                  <Link
                    href={
                      editingAction.source_type === "safety_report" &&
                      editingAction.safety_report_id
                        ? `/reports?focus=${editingAction.safety_report_id}`
                        : `/inspections?focus=${editingAction.inspection_id}`
                    }
                    className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
                  >
                    <span>Lihat dokumen sumber</span>
                    <ArrowUpRight size={12} />
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70">
                <div>
                  <span className="text-slate-500 block">PIC</span>
                  <span className="font-medium text-slate-900">
                    {userMap[editingAction.assigned_to] ||
                      editingAction.assigned_to}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Tenggat</span>
                  <span className="font-mono text-slate-900">
                    {formatDateID(editingAction.due_date)}
                  </span>
                </div>
              </div>
            </div>

            {editingAction.description && (
              <div className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Instruksi Perbaikan
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {editingAction.description}
                </p>
              </div>
            )}

            {editingAction.evidence_photo_url && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Foto Bukti Perbaikan Tersimpan
                </h3>
                <a
                  href={resolveAssetURL(editingAction.evidence_photo_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl overflow-hidden border border-slate-200"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveAssetURL(editingAction.evidence_photo_url)}
                    alt="Bukti perbaikan CAPA"
                    className="w-full max-h-56 object-cover"
                  />
                </a>
              </div>
            )}

            {canCreateOrUpdate ? (
              <form
                onSubmit={handleSaveStatus}
                className="space-y-4 pt-4 border-t border-slate-200"
              >
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Status Terbaru
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as ActionStatus)
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">Dikerjakan</option>
                    <option value="pending_verification">
                      Menunggu Verifikasi
                    </option>
                    <option value="closed" disabled={!canCloseAction}>
                      Ditutup (Selesai)
                      {!canCloseAction ? " — khusus HSE Officer/Admin" : ""}
                    </option>
                  </select>
                </div>

                <PhotoUploadField
                  label="Unggah Foto Bukti Perbaikan (After)"
                  value={evidencePhotoURL}
                  onChange={setEvidencePhotoURL}
                  helperText="Lampirkan foto hasil perbaikan agar HSE Officer dapat memverifikasi"
                />

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Catatan Perbaikan / Verifikasi
                  </label>
                  <textarea
                    rows={3}
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value)}
                    placeholder="Tuliskan hasil perbaikan atau catatan verifikasi HSE officer..."
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingAction(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={updatingStatus}
                    className="rounded-xl bg-[#0D1A12] px-4 py-2 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
                  >
                    {updatingStatus ? "Menyimpan..." : "Simpan Status"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                Mode baca: hanya Supervisor, HSE Officer, atau Admin yang dapat
                memperbarui progres CAPA.
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
