"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { AuthFrame } from "@/components/AuthFrame";
import { verifyEmailApi } from "@/lib/api";

export default function VerifyEmailPage() {
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  );
  const [message, setMessage] = useState("Memverifikasi tautan email Anda...");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (!token) {
      queueMicrotask(() => {
        if (!active) return;
        setStatus("error");
        setMessage("Token verifikasi tidak ditemukan pada tautan.");
      });
      return () => {
        active = false;
      };
    }

    void verifyEmailApi(token)
      .then((res) => {
        if (!active) return;
        setStatus("success");
        setMessage(res.message);
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(
          err instanceof Error
            ? err.message
            : "Tautan verifikasi tidak valid atau kedaluwarsa."
        );
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthFrame
      title="Verifikasi Email"
      subtitle="Konfirmasi kepemilikan email asli untuk mengaktifkan akun SafetixHSE."
    >
      <div className="space-y-4">
        {status === "loading" && (
          <p className="text-sm text-slate-600 py-4 text-center">{message}</p>
        )}

        {status === "success" && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-start gap-3">
            <CheckCircle
              size={20}
              weight="fill"
              className="text-emerald-700 shrink-0 mt-0.5"
            />
            <p className="text-xs text-emerald-900">{message}</p>
          </div>
        )}

        {status === "error" && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
            <WarningCircle
              size={20}
              weight="fill"
              className="text-rose-600 shrink-0 mt-0.5"
            />
            <p className="text-xs text-rose-800">{message}</p>
          </div>
        )}

        <Link
          href="/login"
          className="block w-full text-center rounded-xl bg-[#0D1A12] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14291C]"
        >
          Lanjut ke Halaman Login
        </Link>
      </div>
    </AuthFrame>
  );
}
