"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import type { CorrectiveAction, Inspection, SafetyReport } from "@/lib/types";

// Mini vertical bar sparkline untuk 3 KPI cards di bagian atas
export function MiniBarSparkline({
  bars,
  variant = "emerald",
}: {
  bars: number[];
  variant?: "emerald" | "coral" | "mixed";
}) {
  const max = Math.max(1, ...bars);
  return (
    <div className="flex items-end gap-1.5 h-11 shrink-0" aria-hidden="true">
      {bars.map((val, idx) => {
        const hPct = Math.max(18, Math.round((val / max) * 100));
        const isLast = idx === bars.length - 1;
        let color = "bg-emerald-500";
        if (variant === "emerald") {
          color = isLast || idx % 2 === 0 ? "bg-emerald-500" : "bg-emerald-500/45";
        } else if (variant === "coral") {
          color = idx === 0 || isLast ? "bg-rose-500" : "bg-[#cfd9d2]";
        } else {
          color = isLast ? "bg-emerald-500" : idx === 1 ? "bg-emerald-400/80" : "bg-[#cfd9d2]";
        }
        return (
          <span
            key={idx}
            style={{ height: `${hPct}%` }}
            className={`w-1.5 rounded-t-sm transition-all ${color}`}
          />
        );
      })}
    </div>
  );
}

interface WeekBucket {
  label: string;
  compliancePct: number;
  findingsCount: number;
  subBars: number[];
  isRecent: boolean;
}

