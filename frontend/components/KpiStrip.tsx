"use client";

import type { ReactNode } from "react";
import { MiniBarSparkline } from "./DashboardCharts";

export interface KpiHeroProps {
  label: string;
  value: string | number;
  suffix?: string;
  delta?: ReactNode;
  bars: number[];
}

export interface KpiCardProps {
  label: string;
  value: string | number;
  suffix?: string;
  delta?: ReactNode;
  deltaTone?: "positive" | "negative" | "neutral";
  bars: number[];
  variant?: "coral" | "mixed" | "emerald";
}

export function KpiStrip({
  hero,
  cards,
}: {
  hero: KpiHeroProps;
  cards: [KpiCardProps, KpiCardProps];
}) {
  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Card 1: Dark Forest Hero Metric */}
      <div
        className="rounded-2xl bg-[#0B1A11] text-white p-5 flex items-center justify-between gap-4 border border-[#1d3827] shadow-sm"
        style={{
          backgroundImage:
            "radial-gradient(220px circle at 100% 100%, rgba(34, 197, 94, 0.16), transparent 70%)",
        }}
      >
        <div className="space-y-1.5 min-w-0">
          <p className="text-xs text-emerald-100/65">{hero.label}</p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-2xl sm:text-[28px] font-semibold tabular-nums tracking-tight">
              {hero.value}
            </span>
            {hero.suffix && (
              <span className="font-mono text-sm text-emerald-100/50 tabular-nums">
                {hero.suffix}
              </span>
            )}
          </div>
          {hero.delta && (
            <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
              {hero.delta}
            </p>
          )}
        </div>
        <MiniBarSparkline bars={hero.bars} variant="emerald" />
      </div>

      {/* Cards 2 & 3: Crisp White Metric Cards */}
      {cards.map((card) => {
        const deltaColor =
          card.deltaTone === "negative"
            ? "text-rose-600"
            : card.deltaTone === "positive"
            ? "text-emerald-700"
            : "text-slate-500";

        return (
          <div
            key={card.label}
            className="rounded-2xl border border-line bg-card p-5 flex items-center justify-between gap-4 shadow-[0_1px_3px_rgba(11,25,16,0.06)]"
          >
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs text-slate-500">{card.label}</p>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-2xl sm:text-[28px] font-semibold tabular-nums text-slate-900">
                  {card.value}
                </span>
                {card.suffix && (
                  <span className="font-mono text-sm text-slate-400 tabular-nums">
                    {card.suffix}
                  </span>
                )}
              </div>
              {card.delta && (
                <p
                  className={`inline-flex items-center gap-1 text-[11px] font-medium ${deltaColor}`}
                >
                  {card.delta}
                </p>
              )}
            </div>
            <MiniBarSparkline
              bars={card.bars}
              variant={card.variant ?? "mixed"}
            />
          </div>
        );
      })}
    </section>
  );
}
