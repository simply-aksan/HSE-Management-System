export type ReportType = "incident" | "near_miss" | "hazard";
export type Severity = "low" | "medium" | "high" | "critical";
export type ReportStatus = "open" | "investigating" | "action_required" | "closed";

export type InspectionCategory =
  | "fire_safety"
  | "ppe"
  | "machinery"
  | "housekeeping"
  | "electrical"
  | "other";

export type InspectionStatus = "scheduled" | "in_progress" | "completed";
export type InspectionResult = "pass" | "pass_with_findings" | "fail";

export type ActionSourceType = "safety_report" | "inspection";
export type ActionPriority = "low" | "medium" | "high" | "urgent";
export type ActionStatus =
  | "open"
  | "in_progress"
  | "pending_verification"
  | "closed";

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  created_at: string;
}

export interface SafetyReport {
  id: string;
  report_code: string;
  type: ReportType;
  title: string;
  description: string;
  location: string;
  severity: Severity;
  status: ReportStatus;
  occurred_at: string;
  reported_by: string;
  created_at: string;
  updated_at: string;
}

export interface CreateReportInput {
  type: ReportType;
  title: string;
  description: string;
  location: string;
  severity: Severity;
  reported_by: string;
}

export interface InspectionItem {
  id: string;
  inspection_id: string;
  item_name: string;
  is_compliant: boolean;
  notes: string;
  created_at: string;
}

export interface Inspection {
  id: string;
  inspection_code: string;
  title: string;
  location: string;
  category: InspectionCategory;
  status: InspectionStatus;
  overall_result?: InspectionResult;
  inspector_id: string;
  inspected_at?: string;
  items: InspectionItem[];
  created_at: string;
  updated_at: string;
}

export interface CreateInspectionInput {
  title: string;
  location: string;
  category: InspectionCategory;
  inspector_id: string;
  items: {
    item_name: string;
    is_compliant: boolean;
    notes: string;
  }[];
}

export interface CorrectiveAction {
  id: string;
  action_code: string;
  title: string;
  description: string;
  source_type: ActionSourceType;
  safety_report_id?: string;
  inspection_id?: string;
  assigned_to: string;
  priority: ActionPriority;
  status: ActionStatus;
  due_date: string;
  completed_at?: string;
  verification_notes: string;
  created_at: string;
  updated_at: string;
}

export interface CreateActionInput {
  title: string;
  description: string;
  source_type: ActionSourceType;
  safety_report_id?: string;
  inspection_id?: string;
  assigned_to: string;
  priority: ActionPriority;
  due_date: string;
}

export interface DashboardSummary {
  reports: {
    total: number;
    open_count: number;
    closed_count: number;
    by_type: Record<string, number>;
    by_severity: Record<string, number>;
  };
  inspections: {
    total: number;
    completed: number;
    compliant_item_rate_percent: number;
  };
  actions: {
    total: number;
    open: number;
    in_progress: number;
    closed: number;
    overdue_count: number;
  };
}

export interface HealthStatus {
  status: string;
  service: string;
  storage: string;
}
