import Link from "next/link";
import type { ReactNode } from "react";

export function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center px-4 py-10 bg-[#09130C]"
      style={{
        backgroundImage:
          "radial-gradient(560px circle at 10% 10%, rgba(34, 197, 94, 0.20), transparent 60%), radial-gradient(460px circle at 90% 90%, rgba(16, 185, 129, 0.12), transparent 60%)",
      }}
    >
      <div className="w-full max-w-md space-y-6">
        <Link href="/login" className="flex items-center justify-center gap-2.5">
          <span className="flex items-end gap-[3px]" aria-hidden="true">
            <span className="h-4 w-1 rounded-full bg-emerald-500" />
            <span className="h-5 w-1 rounded-full bg-emerald-400" />
            <span className="h-3 w-1 rounded-full bg-emerald-500/70" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-white">
            SafetixHSE
          </span>
        </Link>

        <div className="rounded-3xl bg-white p-6 sm:p-8 shadow-2xl shadow-black/40 border border-white/80 space-y-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              {subtitle}
            </p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
