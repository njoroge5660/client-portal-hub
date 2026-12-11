export type QuoteStatus = "draft" | "sent" | "approved" | "changes_requested";
export type MilestoneStatus = "pending" | "in_progress" | "completed";

export interface PortalProject {
  id: string;
  user_id: string;
  share_token: string;
  title: string;
  client_name: string;
  client_email: string | null;
  client_phone: string | null;
  summary: string | null;
  quote_status: QuoteStatus;
  client_feedback: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuoteItem {
  id: string;
  project_id: string;
  user_id: string;
  item_name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  is_optional: boolean;
  sort_order: number;
  created_at: string;
}

export interface ProjectMilestone {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  details: string | null;
  due_date: string | null;
  status: MilestoneStatus;
  completed_at: string | null;
  created_at: string;
}

export interface ProjectPayment {
  id: string;
  project_id: string;
  user_id: string;
  label: string;
  amount: number;
  payment_method: string;
  reference_code: string | null;
  paid_at: string;
}