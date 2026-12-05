"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle,
  ClipboardText,
  Plus,
  Warning,
  Wrench,
} from "@phosphor-icons/react";
import {
  actionCacheKey,
  getDashboardSummary,
  listActions,
  listReports,
  listUsers,
  reportCacheKey,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import type {
  CorrectiveAction,
  DashboardSummary,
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

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(
    () => getCached<DashboardSummary>("dashboard") ?? null
  );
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
    () => getCached<DashboardSummary>("dashboard") === undefined
  );
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const [sumData, rptData, actData, usrData] = await Promise.all([
        getDashboardSummary(),
        listReports(),
        listActions(),
        listUsers(),
      ]);
      setSummary(sumData);
      setReports(rptData);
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
    loadData();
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
            Pantau laporan insiden, near-miss, potensi bahaya, tingkat kepatuhan
            inspeksi lapangan, dan penyelesaian tindakan perbaikan (CAPA).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/inspections"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition"
          >
            <ClipboardText size={16} />
            <span>Inspeksi Baru</span>
          </Link>
          <Link
            href="/reports?new=1"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 active:scale-[0.98] transition"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="bg-white p-6 space-y-3">
                <div className="h-3 w-24 rounded bg-slate-200" />
                <div className="h-8 w-16 rounded bg-slate-200" />
                <div className="h-3 w-36 rounded bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-72 rounded-2xl bg-white border border-slate-200" />
            <div className="lg:col-span-5 h-72 rounded-2xl bg-white border border-slate-200" />
          </div>
        </div>
      ) : (
        summary && (
          <>
            {/* KPI Strip - Unified hairline grid */}
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
              <div className="bg-white p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Laporan Terbuka
                  </span>
                  <Warning size={16} className="text-amber-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-semibold text-slate-900">
                    {summary.reports.open_count}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    / {summary.reports.total} total
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {summary.reports.closed_count} laporan sudah ditutup
                </p>
              </div>

              <div className="bg-white p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Kepatuhan Inspeksi
                  </span>
                  <CheckCircle size={16} className="text-emerald-700" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-semibold text-slate-900">
                    {summary.inspections.compliant_item_rate_percent.toFixed(1)}
                    %
                  </span>
                </div>
                <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        summary.inspections.compliant_item_rate_percent
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="bg-white p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    CAPA Aktif
                  </span>
                  <Wrench size={16} className="text-slate-600" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-semibold text-slate-900">
                    {summary.actions.open + summary.actions.in_progress}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    ({summary.actions.in_progress} dikerjakan)
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {summary.actions.closed} tindakan telah diverifikasi
                </p>
              </div>

              <div className="bg-white p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    CAPA Terlambat
                  </span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      summary.actions.overdue_count > 0
                        ? "bg-rose-600"
                        : "bg-emerald-500"
                    }`}
                  />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span
                    className={`font-mono text-3xl font-semibold ${
                      summary.actions.overdue_count > 0
                        ? "text-rose-700"
                        : "text-slate-900"
                    }`}
                  >
                    {summary.actions.overdue_count}
                  </span>
                  <span className="text-xs text-slate-500">melewati tenggat</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {summary.inspections.completed} inspeksi selesai tercatat
                </p>
              </div>
            </section>

            {/* Asymmetric Main Grid (7 / 5 split) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Breakdown & Recent Reports */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Distribusi Temuan Keselamatan
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Proporsi laporan berdasarkan kategori dan tingkat risiko
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Berdasarkan Jenis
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
                              <span className="font-mono text-slate-600">
                                {count}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${row.bar}`}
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
                            ["critical", "Critical", "border-rose-200 bg-rose-50/50 text-rose-800"],
                            ["high", "High", "border-orange-200 bg-orange-50/50 text-orange-800"],
                            ["medium", "Medium", "border-amber-200 bg-amber-50/50 text-amber-800"],
                            ["low", "Low", "border-slate-200 bg-slate-50 text-slate-700"],
                          ] as const
                        ).map(([key, label, cls]) => (
                          <div
                            key={key}
                            className={`rounded-xl border px-3.5 py-2.5 ${cls}`}
                          >
                            <div className="text-[11px] font-medium">
                              {label}
                            </div>
                            <div className="font-mono text-xl font-semibold mt-0.5">
                              {summary.reports.by_severity[key] ?? 0}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recent Reports */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">
                      Laporan Terbaru
                    </h2>
                    <Link
                      href="/reports"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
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
                        <li
                          key={rpt.id}
                          className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-medium text-slate-500">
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
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Right Column: Active CAPA Queue */}
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white overflow-hidden">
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
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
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
                          <span className="font-mono text-xs font-medium text-slate-500">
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
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
