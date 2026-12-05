"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CaretDown,
  ChartBar,
  ClipboardText,
  FileLock,
  GearSix,
  List,
  MagnifyingGlass,
  SignOut,
  Sparkle,
  UsersThree,
  Warning,
  Wrench,
  X,
} from "@phosphor-icons/react";
import { getDashboardSummary, getHealth, prefetchCoreHSEData } from "@/lib/api";
import { getCached } from "@/lib/cache";
import type { DashboardSummary, HealthStatus } from "@/lib/types";
import { isAuthRoute, useAuth } from "./AuthProvider";
import { CommandPalette } from "./CommandPalette";
import { ROLE_LABELS } from "./StatusBadge";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: ChartBar },
  { href: "/reports", label: "Insiden & Hazard", icon: Warning },
  { href: "/inspections", label: "Safety Inspection", icon: ClipboardText },
  { href: "/actions", label: "Corrective Action", icon: Wrench },
  { href: "/permits", label: "Izin Kerja (PTW)", icon: FileLock },
  { href: "/team", label: "Tim & Peran", icon: UsersThree },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [summary, setSummary] = useState<DashboardSummary | null>(
    () => getCached<DashboardSummary>("dashboard") ?? null
  );

  const onAuthPage = isAuthRoute(pathname);

  useEffect(() => {
    if (onAuthPage || !user) return;
    for (const item of NAV_ITEMS) {
      router.prefetch(item.href);
    }
    router.prefetch("/settings");
    prefetchCoreHSEData();

    let active = true;
    const check = async () => {
      try {
        const [h, sum] = await Promise.all([
          getHealth(),
          getDashboardSummary().catch(() => null),
        ]);
        if (active) {
          setHealth(h);
          setHealthError(false);
          if (sum) setSummary(sum);
        }
      } catch {
        if (active) setHealthError(true);
      }
    };
    void check();
    const timer = setInterval(check, 45000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [router, onAuthPage, user]);

  useEffect(() => {
    if (onAuthPage || !user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onAuthPage, user]);

  if (onAuthPage) {
    return <>{children}</>;
  }

  if (authLoading || !user) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#09130C] text-emerald-100/70 text-xs font-mono">
        Memuat sesi SafetixHSE...
      </div>
    );
  }

  const openReportsCount = summary?.reports.open_count ?? 0;
  const overdueCount = summary?.actions.overdue_count ?? 0;
  const initials = user.name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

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
            className={`group flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${
              active
                ? "bg-white/[0.11] text-white ring-1 ring-white/15 shadow-sm"
                : "text-emerald-100/65 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-3">
              <Icon
                size={17}
                weight={active ? "fill" : "regular"}
                className={
                  active
                    ? "text-emerald-400"
                    : "text-emerald-100/50 group-hover:text-emerald-300"
                }
              />
              <span>{item.label}</span>
            </span>

            {item.href === "/reports" && openReportsCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 font-mono text-[10px] font-bold text-[#07120A]">
                {openReportsCount}
              </span>
            )}
            {item.href === "/actions" && overdueCount > 0 && (
              <span className="inline-flex items-center rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-400/25">
                {overdueCount} Due
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const sidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div className="space-y-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-1"
        >
          <span className="flex items-end gap-[3px]" aria-hidden="true">
            <span className="h-3.5 w-1 rounded-full bg-emerald-500" />
            <span className="h-4.5 w-1 rounded-full bg-emerald-400" />
            <span className="h-2.5 w-1 rounded-full bg-emerald-500/70" />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-white">
            SafetixHSE
          </span>
        </Link>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-700 text-[#07120A]">
              <Sparkle size={14} weight="fill" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] text-emerald-100/50 leading-none">
                Site Workspace
              </div>
              <div className="text-xs font-medium text-white truncate mt-1">
                Plant Operations
              </div>
            </div>
          </div>
          <CaretDown size={13} className="text-emerald-100/45 shrink-0" />
        </div>

        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            setPaletteOpen(true);
          }}
          className="w-full flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-emerald-100/50 hover:bg-white/[0.08] hover:text-white transition"
        >
          <span className="inline-flex items-center gap-2">
            <MagnifyingGlass size={14} />
            <span>Search for...</span>
          </span>
          <kbd className="rounded-md border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-emerald-100/70">
            Ctrl K
          </kbd>
        </button>

        <div className="space-y-2">
          <p className="px-2 text-[10px] font-semibold uppercase tracking-widest text-emerald-100/35">
            Navigation
          </p>
          {navLinks(onNavigate)}
        </div>
      </div>

      {/* Bottom Settings, Status & Active Authenticated User */}
      <div className="space-y-2.5 pt-3 border-t border-white/10">
        <Link
          href="/settings"
          prefetch={true}
          onClick={onNavigate}
          className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
            pathname.startsWith("/settings")
              ? "bg-white/[0.11] text-white ring-1 ring-white/15"
              : "text-emerald-100/65 hover:bg-white/[0.06] hover:text-white"
          }`}
        >
          <GearSix
            size={17}
            weight={pathname.startsWith("/settings") ? "fill" : "regular"}
            className={
              pathname.startsWith("/settings")
                ? "text-emerald-400"
                : "text-emerald-100/50"
            }
          />
          <span>Pengaturan & Audit</span>
        </Link>

        <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-[11px]">
          <span className="text-emerald-100/60">API Backend</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-emerald-100/90">
            <span
              className={`h-2 w-2 rounded-full ${
                healthError
                  ? "bg-rose-400"
                  : health
                  ? "bg-emerald-400"
                  : "bg-slate-400"
              }`}
            />
            {healthError
              ? "Offline"
              : health
              ? health.storage === "postgres"
                ? "Postgres"
                : "Memory"
              : "..."}
          </span>
        </div>

        <div className="pt-1">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                {initials || "US"}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-white truncate">
                  {user.name}
                </div>
                <div className="font-mono text-[10px] text-emerald-300/75 truncate">
                  {ROLE_LABELS[user.role] ?? user.role}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              title="Keluar (Logout)"
              className="rounded-lg p-1.5 text-emerald-100/55 hover:bg-white/10 hover:text-rose-300 transition shrink-0"
              aria-label="Keluar dari akun"
            >
              <SignOut size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-[100dvh] flex flex-col lg:flex-row bg-[#09130C]"
      style={{
        backgroundImage:
          "radial-gradient(520px circle at 0% 0%, rgba(34, 197, 94, 0.20), transparent 65%), radial-gradient(420px circle at 0% 100%, rgba(16, 185, 129, 0.08), transparent 60%)",
      }}
    >
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 no-print">
        {sidebarContent()}
      </aside>

      <header className="lg:hidden sticky top-0 z-30 border-b border-white/10 bg-[#09130C]/95 backdrop-blur no-print">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex items-end gap-[2.5px]" aria-hidden="true">
              <span className="h-3 w-1 rounded-full bg-emerald-500" />
              <span className="h-4 w-1 rounded-full bg-emerald-400" />
              <span className="h-2 w-1 rounded-full bg-emerald-500/70" />
            </span>
            <span className="text-sm font-semibold text-white">SafetixHSE</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="rounded-lg border border-white/10 bg-white/[0.05] p-2 text-emerald-100/80 hover:bg-white/[0.10]"
              aria-label="Pencarian cepat"
            >
              <MagnifyingGlass size={17} />
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-lg border border-white/10 bg-white/[0.05] p-2 text-emerald-100/80 hover:bg-white/[0.10]"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X size={17} /> : <List size={17} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-white/10 bg-[#09130C]">
            {sidebarContent(() => setMobileOpen(false))}
          </div>
        )}
      </header>

      <main className="flex-1 lg:pl-64 lg:py-2.5 lg:pr-2.5 flex flex-col">
        <div className="flex-1 bg-[#F7F9F8] lg:rounded-[26px] shadow-2xl shadow-black/40 border border-white/70">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
            {children}
          </div>
        </div>
      </main>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
}
