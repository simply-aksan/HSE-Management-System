"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChartBar,
  ClipboardText,
  List,
  MagnifyingGlass,
  ShieldCheck,
  Warning,
  Wrench,
  X,
} from "@phosphor-icons/react";
import { getHealth, prefetchCoreHSEData } from "@/lib/api";
import type { HealthStatus } from "@/lib/types";
import { CommandPalette } from "./CommandPalette";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard K3", icon: ChartBar },
  { href: "/reports", label: "Insiden & Hazard", icon: Warning },
  { href: "/inspections", label: "Safety Inspection", icon: ClipboardText },
  { href: "/actions", label: "Corrective Action", icon: Wrench },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    for (const item of NAV_ITEMS) {
      router.prefetch(item.href);
    }
    prefetchCoreHSEData();

    let active = true;
    const check = async () => {
      try {
        const res = await getHealth();
        if (active) {
          setHealth(res);
          setHealthError(false);
        }
      } catch {
        if (active) setHealthError(true);
      }
    };
    check();
    const timer = setInterval(check, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navLinks = (onNavigate?: () => void) => (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-600/15"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
            }`}
          >
            <Icon
              size={18}
              weight={active ? "fill" : "regular"}
              className={active ? "text-emerald-700" : "text-slate-500"}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const statusPill = (
    <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-slate-700">API Backend</span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
          <span
            className={`h-2 w-2 rounded-full ${
              healthError
                ? "bg-rose-500"
                : health
                ? "bg-emerald-500"
                : "bg-slate-300"
            }`}
          />
          {healthError
            ? "Offline"
            : health
            ? health.storage === "postgres"
              ? "Postgres"
              : "Memory"
            : "Checking..."}
        </span>
      </div>
      {healthError && (
        <p className="mt-1 text-[11px] text-rose-600">
          Jalankan <code className="font-mono">go run .</code> di{" "}
          <code className="font-mono">backend/</code>
        </p>
      )}
    </div>
  );

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-[#f6f7f9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/90 bg-white no-print">
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-slate-100">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <ShieldCheck size={20} weight="bold" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-slate-900">
              Safetix HSE
            </div>
            <div className="text-[11px] text-slate-500">
              Safety Operations Console
            </div>
          </div>
        </div>

        <div className="px-3 pt-4 pb-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <MagnifyingGlass size={14} />
              <span>Cari cepat...</span>
            </span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
              Ctrl K
            </kbd>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2">{navLinks()}</div>

        <div className="p-3 border-t border-slate-100">{statusPill}</div>
      </aside>

      {/* Mobile Topbar */}
      <header className="lg:hidden sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <ShieldCheck size={18} weight="bold" />
            </div>
            <span className="text-sm font-semibold text-slate-900">
              Safetix HSE
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              aria-label="Pencarian cepat"
            >
              <MagnifyingGlass size={18} />
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 active:scale-[0.98]"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X size={18} /> : <List size={18} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-100 px-4 py-3 space-y-3 bg-white">
            {navLinks(() => setMobileOpen(false))}
            {statusPill}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </div>
      </main>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
}
