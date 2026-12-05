"use client";

import { useRef, useState } from "react";
import { Camera, Trash, UploadSimple } from "@phosphor-icons/react";
import { resolveAssetURL, uploadEvidencePhoto } from "@/lib/api";

interface PhotoUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  helperText?: string;
}

export function PhotoUploadField({
  label,
  value,
  onChange,
  helperText,
}: PhotoUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 5 * 1024 * 1024) {
      setError("Ukuran gambar maksimal 5 MB.");
      return;
    }

    setUploading(true);
    try {
      const url = await uploadEvidencePhoto(file);
      onChange(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengunggah foto bukti"
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-slate-700">{label}</label>
      {value ? (
        <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolveAssetURL(value)}
            alt="Foto bukti lapangan"
            className="w-full max-h-48 object-cover"
          />
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg bg-[#0D1A12]/85 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-700 transition"
          >
            <Trash size={13} />
            <span>Hapus</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-xs text-slate-600 hover:border-emerald-600/50 hover:bg-emerald-50/30 transition disabled:opacity-50"
        >
          {uploading ? (
            <UploadSimple size={20} className="text-emerald-700 animate-bounce" />
          ) : (
            <Camera size={20} className="text-slate-400" />
          )}
          <span className="font-medium text-slate-800">
            {uploading
              ? "Mengunggah foto bukti..."
              : "Pilih Foto Bukti Lapangan (JPG / PNG / WebP)"}
          </span>
          {helperText && (
            <span className="text-[11px] text-slate-400">{helperText}</span>
          )}
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFile}
        className="hidden"
      />
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
