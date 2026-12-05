import type {
  ActionPriority,
  ActionStatus,
  InspectionCategory,
  InspectionResult,
  ReportStatus,
  ReportType,
  Severity,
} from "@/lib/types";

const BADGE_BASE =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap";

export function ReportTypeBadge({ type }: { type: ReportType }) {
  const styles: Record<ReportType, string> = {
    incident: "bg-rose-50 text-rose-700 ring-rose-600/20",
    near_miss: "bg-amber-50 text-amber-800 ring-amber-600/20",
    hazard: "bg-slate-100 text-slate-700 ring-slate-500/20",
  };
  const labels: Record<ReportType, string> = {
    incident: "Incident",
    near_miss: "Near-Miss",
    hazard: "Hazard",
  };
  return <span className={`${BADGE_BASE} ${styles[type]}`}>{labels[type]}</span>;
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const styles: Record<Severity, string> = {
    low: "bg-slate-50 text-slate-600 ring-slate-500/20",
    medium: "bg-amber-50 text-amber-700 ring-amber-600/20",
    high: "bg-orange-50 text-orange-700 ring-orange-600/20",
    critical: "bg-rose-50 text-rose-800 ring-rose-600/25",
  };
  const labels: Record<Severity, string> = {
    low: "Low",
    medium: "Medium",
    high: "High",
    critical: "Critical",
  };
  return (
    <span className={`${BADGE_BASE} ${styles[severity]}`}>
      {labels[severity]}
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const styles: Record<ReportStatus, string> = {
    open: "bg-amber-50 text-amber-800 ring-amber-600/20",
    investigating: "bg-sky-50 text-sky-700 ring-sky-600/20",
    action_required: "bg-orange-50 text-orange-700 ring-orange-600/20",
    closed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  };
  const labels: Record<ReportStatus, string> = {
    open: "Open",
    investigating: "Investigasi",
    action_required: "Perlu Tindakan",
    closed: "Selesai",
  };
  return (
    <span className={`${BADGE_BASE} ${styles[status]}`}>{labels[status]}</span>
  );
}

export function InspectionResultBadge({
  result,
}: {
  result?: InspectionResult;
}) {
  if (!result) {
    return (
      <span
        className={`${BADGE_BASE} bg-slate-50 text-slate-600 ring-slate-500/20`}
      >
        Terjadwal
      </span>
    );
  }
  const styles: Record<InspectionResult, string> = {
    pass: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    pass_with_findings: "bg-amber-50 text-amber-800 ring-amber-600/20",
    fail: "bg-rose-50 text-rose-700 ring-rose-600/20",
  };
  const labels: Record<InspectionResult, string> = {
    pass: "Lulus",
    pass_with_findings: "Lulus dgn Temuan",
    fail: "Tidak Lulus",
  };
  return (
    <span className={`${BADGE_BASE} ${styles[result]}`}>{labels[result]}</span>
  );
}

export function ActionPriorityBadge({
  priority,
}: {
  priority: ActionPriority;
}) {
  const styles: Record<ActionPriority, string> = {
    low: "bg-slate-50 text-slate-600 ring-slate-500/20",
    medium: "bg-amber-50 text-amber-700 ring-amber-600/20",
    high: "bg-orange-50 text-orange-700 ring-orange-600/20",
    urgent: "bg-rose-50 text-rose-800 ring-rose-600/25",
  };
  const labels: Record<ActionPriority, string> = {
    low: "Low",
    medium: "Medium",
    high: "High",
    urgent: "Urgent",
  };
  return (
    <span className={`${BADGE_BASE} ${styles[priority]}`}>
      {labels[priority]}
    </span>
  );
}

export function ActionStatusBadge({ status }: { status: ActionStatus }) {
  const styles: Record<ActionStatus, string> = {
    open: "bg-amber-50 text-amber-800 ring-amber-600/20",
    in_progress: "bg-sky-50 text-sky-700 ring-sky-600/20",
    pending_verification: "bg-orange-50 text-orange-700 ring-orange-600/20",
    closed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  };
  const labels: Record<ActionStatus, string> = {
    open: "Open",
    in_progress: "Dikerjakan",
    pending_verification: "Verifikasi",
    closed: "Ditutup",
  };
  return (
    <span className={`${BADGE_BASE} ${styles[status]}`}>{labels[status]}</span>
  );
}

export const CATEGORY_LABELS: Record<InspectionCategory, string> = {
  fire_safety: "Proteksi Kebakaran",
  ppe: "APD / PPE",
  machinery: "Mesin & Alat Berat",
  housekeeping: "Housekeeping Area",
  electrical: "Kelistrikan",
  other: "Lainnya",
};

export function formatDateTimeID(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDateID(dateStr?: string): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}