// Grafik batang mingguan (W1-W8) dengan garis target putus-putus & floating dark tooltip
export function WeeklySafetyIndexChart({
  inspections,
  reports,
  weeksCount,
}: {
  inspections: Inspection[];
  reports: SafetyReport[];
  weeksCount: 4 | 8;
}) {
  const buckets = useMemo<WeekBucket[]>(() => {
    const timestamps: number[] = [];
    for (const ins of inspections) {
      const t = new Date(ins.inspected_at || ins.created_at).getTime();
      if (!Number.isNaN(t)) timestamps.push(t);
    }
    for (const r of reports) {
      const t = new Date(r.occurred_at).getTime();
      if (!Number.isNaN(t)) timestamps.push(t);
    }
    const now =
      timestamps.length > 0
        ? Math.max(...timestamps) + 60 * 60 * 1000
        : Date.UTC(2026, 11, 5);
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const totalWeeks = 8;

    const result: WeekBucket[] = [];
    for (let i = totalWeeks - 1; i >= 0; i--) {
      const start = now - (i + 1) * weekMs;
      const end = now - i * weekMs;
      const weekLabel = `W${totalWeeks - i}`;

      const weekIns = inspections.filter((ins) => {
        const t = new Date(ins.inspected_at || ins.created_at).getTime();
        return t >= start && t < end;
      });
      const weekRpts = reports.filter((r) => {
        const t = new Date(r.occurred_at).getTime();
        return t >= start && t < end;
      });

      let totalItems = 0;
      let compliantItems = 0;
      for (const ins of weekIns) {
        totalItems += ins.items.length;
        compliantItems += ins.items.filter((it) => it.is_compliant).length;
      }

      const compliancePct =
        totalItems > 0 ? Math.round((compliantItems / totalItems) * 1000) / 10 : 72;

      // 4 sub-bars per minggu agar visual rapat & presisi seperti referensi
      const base = Math.max(20, Math.min(98, compliancePct));
      const subBars = [
        Math.max(18, Math.round(base * 0.55)),
        Math.max(24, Math.round(base)),
        Math.max(20, Math.round(base * 0.72)),
        Math.max(16, Math.round(Math.min(95, 35 + weekRpts.length * 16))),
      ];

      result.push({
        label: weekLabel,
        compliancePct,
        findingsCount: weekRpts.length,
        subBars,
        isRecent: totalWeeks - i >= 4,
      });
    }

    return weeksCount === 4 ? result.slice(4) : result;
  }, [inspections, reports, weeksCount]);

  const [activeWeek, setActiveWeek] = useState<string | null>(null);
  const highlighted =
    buckets.find((b) => b.label === activeWeek) ??
    buckets[Math.floor(buckets.length / 2)] ??
    buckets[buckets.length - 1];

  return (
    <div className="relative pt-7">
      {/* Y-Axis labels + dashed target line at 80% */}
      <div className="relative h-52 flex flex-col justify-between">
        {[100, 80, 60, 40, 20].map((tick) => (
          <div
            key={tick}
            className="flex items-center gap-3 text-[10px] font-mono text-slate-500"
          >
            <span className="w-6 text-right tabular-nums">{tick}</span>
            <div
              className={`flex-1 ${
                tick === 80
                  ? "border-t border-dashed border-slate-500/70"
                  : "border-t border-line/65"
              }`}
            />
          </div>
        ))}

        {/* Bars Overlay */}
        <div className="absolute inset-0 pl-9 pr-1 flex items-end justify-between gap-2 sm:gap-3">
          {buckets.map((bucket) => {
            const isSelected = highlighted?.label === bucket.label;
            return (
              <button
                key={bucket.label}
                type="button"
                onMouseEnter={() => setActiveWeek(bucket.label)}
                onClick={() => setActiveWeek(bucket.label)}
                className="group relative flex-1 h-full flex items-end justify-center gap-1 focus:outline-none"
              >
                {/* Floating Dark Tooltip Pill */}
                {isSelected && (
                  <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-lg bg-[#0D1A12] px-2.5 py-1 font-mono text-[10px] font-semibold text-white shadow-md">
                    {bucket.compliancePct.toFixed(1)}% K3
                  </div>
                )}

                {bucket.subBars.map((val, sIdx) => {
                  const isMain = sIdx === 1;
                  const barColor =
                    isSelected && isMain
                      ? "bg-[#0D1A12]"
                      : bucket.isRecent
                      ? isMain
                        ? "bg-emerald-500"
                        : "bg-emerald-400/80"
                      : isMain
                      ? "bg-slate-400/75"
                      : "bg-[#cfd9d2]";

                  return (
                    <span
                      key={sIdx}
                      style={{ height: `${val}%` }}
                      className={`w-1.5 sm:w-2 rounded-t-sm transition-all duration-300 ${barColor}`}
                    />
                  );
                })}
              </button>
            );
          })}
        </div>
      </div>

      {/* X-Axis Labels */}
      <div className="pl-9 pr-1 mt-2.5 flex justify-between text-[11px] font-mono text-slate-400">
        {buckets.map((b) => (
          <span
            key={b.label}
            className={`flex-1 text-center ${
              highlighted?.label === b.label
                ? "font-semibold text-slate-800"
                : ""
            }`}
          >
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// Inline SVG trend sparkline untuk baris tabel Area
export function AreaSparkline({
  points,
  positive,
}: {
  points: number[];
  positive: boolean;
}) {
  const width = 76;
  const height = 24;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);

  const coords = points
    .map((p, i) => {
      const x = (i / Math.max(1, points.length - 1)) * (width - 4) + 2;
      const y = height - 3 - ((p - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const stroke = positive ? "#16a34a" : "#e11d48";
  const fill = positive ? "rgba(22, 163, 74, 0.12)" : "rgba(225, 29, 72, 0.12)";
  const areaPoints = `2,${height - 2} ${coords} ${width - 2},${height - 2}`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <polygon points={areaPoints} fill={fill} />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

export interface AreaStats {
  area: string;
  sublabel: string;
  reportCount: number;
  openCount: number;
  compliancePct: number;
  totalActions: number;
  focusTag: string;
  focusColor: string;
  sparkPoints: number[];
  positiveTrend: boolean;
}

export function buildAreaStats(
  reports: SafetyReport[],
  inspections: Inspection[],
  actions: CorrectiveAction[]
): AreaStats[] {
  const areaMeta: Record<
    string,
    { sublabel: string; focusTag: string; focusColor: string }
  > = {
    "Gudang B": {
      sublabel: "Logistik & Panel",
      focusTag: "Kelistrikan & APAR",
      focusColor: "bg-amber-50 text-amber-800 border-amber-200/80",
    },
    "Workshop 1": {
      sublabel: "Fabrikasi & Las",
      focusTag: "APD & Mesin",
      focusColor: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
    },
    "Loading Dock": {
      sublabel: "Dermaga Truk",
      focusTag: "Traffic & Ramp",
      focusColor: "bg-orange-50 text-orange-800 border-orange-200/80",
    },
    "Area Boiler": {
      sublabel: "Utilitas Uap",
      focusTag: "Tekanan & Gas",
      focusColor: "bg-slate-100 text-slate-700 border-slate-200",
    },
  };

  const areas = new Set<string>(Object.keys(areaMeta));
  for (const r of reports) areas.add(r.location.trim() || "Area Umum");
  for (const i of inspections) areas.add(i.location.trim() || "Area Umum");

  const reportToArea: Record<string, string> = {};
  for (const r of reports) reportToArea[r.id] = r.location.trim() || "Area Umum";
  const insToArea: Record<string, string> = {};
  for (const i of inspections) insToArea[i.id] = i.location.trim() || "Area Umum";

  const list: AreaStats[] = [];
  for (const area of areas) {
    const areaReports = reports.filter(
      (r) => (r.location.trim() || "Area Umum") === area
    );
    const areaIns = inspections.filter(
      (i) => (i.location.trim() || "Area Umum") === area
    );
    const areaActions = actions.filter((a) => {
      if (a.safety_report_id) return reportToArea[a.safety_report_id] === area;
      if (a.inspection_id) return insToArea[a.inspection_id] === area;
      return false;
    });

    if (areaReports.length === 0 && areaIns.length === 0) continue;

    let totalItems = 0;
    let compliantItems = 0;
    for (const ins of areaIns) {
      totalItems += ins.items.length;
      compliantItems += ins.items.filter((it) => it.is_compliant).length;
    }

    const compliancePct =
      totalItems > 0 ? Math.round((compliantItems / totalItems) * 100) : 100;
    const openCount = areaReports.filter((r) => r.status !== "closed").length;
    const positiveTrend = compliancePct >= 75 && openCount <= 1;

    const meta = areaMeta[area] ?? {
      sublabel: "Zona Operasional",
      focusTag: "Keselamatan Umum",
      focusColor: "bg-slate-100 text-slate-700 border-slate-200",
    };

    const sparkPoints = positiveTrend
      ? [62, 68, 65, 76, 84, Math.max(75, compliancePct)]
      : [84, 78, 80, 70, 62, Math.min(72, compliancePct)];

    list.push({
      area,
      sublabel: meta.sublabel,
      reportCount: areaReports.length,
      openCount,
      compliancePct,
      totalActions: areaActions.length,
      focusTag: meta.focusTag,
      focusColor: meta.focusColor,
      sparkPoints,
      positiveTrend,
    });
  }

  return list.sort((a, b) => b.openCount - a.openCount || a.compliancePct - b.compliancePct);
}

// Kartu Gelap Site Risk Radar (kanan bawah seperti peta polusi di referensi)
export function SiteRiskRadarCard({
  areaStats,
  selectedArea,
  onSelectArea,
}: {
  areaStats: AreaStats[];
  selectedArea: string;
  onSelectArea: (area: string) => void;
}) {
  const activeStat =
    areaStats.find((s) => s.area === selectedArea) ?? areaStats[0];

  const zoneCoords: Record<
    string,
    { path: string; cx: number; cy: number }
  > = {
    "Gudang B": {
      path: "M24 38 L128 24 L144 96 L38 112 Z",
      cx: 84,
      cy: 68,
    },
    "Workshop 1": {
      path: "M138 24 L256 36 L246 106 L152 96 Z",
      cx: 198,
      cy: 66,
    },
    "Loading Dock": {
      path: "M38 122 L148 106 L158 176 L48 184 Z",
      cx: 98,
      cy: 146,
    },
    "Area Boiler": {
      path: "M156 106 L252 116 L264 182 L166 176 Z",
      cx: 210,
      cy: 145,
    },
  };

  return (
    <div
      className="relative rounded-2xl border border-[#1d3827] bg-[#0B1910] text-white p-5 sm:p-6 overflow-hidden flex flex-col justify-between min-h-[300px] shadow-sm"
      style={{
        backgroundImage:
          "radial-gradient(320px circle at 85% 90%, rgba(34, 197, 94, 0.18), transparent 65%)",
      }}
    >
      <div className="flex items-center justify-between gap-2 z-10">
        <h2 className="text-base font-semibold text-white">Site Risk Radar</h2>

        <select
          aria-label="Pilih zona pabrik"
          value={activeStat?.area || ""}
          onChange={(e) => onSelectArea(e.target.value)}
          className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white focus:outline-none"
        >
          {areaStats.map((s) => (
            <option key={s.area} value={s.area} className="text-slate-900">
              {s.area}
            </option>
          ))}
        </select>
      </div>

      {/* Stylized Plant Blueprint SVG */}
      <div className="relative my-3 flex items-center justify-center">
        <svg
          viewBox="0 0 290 205"
          className="w-full max-w-[300px] h-auto select-none"
        >
          {areaStats.map((stat, idx) => {
            const geom =
              zoneCoords[stat.area] ??
              Object.values(zoneCoords)[idx % 4];
            const isSelected = activeStat?.area === stat.area;
            const highRisk = stat.openCount >= 2 || stat.compliancePct < 70;

            const fill = isSelected
              ? highRisk
                ? "rgba(34, 197, 94, 0.85)"
                : "rgba(34, 197, 94, 0.72)"
              : highRisk
              ? "rgba(22, 163, 74, 0.42)"
              : "rgba(22, 163, 74, 0.22)";

            const stroke = isSelected
              ? "#86efac"
              : "rgba(134, 239, 172, 0.25)";

            return (
              <g
                key={stat.area}
                onClick={() => onSelectArea(stat.area)}
                className="cursor-pointer transition-opacity hover:opacity-95"
              >
                <path
                  d={geom.path}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 1.8 : 1}
                  strokeLinejoin="round"
                />
                <circle
                  cx={geom.cx}
                  cy={geom.cy}
                  r={isSelected ? 4 : 2.5}
                  fill={highRisk ? "#fde047" : "#dcfce7"}
                />
              </g>
            );
          })}
        </svg>

        {/* Floating Glass Callout Overlay matching reference */}
        {activeStat && (
          <Link
            href="/reports"
            className="absolute left-2 bottom-2 rounded-xl border border-white/15 bg-[#122619]/85 backdrop-blur-md px-3.5 py-2.5 shadow-xl hover:bg-[#16301f] transition"
          >
            <div className="flex items-center gap-4">
              <div>
                <div className="text-xs font-semibold text-white">
                  {activeStat.area}
                </div>
                <div className="text-[11px] text-emerald-100/65">
                  {activeStat.openCount > 1
                    ? `${activeStat.openCount} Temuan Aktif`
                    : "Risiko Terkendali"}
                </div>
              </div>
              <div className="flex items-center gap-1 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                <span>{activeStat.compliancePct}%</span>
                <ArrowUpRight size={14} />
              </div>
            </div>
          </Link>
        )}
      </div>
    </div>
  );
}
