"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (
    title: string,
    options?: { description?: string; variant?: ToastVariant }
  ) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      title: string,
      options?: { description?: string; variant?: ToastVariant }
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      const variant = options?.variant ?? "success";
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, title, description: options?.description, variant },
      ]);
      setTimeout(() => dismiss(id), 3600);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 pointer-events-none no-print"
      >
        {toasts.map((t) => {
          const border =
            t.variant === "error"
              ? "border-rose-200 bg-white"
              : t.variant === "info"
              ? "border-slate-200 bg-white"
              : "border-emerald-200 bg-white";

          return (
            <div
              key={t.id}
              className={`pointer-events-auto animate-toast-in flex items-start gap-3 rounded-xl border p-3.5 shadow-lg shadow-slate-900/5 ${border}`}
            >
              {t.variant === "error" ? (
                <WarningCircle
                  size={18}
                  weight="fill"
                  className="text-rose-600 shrink-0 mt-0.5"
                />
              ) : t.variant === "info" ? (
                <Info
                  size={18}
                  weight="fill"
                  className="text-slate-600 shrink-0 mt-0.5"
                />
              ) : (
                <CheckCircle
                  size={18}
                  weight="fill"
                  className="text-emerald-600 shrink-0 mt-0.5"
                />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900">
                  {t.title}
                </p>
                {t.description && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup notifikasi"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}
