"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Wrench, X } from "@phosphor-icons/react";
import {
  actionCacheKey,
  createAction,
  inspectionCacheKey,
  listActions,
  listInspections,
  listReports,
  listUsers,
  reportCacheKey,
  updateActionStatus,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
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

export default function ActionsPage() {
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

  // Modal Create CAPA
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
  const [todayISO, setTodayISO] = useState("");

  // Modal Update Status & Verification Notes
  const [editingAction, setEditingAction] = useState<CorrectiveAction | null>(
    null
  );
  const [nextStatus, setNextStatus] = useState<ActionStatus>("in_progress");
  const [verificationNotes, setVerificationNotes] = useState("");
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
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (users.length > 0 && !assignedTo) {
      const spv = users.find((u) => u.role === "supervisor") || users[0];
      setAssignedTo(spv.id);
    }
  }, [users, assignedTo]);

  // Sinkronkan default sourceId saat daftar report/inspection tersedia
  useEffect(() => {
    if (sourceType === "safety_report") {
      if (
        reports.length > 0 &&
        !reports.some((r) => r.id === sourceId)
      ) {
        setSourceId(reports[0].id);
      }
    } else if (
      inspections.length > 0 &&
      !inspections.some((i) => i.id === sourceId)
    ) {
      setSourceId(inspections[0].id);
    }
  }, [sourceType, reports, inspections, sourceId]);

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
      setFormError("Judul, sumber temuan, PIC, dan tenggat waktu wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      await createAction({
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
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal membuat corrective action"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openUpdateModal = (act: CorrectiveAction) => {
    setEditingAction(act);
    setNextStatus(act.status);
    setVerificationNotes(act.verification_notes || "");
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAction) return;
    setUpdatingStatus(true);
    try {
      const updated = await updateActionStatus(
        editingAction.id,
        nextStatus,
        verificationNotes.trim()
      );
      setActions((prev) =>
        prev.map((a) => (a.id === editingAction.id ? updated : a))
      );
      setEditingAction(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui status CAPA"
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Tindak Lanjut & Verifikasi
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Corrective Action Tracking (CAPA)
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-[65ch]">
            Kelola penugasan perbaikan dari temuan laporan insiden maupun
            inspeksi hingga verifikasi penutupan selesai.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 active:scale-[0.98] transition"
        >
          <Plus size={16} weight="bold" />
          <span>Tambah CAPA</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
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
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="open">Open</option>
            <option value="in_progress">Dikerjakan</option>
            <option value="pending_verification">Menunggu Verifikasi</option>
            <option value="closed">Ditutup</option>
          </select>
        </div>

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
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">Semua Prioritas</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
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
      ) : (
        <div className="space-y-3">
          {actions.map((act) => {
            const isOverdue =
              todayISO !== "" &&
              act.status !== "closed" &&
              act.due_date < todayISO;
            const sourceLabel =
              act.source_type === "safety_report" && act.safety_report_id
                ? reportCodeMap[act.safety_report_id] || act.safety_report_id
                : act.inspection_id
                ? inspectionCodeMap[act.inspection_id] || act.inspection_id
                : "-";

            return (
              <article
                key={act.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300"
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
                      <span>Sumber: {sourceLabel}</span>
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
                    onClick={() => openUpdateModal(act)}
                    className="self-start shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
                  >
                    Perbarui Progres
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Tambah CAPA */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Buat Corrective Action (CAPA)
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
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
                    Sumber Temuan
                  </label>
                  <select
                    value={sourceType}
                    onChange={(e) =>
                      setSourceType(e.target.value as ActionSourceType)
                    }
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-50"
                >
                  {submitting ? "Menyimpan..." : "Simpan CAPA"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Update Progres CAPA */}
      {editingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {editingAction.action_code}
                </p>
                <h2 className="text-base font-semibold text-slate-900">
                  Perbarui Progres CAPA
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingAction(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveStatus} className="p-6 space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Status Terbaru
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(e.target.value as ActionStatus)
                  }
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">Dikerjakan</option>
                  <option value="pending_verification">
                    Menunggu Verifikasi
                  </option>
                  <option value="closed">Ditutup (Selesai)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Catatan Perbaikan / Verifikasi
                </label>
                <textarea
                  rows={3}
                  value={verificationNotes}
                  onChange={(e) => setVerificationNotes(e.target.value)}
                  placeholder="Tuliskan hasil perbaikan atau catatan verifikasi HSE officer..."
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAction(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-50"
                >
                  {updatingStatus ? "Menyimpan..." : "Simpan Status"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
