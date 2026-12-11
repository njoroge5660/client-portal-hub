"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { MilestoneStatus, QuoteStatus } from "@/types/portal";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquarePlus,
  Copy,
  Check,
  FileCheck2,
} from "lucide-react";

interface PublicProject {
  id: string;
  share_token: string;
  title: string;
  client_name: string;
  summary: string | null;
  quote_status: QuoteStatus;
  client_feedback: string | null;
  approved_at: string | null;
  created_at: string;
}

interface PublicQuoteItem {
  id: string;
  item_name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  is_optional: boolean;
}

interface PublicMilestone {
  id: string;
  title: string;
  details: string | null;
  due_date: string | null;
  status: MilestoneStatus;
  completed_at: string | null;
}

interface PublicPayment {
  id: string;
  label: string;
  amount: number;
  payment_method: string;
  reference_code: string | null;
  paid_at: string;
}

interface PortalPayload {
  project: PublicProject;
  quote_items: PublicQuoteItem[];
  milestones: PublicMilestone[];
  payments: PublicPayment[];
}

const BADGE_MAP: Record<QuoteStatus, { label: string; cls: string }> = {
  draft: {
    label: "Draft Quote",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  },
  sent: {
    label: "Awaiting Your Review",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
  },
  approved: {
    label: "Approved",
    cls: "bg-teal-50 text-teal-700 border-teal-200",
  },
  changes_requested: {
    label: "Changes Requested",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
};

function ClientPortalContent() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";

  const [payload, setPayload] = useState<PortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const loadPortal = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const { data, error } = await supabase.rpc("get_portal_by_token", {
      p_token: token,
    });

    if (error || !data) {
      setNotFound(true);
      setPayload(null);
    } else {
      const parsed = data as PortalPayload;
      setPayload(parsed);
      setFeedback(parsed.project.client_feedback || "");
      setNotFound(false);
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  const handleDecision = async (decision: "approved" | "changes_requested") => {
    if (!token) return;
    if (decision === "changes_requested" && !feedback.trim()) {
      setActionMsg("Please enter what changes you would like before submitting.");
      return;
    }

    setSubmitting(true);
    setActionMsg(null);

    const { error } = await supabase.rpc("respond_to_quote_by_token", {
      p_token: token,
      p_decision: decision,
      p_feedback: feedback.trim() || null,
    });

    if (error) {
      setActionMsg(error.message);
    } else {
      setActionMsg(
        decision === "approved"
          ? "Thank you! You have officially approved this quote."
          : "Your change request has been sent to the project owner."
      );
      await loadPortal();
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading client portal...
      </div>
    );
  }

  if (notFound || !payload) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2">
          <h1 className="text-lg font-bold text-slate-900">
            Portal Link Not Found
          </h1>
          <p className="text-sm text-slate-500">
            Check that you opened the full link shared by your project
            provider.
          </p>
        </div>
      </div>
    );
  }

  const { project, quote_items, milestones, payments } = payload;

  const coreTotal = quote_items
    .filter((i) => !i.is_optional)
    .reduce((sum, i) => sum + Number(i.quantity) * Number(i.unit_price), 0);

  const optionalTotal = quote_items
    .filter((i) => i.is_optional)
    .reduce((sum, i) => sum + Number(i.quantity) * Number(i.unit_price), 0);

  const paidTotal = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const balanceDue = Math.max(0, coreTotal - paidTotal);
  const completedCount = milestones.filter(
    (m) => m.status === "completed"
  ).length;

  const handleCopySummary = async () => {
    const lines = [
      `PROJECT QUOTE: ${project.title}`,
      `CLIENT: ${project.client_name}`,
      `STATUS: ${BADGE_MAP[project.quote_status].label}`,
      `---`,
      ...quote_items.map(
        (i) =>
          `• ${i.item_name} (${Number(i.quantity)} x KES ${Number(
            i.unit_price
          ).toLocaleString()}) = KES ${(
            Number(i.quantity) * Number(i.unit_price)
          ).toLocaleString()}${i.is_optional ? " [Optional]" : ""}`
      ),
      `---`,
      `Core Total: KES ${coreTotal.toLocaleString()}`,
      `Paid / Deposits: KES ${paidTotal.toLocaleString()}`,
      `Balance Due: KES ${balanceDue.toLocaleString()}`,
    ];
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-teal-600 text-white">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Client Project Portal</p>
              <h1 className="font-bold text-base text-slate-900">
                {project.title}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 px-3 py-2 transition"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-teal-600" />
                <span className="text-teal-700">Summary Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Summary</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        {/* Project Overview & Status */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">
                Prepared for <strong>{project.client_name}</strong>
              </p>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                {project.title}
              </h2>
              {project.summary && (
                <p className="text-sm text-slate-600 mt-1.5">
                  {project.summary}
                </p>
              )}
            </div>

            <span
              className={`text-xs font-medium px-3 py-1 rounded-full border ${
                BADGE_MAP[project.quote_status].cls
              }`}
            >
              {BADGE_MAP[project.quote_status].label}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
            <div>
              <p className="text-xs text-slate-500">Quote Total</p>
              <p className="text-lg font-bold text-slate-900">
                KES {coreTotal.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Optional Items</p>
              <p className="text-lg font-bold text-slate-600">
                KES {optionalTotal.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Paid to Date</p>
              <p className="text-lg font-bold text-teal-600">
                KES {paidTotal.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Balance Due</p>
              <p className="text-lg font-bold text-amber-600">
                KES {balanceDue.toLocaleString()}
              </p>
            </div>
          </div>
        </section>

        {/* Itemized Quote */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-semibold text-base text-slate-900">
            Itemized Quote Breakdown
          </h3>

          {quote_items.length === 0 ? (
            <p className="text-sm text-slate-500">
              No quote items have been added yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 px-2">Qty</th>
                    <th className="py-2 px-2">Rate</th>
                    <th className="py-2 pl-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quote_items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-slate-900 flex items-center gap-1.5">
                          <span>{item.item_name}</span>
                          {item.is_optional && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              Optional
                            </span>
                          )}
                        </div>
                        {item.description && (
                          <p className="text-xs text-slate-500">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-2 text-slate-700">
                        {Number(item.quantity)}
                      </td>
                      <td className="py-3 px-2 text-slate-700">
                        KES {Number(item.unit_price).toLocaleString()}
                      </td>
                      <td className="py-3 pl-2 text-right font-semibold text-slate-900">
                        KES{" "}
                        {(
                          Number(item.quantity) * Number(item.unit_price)
                        ).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Client Quote Sign-Off / Feedback */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-teal-600" />
            <h3 className="font-semibold text-base text-slate-900">
              Quote Approval & Feedback
            </h3>
          </div>

          <textarea
            rows={3}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Optional notes or requested scope adjustments..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />

          {actionMsg && (
            <p className="text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3.5 py-2.5">
              {actionMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDecision("approved")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2.5 transition disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {project.quote_status === "approved"
                  ? "Approved"
                  : "Approve Quote"}
              </span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDecision("changes_requested")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-sm font-medium px-4 py-2.5 transition disabled:opacity-50"
            >
              <span>Request Changes</span>
            </button>
          </div>
        </section>

        {/* Milestones & Payment History */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <h3 className="font-semibold text-base text-slate-900">
              Project Milestones ({completedCount}/{milestones.length} Done)
            </h3>

            {milestones.length === 0 ? (
              <p className="text-sm text-slate-500">
                No milestones posted yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {milestones.map((ms) => (
                  <div key={ms.id} className="py-2.5 flex items-start gap-2.5">
                    {ms.status === "completed" ? (
                      <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                    ) : ms.status === "in_progress" ? (
                      <Clock className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {ms.title}
                      </p>
                      {ms.details && (
                        <p className="text-xs text-slate-500">{ms.details}</p>
                      )}
                      <p className="text-[11px] text-slate-400 capitalize mt-0.5">
                        {ms.status.replace("_", " ")}
                        {ms.due_date ? ` • Target ${ms.due_date}` : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <h3 className="font-semibold text-base text-slate-900">
              Payment & Deposit Log
            </h3>

            {payments.length === 0 ? (
              <p className="text-sm text-slate-500">
                No deposits recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{pay.label}</p>
                      <p className="text-xs text-slate-500">
                        {pay.payment_method} •{" "}
                        {new Date(pay.paid_at).toLocaleDateString()}
                        {pay.reference_code ? ` • ${pay.reference_code}` : ""}
                      </p>
                    </div>
                    <span className="font-bold text-teal-700">
                      KES {Number(pay.amount).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
export default function ClientPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
          Loading client portal...
        </div>
      }
    >
      <ClientPortalContent />
    </Suspense>
  );
}