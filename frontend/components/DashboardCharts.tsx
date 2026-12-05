"use client";

import { useMemo, useState } from "react";
import type { CorrectiveAction, Inspection, SafetyReport } from "@/lib/types";

export function ComplianceRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 85
      ? "#047857" // emerald-700
      : clamped >= 60
      ? "#d97706" // amber-600
      : "#be123c"; // rose-700

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width="112"
        height="112"
        viewBox="0 0 112 112"
        className="-rotate-90"
        aria-label={`Tingkat kepatuhan ${clamped.toFixed(1)}%`}
      >
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="10"
        />
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-xl font-semibold tabular-nums text-slate-900">
          {clamped.toFixed(0)}%
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
          Patuh
        </span>
      </div>
    </div>
  );
}

interface RiskHotspot {
  location: string;
  total: number;
  highOrCritical: number;
  openFindings: number;
}

export function LocationRiskHotspots({
  reports,
  inspections,
}: {
  reports: SafetyReport[];
  inspections: Inspection[];
}) {
  const hotspots = useMemo<RiskHotspot[]>(() => {
    const map = new Map<string, RiskHotspot>();
    const ensure = (loc: string) => {
      const key = loc.trim() || "Area Umum";
      let entry = map.get(key);
      if (!entry) {
        entry = {
          location: key,
          total: 0,
          highOrCritical: 0,
          openFindings: 0,
        };
        map.set(key, entry);
      }
      return entry;
    };

    for (const r of reports) {
      const e = ensure(r.location);
      e.total += 1;
      if (r.severity === "high" || r.severity === "critical") {
        e.highOrCritical += 1;
      }
      if (r.status !== "closed") {
        e.openFindings += 1;
      }
    }

    for (const ins of inspections) {
      const nonCompliant = ins.items.filter((it) => !it.is_compliant).length;
      if (nonCompliant > 0) {
        const e = ensure(ins.location);
        e.total += nonCompliant;
        e.openFindings += nonCompliant;
      }
    }

    return Array.from(map.values())
      .sort((a, b) => b.openFindings - a.openFindings || b.total - a.total)
      .slice(0, 5);
  }, [reports, inspections]);

  const maxTotal = Math.max(1, ...hotspots.map((h) => h.total));

  if (hotspots.length === 0) {
    return (
      <p className="text-xs text-slate-500 py-4">
        Belum ada titik risiko area yang tercatat.
      </p>
    );
  }

  return (
    <div className="space-y-3.5">
      {hotspots.map((h) => {
        const widthPct = Math.max(12, Math.round((h.total / maxTotal) * 100));
        const hasSevere = h.highOrCritical > 0;
        return (
          <div key={h.location} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-800 truncate">
                {h.location}
              </span>
              <span className="font-mono tabular-nums text-slate-500 shrink-0">
                {h.openFindings} aktif · {h.total} temuan
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  hasSevere ? "bg-amber-500" : "bg-emerald-600"
                }`}
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WorkflowPipelineBar({
  reports,
  actions,
}: {
  reports: SafetyReport[];
  actions: CorrectiveAction[];
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const reportStages = [
    {
      key: "open",
      label: "Open",
      count: reports.filter((r) => r.status === "open").length,
      color: "bg-amber-500",
    },
    {
      key: "investigating",
      label: "Investigasi",
      count: reports.filter((r) => r.status === "investigating").length,
      color: "bg-sky-500",
    },
    {
      key: "action_required",
      label: "Perlu Tindakan",
      count: reports.filter((r) => r.status === "action_required").length,
      color: "bg-orange-500",
    },
    {
      key: "closed",
      label: "Selesai",
      count: reports.filter((r) => r.status === "closed").length,
      color: "bg-emerald-600",
    },
  ];

  const actionStages = [
    {
      key: "open",
      label: "Open",
      count: actions.filter((a) => a.status === "open").length,
      color: "bg-amber-500",
    },
    {
      key: "in_progress",
      label: "Dikerjakan",
      count: actions.filter((a) => a.status === "in_progress").length,
      color: "bg-sky-500",
    },
    {
      key: "pending_verification",
      label: "Verifikasi",
      count: actions.filter((a) => a.status === "pending_verification").length,
      color: "bg-orange-500",
    },
    {
      key: "closed",
      label: "Ditutup",
      count: actions.filter((a) => a.status === "closed").length,
      color: "bg-emerald-600",
    },
  ];

  const renderBar = (
    title: string,
    total: number,
    stages: typeof reportStages
  ) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{title}</span>
        <span className="font-mono tabular-nums text-slate-500">
          {total} item
        </span>
      </div>
      <div className="flex h-3 w-full rounded-full bg-slate-100 overflow-hidden gap-0.5">
        {total === 0 ? (
          <div className="w-full bg-slate-100" />
        ) : (
          stages.map((st) => {
            if (st.count === 0) return null;
            const pct = (st.count / total) * 100;
            const id = `${title}-${st.key}`;
            return (
              <div
                key={st.key}
                onMouseEnter={() => setHovered(id)}
                onMouseLeave={() => setHovered(null)}
                style={{ width: `${pct}%` }}
                className={`h-full ${st.color} transition-opacity ${
                  hovered && hovered !== id ? "opacity-55" : "opacity-100"
                }`}
                title={`${st.label}: ${st.count}`}
              />
            );
          })
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
        {stages.map((st) => (
          <span key={st.key} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${st.color}`} />
            <span>{st.label}:</span>
            <span className="font-mono tabular-nums font-medium text-slate-700">
              {st.count}
            </span>
          </span>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {renderBar("Alur Penanganan Laporan", reports.length, reportStages)}
      {renderBar("Alur Penyelesaian CAPA", actions.length, actionStages)}
    </div>
  );
}
