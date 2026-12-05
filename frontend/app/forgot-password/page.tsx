"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle } from "@phosphor-icons/react";
import { AuthFrame } from "@/components/AuthFrame";
import { forgotPasswordApi } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{
    message: string;
    deliveryMode: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Masukkan alamat email akun Anda.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await forgotPasswordApi(email.trim());
      setSent({ message: res.message, deliveryMode: res.delivery_mode });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses permintaan reset"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame
      title="Lupa Password"
      subtitle="Masukkan email terdaftar Anda. Kami akan mengirimkan tautan reset password yang berlaku selama 15 menit."
    >
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
            <CheckCircle
              size={20}
              weight="fill"
              className="text-emerald-700 shrink-0 mt-0.5"
            />
            <div className="text-xs text-emerald-900 space-y-1.5">
              <p className="font-semibold">Permintaan Reset Terkirim</p>
              <p>{sent.message}</p>
              {sent.deliveryMode === "local_console" && (
                <p className="text-[11px] text-emerald-800/80">
                  SMTP belum dikonfigurasi di{" "}
                  <code className="font-mono">backend/.env</code>. Cek terminal
                  backend Go untuk membuka tautan reset secara lokal.
                </p>
              )}
            </div>
          </div>
          <Link
            href="/login"
            className="block w-full text-center rounded-xl bg-[#0D1A12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14291C]"
          >
            Kembali ke Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Email Terdaftar
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aksando.zulkarnain@gmail.com"
              className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#0D1A12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? "Mengirim tautan..." : "Kirim Tautan Reset Password"}
          </button>

          <p className="text-center text-xs text-slate-500">
            Ingat password Anda?{" "}
            <Link
              href="/login"
              className="font-semibold text-emerald-700 hover:underline"
            >
              Masuk kembali
            </Link>
          </p>
        </form>
      )}
    </AuthFrame>
  );
}
