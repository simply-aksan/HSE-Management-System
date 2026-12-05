"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle } from "@phosphor-icons/react";
import { AuthFrame } from "@/components/AuthFrame";
import { registerApi } from "@/lib/api";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("Operations");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    message: string;
    deliveryMode: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || password.length < 8) {
      setError("Nama, email aktif, dan password (minimal 8 karakter) wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerApi({
        name: name.trim(),
        email: email.trim(),
        password,
        department: department.trim() || "Operations",
      });
      setResult({
        message: res.message,
        deliveryMode: res.delivery_mode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mendaftarkan akun");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFrame
      title="Daftar Akun Personel"
      subtitle="Gunakan alamat email asli Anda. Tautan verifikasi akan dikirim untuk mengaktifkan akun."
    >
      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
            <CheckCircle
              size={20}
              weight="fill"
              className="text-emerald-700 shrink-0 mt-0.5"
            />
            <div className="text-xs text-emerald-900 space-y-1.5">
              <p className="font-semibold">Pendaftaran Berhasil</p>
              <p>{result.message}</p>
              {result.deliveryMode === "local_console" && (
                <p className="text-[11px] text-emerald-800/80">
                  Mode lokal aktif (SMTP belum diset di{" "}
                  <code className="font-mono">backend/.env</code>): salin
                  tautan verifikasi dari terminal server Go Anda.
                </p>
              )}
            </div>
          </div>
          <Link
            href="/login"
            className="block w-full text-center rounded-xl bg-[#0D1A12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14291C]"
          >
            Kembali ke Halaman Login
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
              Nama Lengkap
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Rina Kusuma"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Email Asli (Tervalidasi DNS MX)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@gmail.com"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Departemen / Area Kerja
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Warehouse / Workshop / HSE"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Password (minimal 8 karakter)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#0D1A12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? "Mendaftarkan..." : "Daftar & Kirim Verifikasi"}
          </button>

          <p className="text-center text-xs text-slate-500">
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="font-semibold text-emerald-700 hover:underline"
            >
              Masuk di sini
            </Link>
          </p>
        </form>
      )}
    </AuthFrame>
  );
}
