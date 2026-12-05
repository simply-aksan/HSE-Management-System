"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle } from "@phosphor-icons/react";
import { AuthFrame } from "@/components/AuthFrame";
import { resetPasswordApi } from "@/lib/api";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token");
    if (t) {
      queueMicrotask(() => setToken(t));
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token.trim()) {
      setError("Token reset tidak ditemukan. Buka tautan dari email Anda.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPasswordApi(token.trim(), newPassword);
      setDoneMessage(res.message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui password"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame
      title="Buat Password Baru"
      subtitle="Masukkan password baru yang kuat untuk mengamankan akun SafetixHSE Anda."
    >
      {doneMessage ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
            <CheckCircle
              size={20}
              weight="fill"
              className="text-emerald-700 shrink-0 mt-0.5"
            />
            <p className="text-xs text-emerald-900">{doneMessage}</p>
          </div>
          <Link
            href="/login"
            className="block w-full text-center rounded-xl bg-[#0D1A12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14291C]"
          >
            Masuk dengan Password Baru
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
              Password Baru
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Ulangi Password Baru
            </label>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Ketik ulang password baru"
              className="rounded-xl border border-line-strong bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#0D1A12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? "Menyimpan..." : "Simpan Password Baru"}
          </button>
        </form>
      )}
    </AuthFrame>
  );
}
