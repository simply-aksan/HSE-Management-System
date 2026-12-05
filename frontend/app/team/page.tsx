"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Plus,
  UserPlus,
  UsersThree,
} from "@phosphor-icons/react";
import {
  actionCacheKey,
  createUser,
  listActions,
  listReports,
  listUsers,
  reportCacheKey,
  updateUserRole,
} from "@/lib/api";
import { getCached } from "@/lib/cache";
import type {
  CorrectiveAction,
  SafetyReport,
  User,
  UserRole,
} from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { KpiStrip } from "@/components/KpiStrip";
import { PageHeader } from "@/components/PageHeader";
import { SlideOverDrawer } from "@/components/SlideOverDrawer";
import { ROLE_LABELS, RoleBadge, formatDateID } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";

const ROLE_TABS: { value: UserRole | ""; label: string }[] = [
  { value: "", label: "Semua Peran" },
  { value: "admin", label: "Admin" },
  { value: "hse_officer", label: "HSE Officer" },
  { value: "supervisor", label: "Supervisor" },
  { value: "worker", label: "Pekerja" },
];

export default function TeamPage() {
  const { showToast } = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole("admin");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");

  const [users, setUsers] = useState<User[]>(
    () => getCached<User[]>("users") ?? []
  );
  const [reports, setReports] = useState<SafetyReport[]>(
    () => getCached<SafetyReport[]>(reportCacheKey()) ?? []
  );
  const [actions, setActions] = useState<CorrectiveAction[]>(
    () => getCached<CorrectiveAction[]>(actionCacheKey()) ?? []
  );
  const [loading, setLoading] = useState(
    () => getCached<User[]>("users") === undefined
  );
  const [error, setError] = useState<string | null>(null);

  // Create Drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("worker");
  const [department, setDepartment] = useState("Operations");

  // Edit Drawer
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editRole, setEditRole] = useState<UserRole>("worker");
  const [editDept, setEditDept] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = useCallback(async () => {
    if (getCached<User[]>("users") === undefined) {
      setLoading(true);
    }
    setError(null);
    try {
      const [usrList, rptList, actList] = await Promise.all([
        listUsers(),
        listReports(),
        listActions(),
      ]);
      setUsers(usrList);
      setReports(rptList);
      setActions(actList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data tim K3"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    if (!roleFilter) return users;
    return users.filter((u) => u.role === roleFilter);
  }, [users, roleFilter]);

  const workloadByUser = useMemo(() => {
    const map: Record<string, { reports: number; openCapas: number }> = {};
    for (const u of users) map[u.id] = { reports: 0, openCapas: 0 };
    for (const r of reports) {
      if (map[r.reported_by]) map[r.reported_by].reports += 1;
    }
    for (const a of actions) {
      if (a.status !== "closed" && map[a.assigned_to]) {
        map[a.assigned_to].openCapas += 1;
      }
    }
    return map;
  }, [users, reports, actions]);

  const officersAndSupervisors = users.filter(
    (u) => u.role === "hse_officer" || u.role === "supervisor"
  ).length;
  const totalOpenCapas = actions.filter((a) => a.status !== "closed").length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || !email.trim()) {
      setFormError("Nama lengkap dan email wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createUser({
        name: name.trim(),
        email: email.trim(),
        role,
        department: department.trim() || "Operations",
      });
      setUsers((prev) => [...prev, created]);
      setName("");
      setEmail("");
      setCreateOpen(false);
      showToast("Anggota tim ditambahkan", {
        description: `${created.name} · ${ROLE_LABELS[created.role] ?? created.role}`,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menambahkan anggota"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openEditDrawer = (u: User) => {
    setEditingUser(u);
    setEditRole((u.role as UserRole) || "worker");
    setEditDept(u.department || "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingEdit(true);
    try {
      const updated = await updateUserRole(
        editingUser.id,
        editRole,
        editDept.trim()
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === editingUser.id ? updated : u))
      );
      setEditingUser(null);
      showToast("Peran anggota diperbarui", {
        description: `${updated.name} → ${ROLE_LABELS[updated.role] ?? updated.role}`,
      });
    } catch (err) {
      showToast("Gagal memperbarui peran", {
        description:
          err instanceof Error ? err.message : "Terjadi kesalahan server",
        variant: "error",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tim & Peran Keselamatan (K3)"
        subtitle="Kelola struktur personel, departemen, hak persetujuan izin kerja, dan distribusi beban CAPA."
        actions={
          isAdmin ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D1A12] px-4 py-2 text-xs font-medium text-white hover:bg-[#14291C] active:scale-[0.98] transition shadow-sm"
            >
              <Plus size={14} weight="bold" />
              <span>Tambah Anggota</span>
            </button>
          ) : (
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500">
              Kelola peran khusus Admin
            </span>
          )
        }
      />

      <KpiStrip
        hero={{
          label: "Total Personel Terdaftar",
          value: users.length,
          suffix: "anggota",
          delta: (
            <>
              <ArrowUpRight size={13} weight="bold" />
              <span>Aktif di Plant Operations</span>
            </>
          ),
          bars: [42, 55, 68, 76, 88],
        }}
        cards={[
          {
            label: "HSE Officer & Supervisor",
            value: officersAndSupervisors,
            suffix: "PIC",
            deltaTone: "positive",
            delta: <span>Penanggung jawab inspeksi & izin</span>,
            bars: [50, 62, 74, 60, 82],
            variant: "mixed",
          },
          {
            label: "Beban CAPA Aktif",
            value: totalOpenCapas,
            suffix: "tugas",
            deltaTone: "neutral",
            delta: <span>Terdistribusi lintas departemen</span>,
            bars: [70, 52, 66, 48, 58],
            variant: "coral",
          },
        ]}
      />

      {/* Filter Tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-slate-200/80 bg-white p-1">
        {ROLE_TABS.map((tab) => {
          const active = roleFilter === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setRoleFilter(tab.value)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-[#0D1A12] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Member Table */}
      {loading ? (
        <div className="h-64 rounded-2xl border border-slate-200 bg-white animate-pulse" />
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <UsersThree size={32} className="mx-auto text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Belum ada anggota pada peran ini
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Personel</th>
                  <th className="py-3.5 px-4 font-medium">Departemen</th>
                  <th className="py-3.5 px-4 font-medium">Peran K3</th>
                  <th className="py-3.5 px-4 font-medium">Laporan Masuk</th>
                  <th className="py-3.5 px-4 font-medium">CAPA Aktif</th>
                  <th className="py-3.5 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredUsers.map((u) => {
                  const initials = u.name
                    .split(" ")
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join("")
                    .toUpperCase();
                  const wl = workloadByUser[u.id] ?? {
                    reports: 0,
                    openCapas: 0,
                  };

                  return (
                    <tr
                      key={u.id}
                      onClick={() => isAdmin && openEditDrawer(u)}
                      className={`${
                        isAdmin ? "cursor-pointer hover:bg-slate-50/80" : ""
                      } transition-colors`}
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-semibold text-emerald-800">
                            {initials || "US"}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {u.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        {u.department || "-"}
                      </td>
                      <td className="py-3.5 px-4">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                        {wl.reports}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                        {wl.openCapas} aktif
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {isAdmin ? (
                          <span className="text-xs font-medium text-emerald-700 hover:underline">
                            Ubah Peran
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Hanya lihat</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Drawer Tambah Anggota */}
      <SlideOverDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        subtitle="REGISTRASI PERSONEL"
        title="Tambah Anggota Tim K3"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {formError}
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
              placeholder="Contoh: Dewi Lestari"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">
              Alamat Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="dewi.hse@perusahaan.co.id"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Peran K3
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="worker">Pekerja Lapangan</option>
                <option value="supervisor">Supervisor</option>
                <option value="hse_officer">HSE Officer</option>
                <option value="admin">Admin / Manager</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Departemen / Area
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="HSE / Warehouse / Workshop"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D1A12] px-4 py-2 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
            >
              <UserPlus size={16} />
              <span>{submitting ? "Menyimpan..." : "Simpan Anggota"}</span>
            </button>
          </div>
        </form>
      </SlideOverDrawer>

      {/* Drawer Edit Peran */}
      <SlideOverDrawer
        open={editingUser !== null}
        onClose={() => setEditingUser(null)}
        subtitle={editingUser?.email}
        title={editingUser?.name || ""}
        badge={editingUser && <RoleBadge role={editingUser.role} />}
      >
        {editingUser && (
          <form onSubmit={handleSaveEdit} className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Terdaftar Sejak</span>
                <span className="font-mono text-slate-900">
                  {formatDateID(editingUser.created_at)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">CAPA Aktif</span>
                <span className="font-mono text-slate-900">
                  {(workloadByUser[editingUser.id]?.openCapas ?? 0)} tugas
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Peran K3
              </label>
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as UserRole)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="worker">Pekerja Lapangan</option>
                <option value="supervisor">Supervisor</option>
                <option value="hse_officer">HSE Officer</option>
                <option value="admin">Admin / Manager</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                Departemen
              </label>
              <input
                type="text"
                value={editDept}
                onChange={(e) => setEditDept(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-xl bg-[#0D1A12] px-4 py-2 text-sm font-medium text-white hover:bg-[#14291C] active:scale-[0.98] disabled:opacity-50"
              >
                {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        )}
      </SlideOverDrawer>
    </div>
  );
}
