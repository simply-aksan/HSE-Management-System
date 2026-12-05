"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle,
  ClipboardText,
  Plus,
  Trash,
  Wrench,
  X,
  XCircle,
} from "@phosphor-icons/react";
import {
  createInspection,
  inspectionCacheKey,
  listInspections,
  listUsers,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import type { Inspection, InspectionCategory, User } from "@/lib/types";
import {
  CATEGORY_LABELS,
  InspectionResultBadge,
  formatDateTimeID,
} from "@/components/StatusBadge";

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
  const [categoryFilter, setCategoryFilter] = useState<InspectionCategory | "">(
    ""
  );
  const [inspections, setInspections] = useState<Inspection[]>(
    () => getCached<Inspection[]>(inspectionCacheKey()) ?? []
  );
  const [users, setUsers] = useState<User[]>(
    () => getCached<User[]>("users") ?? []
  );
  const [loading, setLoading] = useState(
    () => getCached<Inspection[]>(inspectionCacheKey()) === undefined
  );
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState<InspectionCategory>("fire_safety");
  const [inspectorId, setInspectorId] = useState("");
  const [items, setItems] = useState<DraftItem[]>(DEFAULT_ITEMS);

  const loadData = useCallback(async () => {
    const key = inspectionCacheKey({ category: categoryFilter });
    if (getCached<Inspection[]>(key) === undefined) {
      setLoading(true);
    }
    setError(null);
    try {
      const [insList, usrList] = await Promise.all([
        listInspections({ category: categoryFilter }),
        listUsers(),
      ]);
      setInspections(insList);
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
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (users.length > 0 && !inspectorId) {
      const officer =
        users.find((u) => u.role === "hse_officer") || users[0];
      setInspectorId(officer.id);
    }
  }, [users, inspectorId]);

  const userMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const u of users) m[u.id] = u.name;
    return m;
  }, [users]);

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

    if (!title.trim() || !location.trim() || !inspectorId) {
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
      await createInspection({
        title: title.trim(),
        location: location.trim(),
        category,
        inspector_id: inspectorId,
        items: cleanItems.map((it) => ({
          item_name: it.item_name.trim(),
          is_compliant: it.is_compliant,
          notes: it.notes.trim(),
        })),
      });
      setTitle("");
      setLocation("");
      setItems(DEFAULT_ITEMS);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan inspeksi"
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
            Pemeriksaan Rutin Lapangan
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Safety Inspection Checklist
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-[65ch]">
            Catat hasil audit checklist rutin area kerja, kelayakan APD, APAR,
            dan mesin untuk menghitung tingkat kepatuhan otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 active:scale-[0.98] transition"
        >
          <Plus size={16} weight="bold" />
          <span>Mulai Inspeksi</span>
        </button>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2.5">
        <label
          htmlFor="cat-filter"
          className="text-xs font-medium text-slate-600"
        >
          Kategori:
        </label>
        <select
          id="cat-filter"
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as InspectionCategory | "")
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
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
              className="h-44 rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : inspections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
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

            return (
              <section
                key={ins.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {ins.inspection_code}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {CATEGORY_LABELS[ins.category]}
                      </span>
                      <InspectionResultBadge result={ins.overall_result} />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {ins.title}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Lokasi: {ins.location} · Inspektur:{" "}
                      {userMap[ins.inspector_id] || ins.inspector_id} ·{" "}
                      {formatDateTimeID(ins.inspected_at || ins.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <div className="font-mono text-sm font-semibold text-slate-900">
                        {compliant}/{total} patuh ({pct}%)
                      </div>
                      <div className="mt-1 h-1.5 w-32 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {ins.overall_result !== "pass" && (
                      <Link
                        href={`/actions?new=1&source_type=inspection&source_id=${ins.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98]"
                      >
                        <Wrench size={14} />
                        <span>Tindak Lanjut CAPA</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Checklist Items */}
                <ul className="divide-y divide-slate-100 bg-slate-50/40">
                  {ins.items.map((item) => (
                    <li
                      key={item.id}
                      className="px-5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm"
                    >
                      <div className="flex items-start gap-2.5">
                        {item.is_compliant ? (
                          <CheckCircle
                            size={18}
                            weight="fill"
                            className="text-emerald-600 shrink-0 mt-0.5"
                          />
                        ) : (
                          <XCircle
                            size={18}
                            weight="fill"
                            className="text-rose-600 shrink-0 mt-0.5"
                          />
                        )}
                        <div>
                          <p className="font-medium text-slate-800">
                            {item.item_name}
                          </p>
                          {item.notes && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              Catatan: {item.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          item.is_compliant
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {item.is_compliant ? "Patuh" : "Ada Temuan"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal Mulai Inspeksi */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <h2 className="text-base font-semibold text-slate-900">
                Form Safety Inspection Baru
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-5 overflow-y-auto"
            >
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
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
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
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
                    value={inspectorId}
                    onChange={(e) => setInspectorId(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dynamic Checklist Items */}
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
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={row.item_name}
                          onChange={(e) =>
                            updateItemRow(idx, { item_name: e.target.value })
                          }
                          placeholder="Nama titik periksa..."
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-emerald-600 focus:outline-none"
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
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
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
                  {submitting ? "Menyimpan..." : "Simpan Hasil Inspeksi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
