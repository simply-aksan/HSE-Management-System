"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle,
  ClipboardText,
  DownloadSimple,
  GitBranch,
  Plus,
  Trash,
  Wrench,
  XCircle,
} from "@phosphor-icons/react";
import { useAuth } from "@/components/AuthProvider";
import { KpiStrip } from "@/components/KpiStrip";
import { PageHeader } from "@/components/PageHeader";
import {
  actionCacheKey,
  createInspection,
  inspectionCacheKey,
  listActions,
  listInspections,
  listUsers,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import { downloadCSV } from "@/lib/export";
import type {
  CorrectiveAction,
  Inspection,
  InspectionCategory,
  User,
} from "@/lib/types";
import {
  ActionPriorityBadge,
  ActionStatusBadge,
  CATEGORY_LABELS,
  InspectionResultBadge,
  formatDateID,
  formatDateTimeID,
} from "@/components/StatusBadge";
import { SlideOverDrawer } from "@/components/SlideOverDrawer";
import { useToast } from "@/components/ToastProvider";

interface DraftItem {
  item_name: string;
  is_compliant: boolean;
  notes: string;
}

const DEFAULT_ITEMS: DraftItem[] = [
  { item_name: "Tekanan APAR di zona hijau", is_compliant: true, notes: "" },
  { item_name: "Kelengkapan APD pekerja di area", is_compliant: true, notes: "" },
  { item_name: "Jalur evakuasi bebas hambatan", is_compliant: true, notes: "" },
];

export default function InspectionsPage() {
  const { showToast } = useToast();
  const { hasRole } = useAuth();
  const canCreateInspection = hasRole("admin", "hse_officer", "supervisor");
  const [categoryFilter, setCategoryFilter] = useState<InspectionCategory | "">(
    ""
  );
  const [inspections, setInspections] = useState<Inspection[]>(
    () => getCached<Inspection[]>(inspectionCacheKey()) ?? []
  );
  const [actions, setActions] = useState<CorrectiveAction[]>(
    () => getCached<CorrectiveAction[]>(actionCacheKey()) ?? []
  );
  const [users, setUsers] = useState<User[]>(
    () => getCached<User[]>("users") ?? []
  );
  const [loading, setLoading] = useState(
    () => getCached<Inspection[]>(inspectionCacheKey()) === undefined
  );
  const [error, setError] = useState<string | null>(null);

  // Detail Drawer
  const [selectedInspection, setSelectedInspection] =
    useState<Inspection | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  // Create Drawer State
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState<InspectionCategory>("fire_safety");
  const [inspectorId, setInspectorId] = useState("");
  const [items, setItems] = useState<DraftItem[]>(DEFAULT_ITEMS);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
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
      const [insList, actList, usrList] = await Promise.all([
        listInspections({ category: categoryFilter }),
        listActions(),
        listUsers(),
      ]);
      setError(null);
      setInspections(insList);
      setActions(actList);
      setUsers(usrList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat daftar inspeksi"
      );
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      listInspections({ category: categoryFilter }),
      listActions(),
      listUsers(),
    ])
      .then(([insList, actList, usrList]) => {
        if (!active) return;
        setError(null);
        setInspections(insList);
        setActions(actList);
        setUsers(usrList);
        if (focusId) {
          const found = insList.find((i) => i.id === focusId);
          if (found) {
            setSelectedInspection(found);
            setFocusId(null);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Gagal memuat daftar inspeksi"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categoryFilter, focusId]);

  const effectiveInspectorId =
    inspectorId ||
    users.find((u) => u.role === "hse_officer")?.id ||
    users[0]?.id ||
    "";

  const userMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const u of users) m[u.id] = u.name;
    return m;
  }, [users]);

  const actionsByInspection = useMemo(() => {
    const map: Record<string, CorrectiveAction[]> = {};
    for (const act of actions) {
      if (act.source_type === "inspection" && act.inspection_id) {
        if (!map[act.inspection_id]) map[act.inspection_id] = [];
        map[act.inspection_id].push(act);
      }
    }
    return map;
  }, [actions]);

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      { item_name: "", is_compliant: true, notes: "" },
    ]);
  };

  const removeItemRow = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateItemRow = (idx: number, patch: Partial<DraftItem>) => {
    setItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim() || !location.trim() || !effectiveInspectorId) {
      setFormError("Judul inspeksi, lokasi, dan inspektur wajib diisi.");
      return;
    }
    const cleanItems = items.filter((it) => it.item_name.trim() !== "");
    if (cleanItems.length === 0) {
      setFormError("Minimal harus ada 1 item checklist yang diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createInspection({
        title: title.trim(),
        location: location.trim(),
        category,
        inspector_id: effectiveInspectorId,
        items: cleanItems.map((it) => ({
          item_name: it.item_name.trim(),
          is_compliant: it.is_compliant,
          notes: it.notes.trim(),
        })),
      });
      setTitle("");
      setLocation("");
      setItems(DEFAULT_ITEMS);
      setCreateOpen(false);
      await loadData();
      showToast("Inspeksi berhasil disimpan", {
        description: `Kode: ${created.inspection_code}`,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan inspeksi"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      `safetix-inspections-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Kode",
        "Judul",
        "Lokasi",
        "Kategori",
        "Hasil",
        "Inspektur",
        "Total Item",
        "Item Patuh",
        "Tanggal",
      ],
      inspections.map((ins) => [
        ins.inspection_code,
        ins.title,
        ins.location,
        CATEGORY_LABELS[ins.category],
        ins.overall_result || "-",
        userMap[ins.inspector_id] || ins.inspector_id,
        ins.items.length,
        ins.items.filter((it) => it.is_compliant).length,
        ins.inspected_at || ins.created_at,
      ])
    );
    showToast("CSV inspeksi diunduh", { variant: "info" });
  };

  const totalItemsAll = inspections.reduce((sum, i) => sum + i.items.length, 0);
  const compliantItemsAll = inspections.reduce(
    (sum, i) => sum + i.items.filter((it) => it.is_compliant).length,
    0
  );
  const compliancePctAll =
    totalItemsAll > 0 ? Math.round((compliantItemsAll / totalItemsAll) * 1000) / 10 : 0;
  const findingsInspections = inspections.filter(
    (i) => i.overall_result && i.overall_result !== "pass"
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Safety Inspection"
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={inspections.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(11,25,16,0.05)] hover:border-line-strong hover:bg-white active:scale-[0.98] disabled:opacity-40 transition"
            >
              <DownloadSimple size={15} />
              <span>Export CSV</span>
            </button>
            {canCreateInspection && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D1A12] px-4 py-2 text-xs font-medium text-white hover:bg-[#14291C] active:scale-[0.98] transition shadow-sm"
              >
                <Plus size={14} weight="bold" />
                <span>Mulai Inspeksi</span>
              </button>
            )}
          </>
        }
      />

      <KpiStrip
        hero={{
          label: "Rata-rata Kepatuhan Checklist",
          value: `${compliancePctAll.toFixed(1)}%`,
          delta: (
            <>
              <ArrowUpRight size={13} weight="bold" />
              <span>
                {compliantItemsAll}/{totalItemsAll} item patuh
              </span>
            </>
          ),
          bars: [54, 72, 60, 88, 76],
        }}
        cards={[
          {
            label: "Total Sesi Inspeksi",
            value: inspections.length,
            suffix: "sesi",
            deltaTone: "positive",
            delta: <span>Audit lapangan terdokumentasi</span>,
            bars: [42, 64, 58, 76, 84],
            variant: "mixed",
          },
          {
            label: "Inspeksi dengan Temuan",
            value: findingsInspections,
            suffix: "perlu CAPA",
            deltaTone: findingsInspections > 0 ? "negative" : "positive",
            delta: (
              <>
                <ArrowDownRight size={13} weight="bold" />
                <span>Butuh tindak lanjut perbaikan</span>
              </>
            ),
            bars: [68, 44, 52, 74, 48],
            variant: "coral",
          },
        ]}
      />

      {/* Filter */}
      <div className="flex items-center justify-end">
        <select
          aria-label="Filter kategori inspeksi"
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as InspectionCategory | "")
          }
          className="rounded-full bg-[#0D1A12] px-3.5 py-1.5 text-xs font-medium text-white focus:outline-none cursor-pointer"
        >
          <option value="">Semua Kategori</option>
          {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
            <option key={val} value={val}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl border border-line bg-card"
            />
          ))}
        </div>
      ) : inspections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-card p-12 text-center">
          <ClipboardText size={32} className="mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Belum ada data inspeksi
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Klik tombol Mulai Inspeksi untuk mengisi checklist lapangan.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {inspections.map((ins) => {
            const total = ins.items.length;
            const compliant = ins.items.filter((it) => it.is_compliant).length;
            const pct = total > 0 ? Math.round((compliant / total) * 100) : 0;
            const linkedCapas = actionsByInspection[ins.id] ?? [];

            const nonCompliant = total - compliant;
            return (
              <section
                key={ins.id}
                onClick={() => setSelectedInspection(ins)}
                className="cursor-pointer rounded-2xl border border-line bg-card p-5 shadow-[0_1px_3px_rgba(11,25,16,0.06)] transition hover:border-emerald-700/50 hover:shadow-md"
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {ins.inspection_code}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {CATEGORY_LABELS[ins.category]}
                      </span>
                      <InspectionResultBadge result={ins.overall_result} />
                      {nonCompliant > 0 && (
                        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
                          {nonCompliant} temuan
                        </span>
                      )}
                      {linkedCapas.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                          <GitBranch size={12} />
                          <span>{linkedCapas.length} CAPA</span>
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {ins.title}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {ins.location} ·{" "}
                      {userMap[ins.inspector_id] || ins.inspector_id} ·{" "}
                      {formatDateTimeID(ins.inspected_at || ins.created_at)}
                    </p>
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-4 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="text-right">
                      <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {compliant}/{total} patuh ({pct}%)
                      </div>
                      <div className="mt-1 h-1.5 w-32 rounded-full bg-recessed overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {ins.overall_result !== "pass" && canCreateInspection && (
                      <Link
                        href={`/actions?new=1&source_type=inspection&source_id=${ins.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-[#edf2ef] active:scale-[0.98]"
                      >
                        <Wrench size={14} />
                        <span>Buat CAPA</span>
                      </Link>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Traceability Drawer Detail Inspeksi */}
      <SlideOverDrawer
        open={selectedInspection !== null}
        onClose={() => setSelectedInspection(null)}
        subtitle={selectedInspection?.inspection_code}
        title={selectedInspection?.title || ""}
        badge={
          selectedInspection && (
            <>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {CATEGORY_LABELS[selectedInspection.category]}
              </span>
              <InspectionResultBadge
                result={selectedInspection.overall_result}
              />
            </>
          )
        }
      >
        {selectedInspection && (
          <div className="space-y-6">
            <div className="rounded-xl border border-line bg-recessed/55 p-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Lokasi</span>
                <span className="font-medium text-slate-900">
                  {selectedInspection.location}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Waktu Inspeksi</span>
                <span className="font-mono text-slate-900">
                  {formatDateTimeID(
                    selectedInspection.inspected_at ||
                      selectedInspection.created_at
                  )}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block">Inspektur</span>
                <span className="font-medium text-slate-900">
                  {userMap[selectedInspection.inspector_id] ||
                    selectedInspection.inspector_id}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Detail Checklist ({selectedInspection.items.length} Item)
              </h3>
              <ul className="divide-y divide-line/60 rounded-xl border border-line overflow-hidden">
                {selectedInspection.items.map((item) => (
                  <li
                    key={item.id}
                    className="p-3.5 bg-white flex items-start gap-2.5"
                  >
                    {item.is_compliant ? (
                      <CheckCircle
                        size={17}
                        weight="fill"
                        className="text-emerald-600 shrink-0 mt-0.5"
                      />
                    ) : (
                      <XCircle
                        size={17}
                        weight="fill"
                        className="text-rose-600 shrink-0 mt-0.5"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800">
                        {item.item_name}
                      </p>
                      {item.notes && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-line space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GitBranch size={16} className="text-emerald-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Jejak Tindak Lanjut (CAPA)
                  </h3>
                </div>
                <Link
                  href={`/actions?new=1&source_type=inspection&source_id=${selectedInspection.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                >
                  <Plus size={14} weight="bold" />
                  <span>Tambah CAPA</span>
                </Link>
              </div>

              {(actionsByInspection[selectedInspection.id] ?? []).length ===
              0 ? (
                <div className="rounded-xl border border-dashed border-line-strong bg-recessed/45 p-5 text-center text-xs text-slate-500">
                  Belum ada Corrective Action yang terhubung ke inspeksi ini.
                </div>
              ) : (
                <div className="relative pl-4 border-l-2 border-emerald-300 space-y-3">
                  {(actionsByInspection[selectedInspection.id] ?? []).map(
                    (act) => (
                      <div
                        key={act.id}
                        className="rounded-xl border border-line bg-white p-3.5 space-y-1.5 shadow-[0_1px_2px_rgba(11,25,16,0.04)]"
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
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Slide-Over Mulai Inspeksi */}
      <SlideOverDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        subtitle="CHECKLIST INSPEKSI"
        title="Form Safety Inspection Baru"
        widthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-slate-700">
                Judul Inspeksi
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Inspeksi Mingguan APAR & Kelistrikan"
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Lokasi
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Workshop Utama"
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as InspectionCategory)
                }
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-slate-700">
                Inspektur Bertugas
              </label>
              <select
                value={effectiveInspectorId}
                onChange={(e) => setInspectorId(e.target.value)}
                className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Item Checklist Pemeriksaan
              </span>
              <button
                type="button"
                onClick={addItemRow}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
              >
                <Plus size={14} weight="bold" />
                <span>Tambah Item</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((row, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-line bg-recessed/55 p-3 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={row.item_name}
                      onChange={(e) =>
                        updateItemRow(idx, { item_name: e.target.value })
                      }
                      placeholder="Nama titik periksa..."
                      className="flex-1 rounded-lg border border-line-strong bg-white px-3 py-1.5 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateItemRow(idx, {
                            is_compliant: !row.is_compliant,
                          })
                        }
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                          row.is_compliant
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-rose-200 bg-rose-50 text-rose-800"
                        }`}
                      >
                        {row.is_compliant ? "Patuh" : "Temuan"}
                      </button>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-rose-600"
                          aria-label="Hapus item"
                        >
                          <Trash size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={row.notes}
                    onChange={(e) =>
                      updateItemRow(idx, { notes: e.target.value })
                    }
                    placeholder="Catatan temuan (opsional)..."
                    className="w-full rounded-lg border border-line-strong bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              ))}
            </div>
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
              {submitting ? "Menyimpan..." : "Simpan Hasil Inspeksi"}
            </button>
          </div>
        </form>
      </SlideOverDrawer>
    </div>
  );
}
