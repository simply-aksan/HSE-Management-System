"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle,
  ClockCounterClockwise,
  Database,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { getHealth, listActivity } from "@/lib/api";
import { getCached } from "@/lib/cache";
import type { ActivityItem, HealthStatus } from "@/lib/types";
import { KpiStrip } from "@/components/KpiStrip";
import { PageHeader } from "@/components/PageHeader";
import { formatDateTimeID } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";

const ENTITY_ROUTES: Record<ActivityItem["entity_type"], string> = {
  safety_report: "/reports",
  inspection: "/inspections",
  corrective_action: "/actions",
  work_permit: "/permits",
};

const ENTITY_LABELS: Record<ActivityItem["entity_type"], string> = {
  safety_report: "Laporan K3",
  inspection: "Inspeksi",
  corrective_action: "CAPA",
  work_permit: "Izin Kerja",
};

export default function SettingsPage() {
  const { showToast } = useToast();
  const [activity, setActivity] = useState<ActivityItem[]>(
    () => getCached<ActivityItem[]>("activity") ?? []
  );
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [loading, setLoading] = useState(
    () => getCached<ActivityItem[]>("activity") === undefined
  );

  // Local Workspace SLA Settings
  const [workspaceName, setWorkspaceName] = useState("Plant Operations");
  const [targetCompliance, setTargetCompliance] = useState("80");
  const [defaultCapaDays, setDefaultCapaDays] = useState("3");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("safetix_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.workspaceName) setWorkspaceName(parsed.workspaceName);
        if (parsed.targetCompliance)
          setTargetCompliance(String(parsed.targetCompliance));
        if (parsed.defaultCapaDays)
          setDefaultCapaDays(String(parsed.defaultCapaDays));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [actList, h] = await Promise.all([
        listActivity(),
        getHealth().catch(() => null),
      ]);
      setActivity(actList);
      setHealth(h);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSavePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(
        "safetix_settings",
        JSON.stringify({
          workspaceName,
          targetCompliance: Number(targetCompliance) || 80,
          defaultCapaDays: Number(defaultCapaDays) || 3,
        })
      );
      showToast("Pengaturan workspace disimpan", {
        description: `${workspaceName} · Target K3 ${targetCompliance}%`,
      });
    } catch {
      showToast("Gagal menyimpan preferensi lokal", { variant: "error" });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pengaturan & Audit Aktivitas"
        subtitle="Konfigurasi target SLA keselamatan, kesiapan migrasi Supabase, serta log aktivitas sistem secara real-time."
      />

      <KpiStrip
        hero={{
          label: "Mode Penyimpanan Aktif",
          value: health?.storage === "postgres" ? "PostgreSQL 17" : "In-Memory",
          delta: (
            <>
              <ArrowUpRight size={13} weight="bold" />
              <span>Siap migrasi ke Supabase via DATABASE_URL</span>
            </>
          ),
          bars: [60, 72, 84, 78, 95],
        }}
        cards={[
          {
            label: "Target Kepatuhan K3",
            value: `${targetCompliance}%`,
            deltaTone: "positive",
            delta: <span>Garis acuan grafik mingguan</span>,
            bars: [50, 68, 72, 80, 82],
            variant: "mixed",
          },
          {
            label: "Aktivitas Tercatat",
            value: activity.length,
            suffix: "event",
            deltaTone: "neutral",
            delta: <span>Lintas laporan, inspeksi, CAPA & PTW</span>,
            bars: [44, 62, 58, 74, 86],
            variant: "emerald",
          },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 5 cols: Preferences & Migration Readiness */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleSavePrefs}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={18} className="text-emerald-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Preferensi Workspace & SLA
              </h2>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Nama Workspace / Lokasi Pabrik
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Target Kepatuhan (%)
                </label>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={targetCompliance}
                  onChange={(e) => setTargetCompliance(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Default Tenggat CAPA (Hari)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={defaultCapaDays}
                  onChange={(e) => setDefaultCapaDays(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#0D1A12] px-4 py-2 text-xs font-medium text-white hover:bg-[#14291C] active:scale-[0.98] transition"
            >
              Simpan Preferensi
            </button>
          </form>

          <div className="rounded-2xl bg-[#DCE8DC] p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#112216]">
              <Database size={18} weight="bold" />
              <h2 className="text-sm font-semibold">
                Checklist Migrasi ke Supabase
              </h2>
            </div>
            <p className="text-xs text-[#3F5946] leading-relaxed">
              Seluruh skema memakai UUID dan SQL standar PostgreSQL 17 sehingga
              siap dipindahkan kapan saja:
            </p>
            <ul className="space-y-2 text-xs text-[#173320]">
              {[
                "backend/migrations/001_init.sql (Tabel inti K3)",
                "backend/migrations/002_seed.sql (Data awal 8 minggu)",
                "backend/migrations/003_permits.sql (Tabel Permit to Work)",
                "Ganti DATABASE_URL di backend/.env saat demo online",
              ].map((step) => (
                <li key={step} className="flex items-start gap-2">
                  <CheckCircle
                    size={15}
                    weight="fill"
                    className="text-emerald-800 shrink-0 mt-0.5"
                  />
                  <span className="font-mono text-[11px]">{step}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right 7 cols: Audit Activity Log */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <ClockCounterClockwise size={18} className="text-emerald-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Jejak Aktivitas Sistem (Audit Feed)
              </h2>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              25 terbaru
            </span>
          </div>

          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : activity.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada aktivitas terekam.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activity.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`${ENTITY_ROUTES[item.entity_type]}?focus=${item.id.replace(/^(rpt|ins|act)-/, "")}`}
                    className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-emerald-700">
                          {item.code}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {ENTITY_LABELS[item.entity_type]}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          [{item.status}]
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        Oleh {item.actor}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                      {formatDateTimeID(item.timestamp)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
