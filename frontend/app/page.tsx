"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle,
  DotsThreeVertical,
  Plus,
  Printer,
  ShieldCheck,
  Wrench,
} from "@phosphor-icons/react";
import {
  actionCacheKey,
  getDashboardSummary,
  inspectionCacheKey,
  listActions,
  listInspections,
  listReports,
  reportCacheKey,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import type {
  CorrectiveAction,
  DashboardSummary,
  Inspection,
  SafetyReport,
} from "@/lib/types";
import {
  AreaSparkline,
  MiniBarSparkline,
  SiteRiskRadarCard,
  WeeklySafetyIndexChart,
  buildAreaStats,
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
  const [loading, setLoading] = useState(
    () => getCached<DashboardSummary>("dashboard") === undefined
  );
  const [error, setError] = useState<string | null>(null);

  // Interactive controls
  const [weeksCount, setWeeksCount] = useState<4 | 8>(8);
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [radarArea, setRadarArea] = useState<string>("Gudang B");

  const loadData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const [sumData, rptData, insData, actData] = await Promise.all([
        getDashboardSummary(),
        listReports(),
        listInspections(),
        listActions(),
      ]);
      setSummary(sumData);
      setReports(rptData);
      setInspections(insData);
      setActions(actData);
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

  const areaStats = useMemo(
    () => buildAreaStats(reports, inspections, actions),
    [reports, inspections, actions]
  );

  const visibleAreaStats = useMemo(() => {
    if (areaFilter === "all") return areaStats;
    return areaStats.filter((s) => s.area === areaFilter);
  }, [areaStats, areaFilter]);

  const preventiveCount =
    (summary?.reports.by_type["hazard"] ?? 0) +
    (summary?.reports.by_type["near_miss"] ?? 0);
  const correctiveClosedCount = summary?.actions.closed ?? 0;
  const totalVerifiedOps =
    (summary?.inspections.completed ?? 0) +
    (summary?.reports.closed_count ?? 0) +
    correctiveClosedCount;

  return (
    <div className="space-y-5">
      {/* Top Bar matching reference */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Operasional K3, inspeksi lapangan, dan penyelesaian tindakan
            perbaikan
          </p>
        </div>

        <div className="flex items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            title="Cetak ringkasan dashboard"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 active:scale-[0.96] transition"
          >
            <Printer size={16} />
          </button>
          <Link
            href="/reports?new=1"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D1A12] px-4 py-2 text-xs font-medium text-white hover:bg-[#14291C] active:scale-[0.98] transition shadow-sm"
          >
            <Plus size={14} weight="bold" />
            <span>Laporkan Temuan</span>
          </Link>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-rose-900">
              Tidak dapat terhubung ke server backend
            </p>
            <p className="text-xs text-rose-700 mt-0.5">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadData(true)}
            className="self-start sm:self-auto rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-32 rounded-2xl bg-white border border-slate-200/80"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 h-72 rounded-2xl bg-white border border-slate-200/80" />
            <div className="lg:col-span-4 h-72 rounded-2xl bg-[#DCE7DC]" />
          </div>
        </div>
      ) : (
        summary && (
          <>
            {/* Row 1: 3-Card KPI Strip (1 Dark Hero + 2 Crisp White) */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 1: Dark Forest Hero Metric */}
              <div
                className="rounded-2xl bg-[#0B1A11] text-white p-5 flex items-center justify-between gap-4 shadow-sm"
                style={{
                  backgroundImage:
                    "radial-gradient(220px circle at 100% 100%, rgba(34, 197, 94, 0.16), transparent 70%)",
                }}
              >
                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs text-emerald-100/65">
                    Safety Compliance Rate
                  </p>
                  <p className="font-mono text-2xl sm:text-[28px] font-semibold tabular-nums tracking-tight">
                    {summary.inspections.compliant_item_rate_percent.toFixed(1)}
                    %
                  </p>
                  <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                    <ArrowUpRight size={13} weight="bold" />
                    <span>
                      {summary.inspections.completed} inspeksi lapangan selesai
                    </span>
                  </p>
                </div>
                <MiniBarSparkline
                  bars={[52, 68, 45, 86, 74]}
                  variant="emerald"
                />
              </div>

              {/* Card 2: Open Safety Reports */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 flex items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs text-slate-500">Laporan Keselamatan</p>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-2xl sm:text-[28px] font-semibold tabular-nums text-slate-900">
                      {summary.reports.open_count}
                    </span>
                    <span className="font-mono text-sm text-slate-400 tabular-nums">
                      /{summary.reports.total} aktif
                    </span>
                  </div>
                  <p className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600">
                    <ArrowDownRight size={13} weight="bold" />
                    <span>
                      {summary.reports.by_severity["high"] +
                        summary.reports.by_severity["critical"]}{" "}
                      berisiko tinggi/kritis
                    </span>
                  </p>
                </div>
                <MiniBarSparkline bars={[80, 48, 36, 70, 58]} variant="coral" />
              </div>

              {/* Card 3: CAPA Completion */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 flex items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs text-slate-500">
                    Penyelesaian CAPA
                  </p>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-2xl sm:text-[28px] font-semibold tabular-nums text-slate-900">
                      {summary.actions.closed}
                    </span>
                    <span className="font-mono text-sm text-slate-400 tabular-nums">
                      /{summary.actions.total} selesai
                    </span>
                  </div>
                  <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <ArrowUpRight size={13} weight="bold" />
                    <span>
                      {summary.actions.overdue_count === 0
                        ? "Semua masih on-schedule"
                        : `${summary.actions.overdue_count} lewat tenggat`}
                    </span>
                  </p>
                </div>
                <MiniBarSparkline bars={[40, 62, 34, 88, 72]} variant="mixed" />
              </div>
            </section>

            {/* Row 2: 8/4 Split (Weekly Safety Index + Sage Summary Card) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Safety Compliance Index
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tren kepatuhan inspeksi & temuan mingguan (target 80%)
                    </p>
                  </div>

                  <select
                    aria-label="Rentang minggu"
                    value={weeksCount}
                    onChange={(e) =>
                      setWeeksCount(Number(e.target.value) as 4 | 8)
                    }
                    className="rounded-full bg-[#0D1A12] px-3.5 py-1.5 text-xs font-medium text-white focus:outline-none cursor-pointer"
                  >
                    <option value={8}>8 minggu</option>
                    <option value={4}>4 minggu</option>
                  </select>
                </div>

                <WeeklySafetyIndexChart
                  inspections={inspections}
                  reports={reports}
                  weeksCount={weeksCount}
                />
              </div>

              {/* Sage Green Summary Card matching reference */}
              <div className="lg:col-span-4 rounded-2xl bg-[#DCE8DC] p-6 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-4xl font-semibold tracking-tight tabular-nums text-[#0F1F14]">
                      {totalVerifiedOps}
                    </span>
                    <span className="text-sm font-medium uppercase tracking-wide text-[#3F5946]">
                      Aksi K3
                    </span>
                  </div>
                  <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-800">
                    <ArrowUpRight size={14} weight="bold" />
                    <span>Terverifikasi tuntas di seluruh area</span>
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#C6D9C6] text-[#173320]">
                      <ShieldCheck size={19} weight="regular" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#112216]">
                        Deteksi Preventif
                      </div>
                      <div className="font-mono text-xs text-[#45614D] tabular-nums">
                        {preventiveCount} HAZARD & NEAR-MISS
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#C6D9C6] text-[#173320]">
                      <Wrench size={19} weight="regular" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#112216]">
                        Tindakan Korektif
                      </div>
                      <div className="font-mono text-xs text-[#45614D] tabular-nums">
                        {correctiveClosedCount} CAPA SELESAI
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Row 3: 7/5 Split (Area Safety Table with Sparklines + Dark Site Risk Radar) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left 7 cols: Performance by Area Table */}
              <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    Safety Performance by Area
                  </h2>
                  <select
                    aria-label="Filter area"
                    value={areaFilter}
                    onChange={(e) => setAreaFilter(e.target.value)}
                    className="rounded-full bg-[#0D1A12] px-3.5 py-1.5 text-xs font-medium text-white focus:outline-none cursor-pointer"
                  >
                    <option value="all">Semua area</option>
                    {areaStats.map((s) => (
                      <option key={s.area} value={s.area}>
                        {s.area}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-400">
                        <th className="pb-2.5 pr-3 font-medium">Area</th>
                        <th className="pb-2.5 px-2 font-medium">Temuan</th>
                        <th className="pb-2.5 px-2 font-medium">Patuh</th>
                        <th className="pb-2.5 px-2 font-medium">Tren</th>
                        <th className="pb-2.5 px-2 font-medium">Fokus Risiko</th>
                        <th className="pb-2.5 pl-2 font-medium text-right">
                          CAPA
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {visibleAreaStats.map((row) => (
                        <tr
                          key={row.area}
                          onClick={() => setRadarArea(row.area)}
                          className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                        >
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                                  row.openCount > 1
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {row.area.slice(0, 2).toUpperCase()}
                              </span>
                              <div>
                                <div className="font-semibold text-slate-900">
                                  {row.area}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {row.sublabel}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2 font-mono tabular-nums text-slate-700">
                            {row.reportCount} ({row.openCount} open)
                          </td>
                          <td className="py-3 px-2 font-mono tabular-nums font-semibold text-slate-900">
                            {row.compliancePct}%
                          </td>
                          <td className="py-3 px-2">
                            <AreaSparkline
                              points={row.sparkPoints}
                              positive={row.positiveTrend}
                            />
                          </td>
                          <td className="py-3 px-2">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${row.focusColor}`}
                            >
                              {row.focusTag}
                            </span>
                          </td>
                          <td className="py-3 pl-2 text-right font-mono tabular-nums text-slate-700">
                            <span className="inline-flex items-center gap-1">
                              <span>{row.totalActions} CAPA</span>
                              <DotsThreeVertical
                                size={14}
                                className="text-slate-400"
                              />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-emerald-600" />
                    <span>Klik baris area untuk menyorot di Site Radar</span>
                  </span>
                  <Link
                    href="/reports"
                    className="font-medium text-emerald-700 hover:text-emerald-800"
                  >
                    Buka Semua Laporan →
                  </Link>
                </div>
              </div>

              {/* Right 5 cols: Dark Site Risk Radar */}
              <div className="lg:col-span-5">
                <SiteRiskRadarCard
                  areaStats={areaStats}
                  selectedArea={radarArea}
                  onSelectArea={setRadarArea}
                />
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
