"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChartBar,
  ClipboardText,
  FileLock,
  GearSix,
  MagnifyingGlass,
  Plus,
  UsersThree,
  Warning,
  Wrench,
  X,
} from "@phosphor-icons/react";
import {
  actionCacheKey,
  inspectionCacheKey,
  listActions,
  listInspections,
  listPermits,
  listReports,
  permitCacheKey,
  reportCacheKey,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import type {
  CorrectiveAction,
  Inspection,
  SafetyReport,
  WorkPermit,
} from "@/lib/types";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface SearchItem {
  id: string;
  group: "Aksi Cepat" | "Laporan" | "Inspeksi" | "CAPA" | "Izin Kerja";
  code?: string;
  title: string;
  subtitle: string;
  href: string;
}

const QUICK_ACTIONS: SearchItem[] = [
  {
    id: "qa-dashboard",
    group: "Aksi Cepat",
    title: "Buka Dashboard K3",
    subtitle: "Ringkasan KPI keselamatan, tren & hotspot risiko",
    href: "/",
  },
  {
    id: "qa-new-report",
    group: "Aksi Cepat",
    title: "Buat Laporan Insiden / Near-Miss / Hazard",
    subtitle: "Catat temuan baru di lapangan",
    href: "/reports?new=1",
  },
  {
    id: "qa-new-inspection",
    group: "Aksi Cepat",
    title: "Mulai Safety Inspection Baru",
    subtitle: "Isi checklist inspeksi rutin",
    href: "/inspections?new=1",
  },
  {
    id: "qa-new-action",
    group: "Aksi Cepat",
    title: "Tambah Corrective Action (CAPA)",
    subtitle: "Tugaskan perbaikan dari temuan",
    href: "/actions?new=1",
  },
  {
    id: "qa-new-permit",
    group: "Aksi Cepat",
    title: "Ajukan Izin Kerja Risiko Tinggi (PTW)",
    subtitle: "Hot work, ketinggian, LOTO & ruang terbatas",
    href: "/permits?new=1",
  },
  {
    id: "qa-team",
    group: "Aksi Cepat",
    title: "Kelola Tim & Peran K3",
    subtitle: "Daftar personel & beban tugas CAPA",
    href: "/team",
  },
  {
    id: "qa-settings",
    group: "Aksi Cepat",
    title: "Pengaturan & Log Audit Aktivitas",
    subtitle: "Konfigurasi SLA & kesiapan migrasi Supabase",
    href: "/settings",
  },
];

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [reports, setReports] = useState<SafetyReport[]>(
    () => getCached<SafetyReport[]>(reportCacheKey()) ?? []
  );
  const [inspections, setInspections] = useState<Inspection[]>(
    () => getCached<Inspection[]>(inspectionCacheKey()) ?? []
  );
  const [actions, setActions] = useState<CorrectiveAction[]>(
    () => getCached<CorrectiveAction[]>(actionCacheKey()) ?? []
  );
  const [permits, setPermits] = useState<WorkPermit[]>(
    () => getCached<WorkPermit[]>(permitCacheKey()) ?? []
  );

  useEffect(() => {
    if (!open) return;
    let active = true;
    void Promise.all([
      listReports(),
      listInspections(),
      listActions(),
      listPermits(),
    ])
      .then(([r, i, a, p]) => {
        if (!active) return;
        setReports(r);
        setInspections(i);
        setActions(a);
        setPermits(p);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const items = useMemo<SearchItem[]>(() => {
    const q = query.trim().toLowerCase();
    const all: SearchItem[] = [
      ...QUICK_ACTIONS,
      ...reports.map((r) => ({
        id: `rpt-${r.id}`,
        group: "Laporan" as const,
        code: r.report_code,
        title: r.title,
        subtitle: `${r.location} · ${r.severity.toUpperCase()} · ${r.status}`,
        href: `/reports?focus=${r.id}`,
      })),
      ...inspections.map((ins) => ({
        id: `ins-${ins.id}`,
        group: "Inspeksi" as const,
        code: ins.inspection_code,
        title: ins.title,
        subtitle: `${ins.location} · ${ins.items.length} item checklist`,
        href: `/inspections?focus=${ins.id}`,
      })),
      ...actions.map((act) => ({
        id: `act-${act.id}`,
        group: "CAPA" as const,
        code: act.action_code,
        title: act.title,
        subtitle: `Prioritas ${act.priority} · Due ${act.due_date}`,
        href: `/actions?focus=${act.id}`,
      })),
      ...permits.map((ptw) => ({
        id: `ptw-${ptw.id}`,
        group: "Izin Kerja" as const,
        code: ptw.permit_code,
        title: ptw.title,
        subtitle: `${ptw.location} · ${ptw.status}`,
        href: `/permits?focus=${ptw.id}`,
      })),
    ];

    if (!q) return all.slice(0, 12);
    return all
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.subtitle.toLowerCase().includes(q) ||
          (it.code && it.code.toLowerCase().includes(q))
      )
      .slice(0, 14);
  }, [query, reports, inspections, actions, permits]);

  if (!open) return null;

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  const pick = (href: string) => {
    setQuery("");
    onClose();
    router.push(href);
  };

  const renderIcon = (group: SearchItem["group"], id: string) => {
    if (group === "Aksi Cepat") {
      if (id === "qa-dashboard")
        return <ChartBar size={16} className="text-emerald-700" />;
      if (id === "qa-team")
        return <UsersThree size={16} className="text-emerald-700" />;
      if (id === "qa-settings")
        return <GearSix size={16} className="text-emerald-700" />;
      return <Plus size={16} className="text-emerald-700" />;
    }
    if (group === "Laporan") return <Warning size={16} className="text-amber-600" />;
    if (group === "Inspeksi")
      return <ClipboardText size={16} className="text-slate-600" />;
    if (group === "Izin Kerja")
      return <FileLock size={16} className="text-emerald-700" />;
    return <Wrench size={16} className="text-slate-600" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/45 pt-16 sm:pt-24 px-4 no-print">
      <div className="fixed inset-0" onClick={handleClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pencarian Cepat Safetix HSE"
        className="relative w-full max-w-xl rounded-2xl border border-line bg-card shadow-2xl overflow-hidden animate-toast-in"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line/80 bg-[#edf2ef]">
          <MagnifyingGlass size={18} className="text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode dokumen (HAZ-2026...), lokasi, CAPA, atau aksi cepat..."
            className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup pencarian"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              Tidak ada hasil cocok untuk &ldquo;{query}&rdquo;.
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => pick(item.href)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                    {renderIcon(item.group, item.id)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {item.code && (
                        <span className="font-mono text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          {item.code}
                        </span>
                      )}
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {item.group} · {item.subtitle}
                    </p>
                  </div>
                </div>
                <ArrowRight size={14} className="text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500">
          <span>Ketik kode dokumen atau lokasi untuk lompat cepat</span>
          <span className="font-mono">ESC untuk tutup</span>
        </div>
      </div>
    </div>
  );
}
