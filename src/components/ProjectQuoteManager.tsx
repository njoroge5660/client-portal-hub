"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type {
  PortalProject,
  ProjectMilestone,
  ProjectPayment,
  QuoteItem,
  QuoteStatus,
} from "@/types/portal";
import {
  FolderPlus,
  Plus,
  Trash2,
  Copy,
  Check,
  Send,
  HandCoins,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface ProjectQuoteManagerProps {
  userId: string;
}

const STATUS_STYLES: Record<
  QuoteStatus,
  { label: string; badge: string }
> = {
  draft: {
    label: "Draft",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
  },
  sent: {
    label: "Sent to Client",
    badge: "bg-blue-50 text-blue-700 border-blue-200",
  },
  approved: {
    label: "Client Approved",
    badge: "bg-teal-50 text-teal-700 border-teal-200",
  },
  changes_requested: {
    label: "Changes Requested",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
  },
};

export default function ProjectQuoteManager({
  userId,
}: ProjectQuoteManagerProps) {
  const [projects, setProjects] = useState<PortalProject[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loadingProjects, setLoadingProjects] = useState(true);

  // Selected project details
  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>([]);
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [payments, setPayments] = useState<ProjectPayment[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // New project form
  const [showNewProject, setShowNewProject] = useState(false);
  const [projTitle, setProjTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [projSummary, setProjSummary] = useState("");
  const [creatingProj, setCreatingProj] = useState(false);

  // Add quote line item form
  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemQty, setItemQty] = useState("1");
  const [itemPrice, setItemPrice] = useState("");
  const [itemOptional, setItemOptional] = useState(false);
  const [addingItem, setAddingItem] = useState(false);

  // Add milestone form
  const [msTitle, setMsTitle] = useState("");
  const [msDetails, setMsDetails] = useState("");
  const [msDueDate, setMsDueDate] = useState("");
  const [addingMs, setAddingMs] = useState(false);

  // Add payment / deposit form
  const [payLabel, setPayLabel] = useState("Deposit");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("M-Pesa");
  const [payRef, setPayRef] = useState("");
  const [addingPay, setAddingPay] = useState(false);

  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    setLoadingProjects(true);
    const { data, error: fetchErr } = await supabase
      .from("portal_projects")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (fetchErr) {
      setError(fetchErr.message);
    } else {
      const list = (data as PortalProject[]) || [];
      setProjects(list);
      if (list.length > 0 && !list.some((p) => p.id === selectedId)) {
        setSelectedId(list[0].id);
      }
    }
    setLoadingProjects(false);
  }, [userId, selectedId]);

  const fetchProjectDetails = useCallback(async (projectId: string) => {
    if (!projectId) return;
    setLoadingDetails(true);
    const [itemsRes, msRes, payRes] = await Promise.all([
      supabase
        .from("quote_items")
        .select("*")
        .eq("project_id", projectId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("project_milestones")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at", { ascending: true }),
      supabase
        .from("project_payments")
        .select("*")
        .eq("project_id", projectId)
        .order("paid_at", { ascending: false }),
    ]);

    setQuoteItems((itemsRes.data as QuoteItem[]) || []);
    setMilestones((msRes.data as ProjectMilestone[]) || []);
    setPayments((payRes.data as ProjectPayment[]) || []);
    setLoadingDetails(false);
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (selectedId) {
      fetchProjectDetails(selectedId);
    }
  }, [selectedId, fetchProjectDetails]);

  const activeProject = projects.find((p) => p.id === selectedId) || null;

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!projTitle.trim() || !clientName.trim()) return;

    setCreatingProj(true);
    const { data, error: insErr } = await supabase
      .from("portal_projects")
      .insert({
        user_id: userId,
        title: projTitle.trim(),
        client_name: clientName.trim(),
        client_phone: clientPhone.trim() || null,
        client_email: clientEmail.trim() || null,
        summary: projSummary.trim() || null,
      })
      .select()
      .single();

    if (insErr) {
      setError(insErr.message);
    } else if (data) {
      const created = data as PortalProject;
      setProjects((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setProjTitle("");
      setClientName("");
      setClientPhone("");
      setClientEmail("");
      setProjSummary("");
      setShowNewProject(false);
    }
    setCreatingProj(false);
  };

  const handleUpdateQuoteStatus = async (newStatus: QuoteStatus) => {
    if (!activeProject) return;
    const { error: updErr } = await supabase
      .from("portal_projects")
      .update({
        quote_status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", activeProject.id);

    if (updErr) {
      setError(updErr.message);
    } else {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, quote_status: newStatus } : p
        )
      );
    }
  };

  const handleAddQuoteItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    setError(null);

    const qty = parseFloat(itemQty);
    const price = parseFloat(itemPrice);
    if (!itemName.trim() || isNaN(qty) || qty <= 0 || isNaN(price) || price < 0) {
      setError("Enter a valid item name, quantity, and unit price.");
      return;
    }

    setAddingItem(true);
    const { data, error: insErr } = await supabase
      .from("quote_items")
      .insert({
        project_id: activeProject.id,
        user_id: userId,
        item_name: itemName.trim(),
        description: itemDesc.trim() || null,
        quantity: qty,
        unit_price: price,
        is_optional: itemOptional,
        sort_order: quoteItems.length,
      })
      .select()
      .single();

    if (insErr) {
      setError(insErr.message);
    } else if (data) {
      setQuoteItems((prev) => [...prev, data as QuoteItem]);
      setItemName("");
      setItemDesc("");
      setItemQty("1");
      setItemPrice("");
      setItemOptional(false);
    }
    setAddingItem(false);
  };

  const handleDeleteQuoteItem = async (id: string) => {
    const { error: delErr } = await supabase
      .from("quote_items")
      .delete()
      .eq("id", id);
    if (!delErr) {
      setQuoteItems((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !msTitle.trim()) return;
    setAddingMs(true);

    const { data, error: insErr } = await supabase
      .from("project_milestones")
      .insert({
        project_id: activeProject.id,
        user_id: userId,
        title: msTitle.trim(),
        details: msDetails.trim() || null,
        due_date: msDueDate || null,
      })
      .select()
      .single();

    if (insErr) {
      setError(insErr.message);
    } else if (data) {
      setMilestones((prev) => [...prev, data as ProjectMilestone]);
      setMsTitle("");
      setMsDetails("");
      setMsDueDate("");
    }
    setAddingMs(false);
  };

  const handleCycleMilestoneStatus = async (ms: ProjectMilestone) => {
    const nextStatus =
      ms.status === "pending"
        ? "in_progress"
        : ms.status === "in_progress"
        ? "completed"
        : "pending";

    const completedAt =
      nextStatus === "completed" ? new Date().toISOString() : null;

    const { error: updErr } = await supabase
      .from("project_milestones")
      .update({ status: nextStatus, completed_at: completedAt })
      .eq("id", ms.id);

    if (!updErr) {
      setMilestones((prev) =>
        prev.map((m) =>
          m.id === ms.id
            ? { ...m, status: nextStatus, completed_at: completedAt }
            : m
        )
      );
    }
  };

  const handleDeleteMilestone = async (id: string) => {
    const { error: delErr } = await supabase
      .from("project_milestones")
      .delete()
      .eq("id", id);
    if (!delErr) {
      setMilestones((prev) => prev.filter((m) => m.id !== id));
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }

    setAddingPay(true);
    const { data, error: insErr } = await supabase
      .from("project_payments")
      .insert({
        project_id: activeProject.id,
        user_id: userId,
        label: payLabel.trim() || "Payment",
        amount: amt,
        payment_method: payMethod,
        reference_code: payRef.trim() || null,
      })
      .select()
      .single();

    if (insErr) {
      setError(insErr.message);
    } else if (data) {
      setPayments((prev) => [data as ProjectPayment, ...prev]);
      setPayAmount("");
      setPayRef("");
    }
    setAddingPay(false);
  };

  const handleCopyPortalLink = async () => {
    if (!activeProject) return;
    const url = `${window.location.origin}/p/${activeProject.share_token}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const coreQuoteTotal = quoteItems
    .filter((i) => !i.is_optional)
    .reduce((sum, i) => sum + Number(i.quantity) * Number(i.unit_price), 0);

  const optionalTotal = quoteItems
    .filter((i) => i.is_optional)
    .reduce((sum, i) => sum + Number(i.quantity) * Number(i.unit_price), 0);

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const balanceDue = Math.max(0, coreQuoteTotal - totalPaid);

  return (
    <div className="space-y-6">
      {/* Top Project Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <label className="text-xs font-medium text-slate-500">
            Active Client Project:
          </label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            disabled={loadingProjects || projects.length === 0}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white font-medium min-w-[240px]"
          >
            {projects.length === 0 ? (
              <option value="">No projects yet</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} — {p.client_name}
                </option>
              ))
            )}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowNewProject(!showNewProject)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium px-4 py-2 transition"
        >
          <FolderPlus className="w-4 h-4" />
          <span>{showNewProject ? "Close Form" : "New Client Project"}</span>
        </button>
      </div>

      {/* Create New Project Drawer */}
      {showNewProject && (
        <form
          onSubmit={handleCreateProject}
          className="bg-white rounded-xl border border-teal-200 p-5 space-y-4"
        >
          <h2 className="font-semibold text-base text-slate-900">
            Create Client Portal Project
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Project Title (e.g. 8-Cam CCTV Setup)"
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              required
              className="lg:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Client Name / Company"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              required
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Client Phone (optional)"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="email"
              placeholder="Client Email (optional)"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Scope overview / notes for client..."
              value={projSummary}
              onChange={(e) => setProjSummary(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={creatingProj}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-4 py-2 transition disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{creatingProj ? "Creating..." : "Create Project"}</span>
          </button>
        </form>
      )}

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {!activeProject ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2">
          <p className="text-base font-medium text-slate-800">
            No client projects created yet
          </p>
          <p className="text-sm text-slate-500">
            Click <strong>New Client Project</strong> above to build your first
            quote and generate a shareable client portal link.
          </p>
        </div>
      ) : (
        <>
          {/* Project Header & Shareable Link Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl font-bold text-slate-900">
                    {activeProject.title}
                  </h2>
                  <span
                    className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                      STATUS_STYLES[activeProject.quote_status].badge
                    }`}
                  >
                    {STATUS_STYLES[activeProject.quote_status].label}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-1">
                  Client: <strong>{activeProject.client_name}</strong>
                  {activeProject.client_phone
                    ? ` • ${activeProject.client_phone}`
                    : ""}
                  {activeProject.client_email
                    ? ` • ${activeProject.client_email}`
                    : ""}
                </p>
                {activeProject.summary && (
                  <p className="text-xs text-slate-500 mt-1">
                    {activeProject.summary}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeProject.quote_status === "draft" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateQuoteStatus("sent")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3 py-2 transition"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Mark Quote Sent</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyPortalLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium px-3 py-2 transition"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-teal-600" />
                      <span className="text-teal-700">Portal Link Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Client Portal Link</span>
                    </>
                  )}
                </button>

                <a
                  href={`/p/${activeProject.share_token}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-medium px-3 py-2 transition"
                >
                  <span>Preview Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {activeProject.client_feedback && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                <strong>Client Note:</strong> {activeProject.client_feedback}
              </div>
            )}

            {/* Financial KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Core Quote Total</p>
                <p className="text-lg font-bold text-slate-900">
                  KES {coreQuoteTotal.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Optional Add-ons</p>
                <p className="text-lg font-bold text-slate-600">
                  KES {optionalTotal.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Deposits / Paid</p>
                <p className="text-lg font-bold text-teal-600">
                  KES {totalPaid.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Balance Remaining</p>
                <p
                  className={`text-lg font-bold ${
                    balanceDue > 0 ? "text-amber-600" : "text-teal-600"
                  }`}
                >
                  KES {balanceDue.toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {loadingDetails ? (
            <p className="text-sm text-slate-500">Loading project details...</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 Columns: Itemized Quote Builder */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <h3 className="font-semibold text-base text-slate-900">
                  Itemized Quote ({quoteItems.length})
                </h3>

                <form
                  onSubmit={handleAddQuoteItem}
                  className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200"
                >
                  <input
                    type="text"
                    placeholder="Item / Service Name"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    required
                    className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Specs / Notes (optional)"
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    placeholder="Qty"
                    value={itemQty}
                    onChange={(e) => setItemQty(e.target.value)}
                    required
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Unit KES"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    required
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />

                  <div className="sm:col-span-6 flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={itemOptional}
                        onChange={(e) => setItemOptional(e.target.checked)}
                        className="rounded border-slate-300 text-teal-600"
                      />
                      <span>Mark as Optional Add-on</span>
                    </label>

                    <button
                      type="submit"
                      disabled={addingItem}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium px-3.5 py-2 transition disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{addingItem ? "Adding..." : "Add Line Item"}</span>
                    </button>
                  </div>
                </form>

                {quoteItems.length === 0 ? (
                  <p className="text-sm text-slate-500 py-3">
                    No quote line items yet. Add materials, labor, or service
                    packages above.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs text-slate-500">
                          <th className="py-2 pr-3">Item</th>
                          <th className="py-2 px-2">Qty</th>
                          <th className="py-2 px-2">Unit Price</th>
                          <th className="py-2 px-2">Line Total</th>
                          <th className="py-2 pl-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {quoteItems.map((item) => {
                          const lineTotal =
                            Number(item.quantity) * Number(item.unit_price);
                          return (
                            <tr key={item.id}>
                              <td className="py-2.5 pr-3">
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
                              <td className="py-2.5 px-2 text-slate-700">
                                {Number(item.quantity)}
                              </td>
                              <td className="py-2.5 px-2 text-slate-700">
                                KES {Number(item.unit_price).toLocaleString()}
                              </td>
                              <td className="py-2.5 px-2 font-semibold text-slate-900">
                                KES {lineTotal.toLocaleString()}
                              </td>
                              <td className="py-2.5 pl-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteQuoteItem(item.id)}
                                  className="p-1 text-slate-400 hover:text-red-600"
                                  title="Remove item"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right Column: Milestones & Deposits */}
              <div className="space-y-6">
                {/* Milestones Card */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <h3 className="font-semibold text-base text-slate-900">
                    Milestones ({milestones.length})
                  </h3>

                  <form onSubmit={handleAddMilestone} className="space-y-2">
                    <input
                      type="text"
                      placeholder="Milestone (e.g. Site Cabling)"
                      value={msTitle}
                      onChange={(e) => setMsTitle(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Details (optional)"
                        value={msDetails}
                        onChange={(e) => setMsDetails(e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="date"
                        value={msDueDate}
                        onChange={(e) => setMsDueDate(e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={addingMs}
                      className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium py-2 transition disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{addingMs ? "Adding..." : "Add Milestone"}</span>
                    </button>
                  </form>

                  <div className="divide-y divide-slate-100">
                    {milestones.map((ms) => (
                      <div
                        key={ms.id}
                        className="py-2.5 flex items-start justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => handleCycleMilestoneStatus(ms)}
                          className="flex items-start gap-2 text-left group"
                          title="Click to cycle status"
                        >
                          {ms.status === "completed" ? (
                            <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
                          ) : ms.status === "in_progress" ? (
                            <Clock className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                          )}
                          <div>
                            <p
                              className={`text-xs font-medium ${
                                ms.status === "completed"
                                  ? "line-through text-slate-400"
                                  : "text-slate-800"
                              }`}
                            >
                              {ms.title}
                            </p>
                            <p className="text-[11px] text-slate-500 capitalize">
                              {ms.status.replace("_", " ")}
                              {ms.due_date ? ` • Due ${ms.due_date}` : ""}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteMilestone(ms.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Deposits / Payments Card */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center gap-1.5">
                    <HandCoins className="w-4 h-4 text-teal-600" />
                    <h3 className="font-semibold text-base text-slate-900">
                      Deposits & Payments
                    </h3>
                  </div>

                  <form onSubmit={handleAddPayment} className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Label (e.g. 50% Deposit)"
                        value={payLabel}
                        onChange={(e) => setPayLabel(e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        placeholder="Amount (KES)"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        required
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                      >
                        <option value="M-Pesa">M-Pesa</option>
                        <option value="Cash">Cash</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Ref Code (optional)"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={addingPay}
                      className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium py-2 transition disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{addingPay ? "Saving..." : "Log Payment"}</span>
                    </button>
                  </form>

                  <div className="divide-y divide-slate-100">
                    {payments.map((pay) => (
                      <div
                        key={pay.id}
                        className="py-2 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-medium text-slate-800">
                            {pay.label} ({pay.payment_method})
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(pay.paid_at).toLocaleDateString()}
                            {pay.reference_code
                              ? ` • ${pay.reference_code}`
                              : ""}
                          </p>
                        </div>
                        <span className="font-bold text-teal-700">
                          KES {Number(pay.amount).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}