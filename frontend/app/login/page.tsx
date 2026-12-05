"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, LockKey, EnvelopeSimple } from "@phosphor-icons/react";
import { AuthFrame } from "@/components/AuthFrame";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";

const QUICK_ACCOUNTS = [
  {
    label: "Master Admin",
    email: "aksando.zulkarnain@gmail.com",
    pass: "AdminHSE123!",
  },
  {
    label: "HSE Officer",
    email: "rudi.hse@hse-demo.local",
    pass: "DemoHSE123!",
  },
  {
    label: "Supervisor",
    email: "andi.spv@hse-demo.local",
    pass: "DemoHSE123!",
  },
  {
    label: "Worker",
    email: "budi.worker@hse-demo.local",
    pass: "DemoHSE123!",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const u = await login(email.trim(), password);
      showToast(`Selamat datang, ${u.name}`, {
        description: `Masuk sebagai ${u.role}`,
      });
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke sistem");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame
      title="Masuk ke SafetixHSE"
      subtitle="Masukkan email dan password akun Anda."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-700">Email</label>
          <div className="relative">
            <EnvelopeSimple
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@perusahaan.com"
              className="w-full rounded-xl border border-line-strong bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-700">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Lupa password?
            </Link>
          </div>
          <div className="relative">
            <LockKey
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-line-strong bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D1A12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50 transition"
        >
          <span>{submitting ? "Memverifikasi..." : "Masuk"}</span>
          <ArrowRight size={15} weight="bold" />
        </button>
      </form>

      <details className="pt-3 border-t border-line/70 group">
        <summary className="cursor-pointer list-none text-center text-[11px] font-medium text-slate-500 hover:text-slate-700">
          Akun uji coba peran
        </summary>
        <div className="grid grid-cols-2 gap-2 mt-2.5">
          {QUICK_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email);
                setPassword(acc.pass);
              }}
              className="rounded-xl border border-line bg-recessed/50 px-2.5 py-2 text-left hover:border-emerald-700/50 hover:bg-emerald-50/50 transition"
            >
              <div className="text-[11px] font-semibold text-slate-800">
                {acc.label}
              </div>
              <div className="font-mono text-[10px] text-slate-400 truncate">
                {acc.email}
              </div>
            </button>
          ))}
        </div>
      </details>

      <p className="text-center text-xs text-slate-500">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="font-semibold text-emerald-700 hover:underline"
        >
          Daftar sekarang
        </Link>
      </p>
    </AuthFrame>
  );
}
