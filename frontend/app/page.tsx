"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ClipboardText,
  Plus,
  Printer,
  ShieldCheck,
  Warning,
  Wrench,
} from "@phosphor-icons/react";
import {
  actionCacheKey,
  getDashboardSummary,
  inspectionCacheKey,
  listActions,
  listInspections,
  listReports,
  listUsers,
  reportCacheKey,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import type {
  CorrectiveAction,
  DashboardSummary,
  Inspection,
  SafetyReport,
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
import {
  ComplianceRing,
  LocationRiskHotspots,
  WorkflowPipelineBar,
} from "@/components/DashboardCharts";

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(
    () => getCached<DashboardSummary>("dashboard") ?? null
  );
  const [reports, setReports] = useState<SafetyReport[]>(
    () => getCached<SafetyReport[]>(reportCacheKey()) ?? []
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
    () => getCached<DashboardSummary>("dashboard") === undefined
  );
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const [sumData, rptData, insData, actData, usrData] = await Promise.all([
        getDashboardSummary(),
        listReports(),
        listInspections(),
        listActions(),
        listUsers(),
      ]);
      setSummary(sumData);
      setReports(rptData);
      setInspections(insData);
      setActions(actData);
      setUsers(usrData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data dashboard"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const userMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of users) map[u.id] = u.name;
    return map;
  }, [users]);

  const reportTotal = summary?.reports.total ?? 0;

  return (
    <div className="space-y-8">
      {/* Header Asimetris */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Ringkasan Kepatuhan & Keselamatan
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Safety Performance Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-[65ch]">
            Pantau laporan insiden, near-miss, potensi bahaya, titik hotspot
            area kerja, dan progres penyelesaian tindakan perbaikan (CAPA).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition"
          >
            <Printer size={16} />
            <span>Cetak Ringkasan</span>
          </button>
          <Link
            href="/inspections?new=1"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition"
          >
            <ClipboardText size={16} />
            <span>Inspeksi Baru</span>
          </Link>
          <Link
            href="/reports?new=1"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 active:scale-[0.98] transition shadow-sm"
          >
            <Plus size={16} weight="bold" />
            <span>Laporkan Temuan</span>
          </Link>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-rose-900">
              Tidak dapat terhubung ke server backend
            </p>
            <p className="text-xs text-rose-700 mt-0.5">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadData(true)}
            className="self-start sm:self-auto rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100 active:scale-[0.98]"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !summary ? (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 h-44 rounded-2xl bg-white border border-slate-200" />
            <div className="lg:col-span-8 h-44 rounded-2xl bg-white border border-slate-200" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-72 rounded-2xl bg-white border border-slate-200" />
            <div className="lg:col-span-5 h-72 rounded-2xl bg-white border border-slate-200" />
          </div>
        </div>
      ) : (
        summary && (
          <>
            {/* Top Bento Strip: Compliance Gauge + 3 KPI Metrics */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Compliance Ring Card */}
              <div className="lg:col-span-4 rounded-2xl border border-slate-200/90 bg-white p-6 flex items-center gap-5">
                <ComplianceRing
                  percent={summary.inspections.compliant_item_rate_percent}
                />
                <div className="min-w-0 space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <ShieldCheck size={15} weight="fill" />
                    <span>Skor Kepatuhan K3</span>
                  </div>
                  <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                    {summary.inspections.compliant_item_rate_percent.toFixed(1)}
                    %
                  </p>
                  <p className="text-xs text-slate-500">
                    Dari {summary.inspections.completed} inspeksi selesai di
                    lapangan
                  </p>
                </div>
              </div>

              {/* Operational KPI Band */}
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200/90">
                <div className="bg-white p-6 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      Laporan Terbuka
                    </span>
                    <Warning size={16} className="text-amber-600" />
                  </div>
                  <div className="mt-4">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
                        {summary.reports.open_count}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        / {summary.reports.total} total
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {summary.reports.closed_count} laporan sudah ditutup
                    </p>
                  </div>
                </div>

                <div className="bg-white p-6 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      CAPA Aktif
                    </span>
                    <Wrench size={16} className="text-slate-600" />
                  </div>
                  <div className="mt-4">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
                        {summary.actions.open + summary.actions.in_progress}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        ({summary.actions.in_progress} berjalan)
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {summary.actions.closed} tindakan selesai diverifikasi
                    </p>
                  </div>
                </div>

                <div className="bg-white p-6 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      CAPA Terlambat
                    </span>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        summary.actions.overdue_count > 0
                          ? "bg-rose-600"
                          : "bg-emerald-500"
                      }`}
                    />
                  </div>
                  <div className="mt-4">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`font-mono text-3xl font-semibold tabular-nums ${
                          summary.actions.overdue_count > 0
                            ? "text-rose-700"
                            : "text-slate-900"
                        }`}
                      >
                        {summary.actions.overdue_count}
                      </span>
                      <span className="text-xs text-slate-500">
                        melewati tenggat
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {summary.actions.overdue_count === 0
                        ? "Seluruh tindakan masih sesuai jadwal"
                        : "Segera eskalasi ke PIC terkait"}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Analytics Row: Pipeline + Location Risk Hotspots + Breakdown */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 cols */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-6 space-y-6">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Alur Penyelesaian & Distribusi Risiko
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Progres penanganan temuan lapangan hingga penutupan CAPA
                    </p>
                  </div>

                  <WorkflowPipelineBar reports={reports} actions={actions} />

                  <div className="pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Berdasarkan Jenis Laporan
                      </p>
                      {[
                        {
                          key: "incident",
                          label: "Incident",
                          bar: "bg-rose-600",
                        },
                        {
                          key: "near_miss",
                          label: "Near-Miss",
                          bar: "bg-amber-500",
                        },
                        {
                          key: "hazard",
                          label: "Hazard",
                          bar: "bg-slate-700",
                        },
                      ].map((row) => {
                        const count = summary.reports.by_type[row.key] ?? 0;
                        const pct =
                          reportTotal > 0 ? (count / reportTotal) * 100 : 0;
                        return (
                          <div key={row.key} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-700 font-medium">
                                {row.label}
                              </span>
                              <span className="font-mono tabular-nums text-slate-600">
                                {count}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${row.bar} transition-all duration-500`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Tingkat Keparahan (Severity)
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {(
                          [
                            [
                              "critical",
                              "Critical",
                              "border-rose-200 bg-rose-50/50 text-rose-800",
                            ],
                            [
                              "high",
                              "High",
                              "border-orange-200 bg-orange-50/50 text-orange-800",
                            ],
                            [
                              "medium",
                              "Medium",
                              "border-amber-200 bg-amber-50/50 text-amber-800",
                            ],
                            [
                              "low",
                              "Low",
                              "border-slate-200 bg-slate-50 text-slate-700",
                            ],
                          ] as const
                        ).map(([key, label, cls]) => (
                          <div
                            key={key}
                            className={`rounded-xl border px-3.5 py-2.5 ${cls}`}
                          >
                            <div className="text-[11px] font-medium">
                              {label}
                            </div>
                            <div className="font-mono text-xl font-semibold tabular-nums mt-0.5">
                              {summary.reports.by_severity[key] ?? 0}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recent Reports */}
                <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">
                      Laporan Terbaru
                    </h2>
                    <Link
                      href="/reports"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 no-print"
                    >
                      <span>Lihat Semua</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>

                  {reports.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Belum ada laporan keselamatan tercatat.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {reports.slice(0, 5).map((rpt) => (
                        <li key={rpt.id}>
                          <Link
                            href={`/reports?focus=${rpt.id}`}
                            className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-slate-500">
                                  {rpt.report_code}
                                </span>
                                <ReportTypeBadge type={rpt.type} />
                                <SeverityBadge severity={rpt.severity} />
                              </div>
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {rpt.title}
                              </p>
                              <p className="text-xs text-slate-500">
                                {rpt.location} · Oleh{" "}
                                {userMap[rpt.reported_by] || rpt.reported_by} ·{" "}
                                {formatDateTimeID(rpt.occurred_at)}
                              </p>
                            </div>
                            <div className="shrink-0">
                              <ReportStatusBadge status={rpt.status} />
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Right 5 cols: Location Risk Hotspots + Active CAPA Queue */}
              <div className="lg:col-span-5 space-y-6">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-6">
                  <div className="mb-4">
                    <h2 className="text-base font-semibold text-slate-900">
                      Hotspot Risiko per Area
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Lokasi dengan akumulasi temuan laporan & inspeksi
                      terbanyak
                    </p>
                  </div>
                  <LocationRiskHotspots
                    reports={reports}
                    inspections={inspections}
                  />
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Antrean Corrective Action
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Diurutkan berdasarkan tenggat terdekat
                      </p>
                    </div>
                    <Link
                      href="/actions"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 no-print"
                    >
                      <span>Kelola CAPA</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>

                  {actions.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Tidak ada corrective action aktif.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {actions.slice(0, 6).map((act) => (
                        <li key={act.id} className="px-6 py-4 space-y-2">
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
                              PIC:{" "}
                              {userMap[act.assigned_to] || act.assigned_to}
                            </span>
                            <span className="font-mono tabular-nums">
                              Due: {formatDateID(act.due_date)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
