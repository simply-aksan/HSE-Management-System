"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";

interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  widthClass?: string;
  children: ReactNode;
}

export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  badge,
  widthClass = "max-w-xl",
  children,
}: SlideOverDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 no-print">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`animate-drawer-in relative w-full ${widthClass} h-full bg-card border-l border-line shadow-2xl flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-line/80 bg-[#edf2ef] shrink-0">
          <div className="min-w-0 space-y-1">
            {(subtitle || badge) && (
              <div className="flex flex-wrap items-center gap-2">
                {subtitle && (
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {subtitle}
                  </span>
                )}
                {badge}
              </div>
            )}
            <h2 className="text-base font-semibold text-slate-900 leading-snug">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 active:scale-[0.96] transition"
            aria-label="Tutup panel"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}
