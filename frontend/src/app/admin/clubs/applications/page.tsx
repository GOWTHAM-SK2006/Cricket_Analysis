"use client";

import React, { useState, useEffect } from "react";
import {
  FileText,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  Loader2,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  Globe,
  Users2,
  ShieldCheck,
  Calendar,
  Sparkles,
  Check,
  Ban,
} from "lucide-react";
import { useAdminToast } from "../../layout";
import { getApiBaseUrl } from "@/lib/api";
import CricketLoader from "@/components/CricketLoader";

interface PartnerApplicationItem {
  id: number;
  applicationCode: string;
  clubName: string;
  organizationType: string;
  logoUrl?: string | null;
  website?: string | null;
  country: string;
  state?: string | null;
  city: string;
  fullAddress?: string | null;
  contactPersonName: string;
  designation: string;
  officialEmail: string;
  phoneNumber: string;
  alternativeContact?: string | null;
  numberOfCoaches: number;
  numberOfPlayers: number;
  numberOfTeams?: number | null;
  ageGroups?: string | null;
  cricketCategory?: string | null;
  cpiRequirements: string[];
  preferredPlan: string;
  additionalRequirements?: string | null;
  status: string;
  reviewedByCoachId?: number | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  approvedPlan?: string | null;
  approvedMaxCoaches?: number | null;
  approvedMaxPlayers?: number | null;
  approvedStartDate?: string | null;
  approvedExpiryDate?: string | null;
  commercialTerms?: string | null;
  submittedAt: string;
  updatedAt?: string | null;
}

interface ApplicationsSummary {
  totalApplications: number;
  pendingCount: number;
  underReviewCount: number;
  quotationSentCount: number;
  paymentPendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  activatedCount: number;
}

const getAuthToken = () => {
  if (typeof window === "undefined") return "";
  return (
    localStorage.getItem("cpi_admin_token") ||
    localStorage.getItem("jwt_token") ||
    localStorage.getItem("token") ||
    ""
  );
};

const getTodayStr = () => new Date().toISOString().split("T")[0];
const addDaysStr = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
};

const PLAN_OPTIONS = ["Free Trial", "Plus", "Pro", "Custom / Enterprise"] as const;

export default function AdminClubApplicationsPage() {
  const { showToast } = useAdminToast();
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<PartnerApplicationItem[]>([]);
  const [summary, setSummary] = useState<ApplicationsSummary>({
    totalApplications: 0,
    pendingCount: 0,
    underReviewCount: 0,
    quotationSentCount: 0,
    paymentPendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    activatedCount: 0,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Modals
  const [viewingApp, setViewingApp] = useState<PartnerApplicationItem | null>(null);
  const [approvingApp, setApprovingApp] = useState<PartnerApplicationItem | null>(null);
  const [rejectingApp, setRejectingApp] = useState<PartnerApplicationItem | null>(null);

  // Approve Configuration Form
  const [approveForm, setApproveForm] = useState({
    approvedPlan: "Pro",
    approvedMaxCoaches: "5",
    approvedMaxPlayers: "50",
    approvedStartDate: getTodayStr(),
    approvedExpiryDate: addDaysStr(365),
    commercialTerms: "",
    nextStage: "APPROVED",
  });
  const [approveError, setApproveError] = useState("");
  const [submittingApprove, setSubmittingApprove] = useState(false);

  // Reject Form
  const [rejectionReason, setRejectionReason] = useState("");
  const [submittingReject, setSubmittingReject] = useState(false);

  // Stage update state
  const [updatingStage, setUpdatingStage] = useState(false);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${getApiBaseUrl()}/admin/partner-applications`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Failed to load partnership applications");
      }
      const data = await res.json();
      setApplications(Array.isArray(data?.applications) ? data.applications : []);
      if (data?.summary) {
        setSummary(data.summary);
      }
    } catch (err: any) {
      console.error("Error fetching partner applications:", err);
      showToast(err.message || "Could not load applications", "error");
    } finally {
      setLoading(false);
    }
  };

  const openApproveModal = (app: PartnerApplicationItem) => {
    setApprovingApp(app);
    const defaultPlan = app.approvedPlan || app.preferredPlan || "Free Trial";
    const isTrial = defaultPlan === "Free Trial";
    setApproveForm({
      approvedPlan: defaultPlan,
      approvedMaxCoaches: String(app.approvedMaxCoaches ?? app.numberOfCoaches ?? 2),
      approvedMaxPlayers: String(app.approvedMaxPlayers ?? app.numberOfPlayers ?? 25),
      approvedStartDate: app.approvedStartDate || getTodayStr(),
      approvedExpiryDate: app.approvedExpiryDate || addDaysStr(isTrial ? 14 : 365),
      commercialTerms: app.commercialTerms || "",
      nextStage:
        app.status === "QUOTATION_SENT" || app.status === "PAYMENT_PENDING"
          ? app.status
          : "APPROVED",
    });
    setApproveError("");
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingApp) return;
    setApproveError("");

    const coaches = Number(approveForm.approvedMaxCoaches);
    const players = Number(approveForm.approvedMaxPlayers);
    if (!Number.isInteger(coaches) || coaches < 1) {
      setApproveError("Permitted number of coaches must be at least 1.");
      return;
    }
    if (!Number.isInteger(players) || players < 1) {
      setApproveError("Permitted number of players must be at least 1.");
      return;
    }
    if (approveForm.approvedExpiryDate < approveForm.approvedStartDate) {
      setApproveError("Expiry date must be on or after the start date.");
      return;
    }

    setSubmittingApprove(true);
    try {
      const res = await fetch(
        `${getApiBaseUrl()}/admin/partner-applications/${approvingApp.id}/approve`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getAuthToken()}`,
          },
          body: JSON.stringify({
            approvedPlan: approveForm.approvedPlan,
            approvedMaxCoaches: coaches,
            approvedMaxPlayers: players,
            approvedStartDate: approveForm.approvedStartDate,
            approvedExpiryDate: approveForm.approvedExpiryDate,
            commercialTerms: approveForm.commercialTerms.trim() || null,
            nextStage: approveForm.nextStage,
          }),
        }
      );

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Failed to approve application");
      }

      showToast(
        `Application ${approvingApp.applicationCode} saved as ${formatStatusLabel(data.status)}`,
        "success"
      );
      setApprovingApp(null);
      if (viewingApp && viewingApp.id === data.id) {
        setViewingApp(data);
      }
      await fetchApplications();
    } catch (err: any) {
      setApproveError(err.message || "Failed to save approval configuration.");
    } finally {
      setSubmittingApprove(false);
    }
  };

  const openRejectModal = (app: PartnerApplicationItem) => {
    setRejectingApp(app);
    setRejectionReason(app.rejectionReason || "");
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingApp) return;
    setSubmittingReject(true);
    try {
      const res = await fetch(
        `${getApiBaseUrl()}/admin/partner-applications/${rejectingApp.id}/reject`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getAuthToken()}`,
          },
          body: JSON.stringify({
            rejectionReason: rejectionReason.trim() || null,
          }),
        }
      );

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Failed to reject application");
      }

      showToast(`Application ${rejectingApp.applicationCode} marked as Rejected`, "info");
      setRejectingApp(null);
      if (viewingApp && viewingApp.id === data.id) {
        setViewingApp(data);
      }
      await fetchApplications();
    } catch (err: any) {
      showToast(err.message || "Rejection failed", "error");
    } finally {
      setSubmittingReject(false);
    }
  };

  const handleStageChange = async (appId: number, nextStatus: string) => {
    setUpdatingStage(true);
    try {
      const res = await fetch(
        `${getApiBaseUrl()}/admin/partner-applications/${appId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getAuthToken()}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Failed to update stage");
      }
      showToast(`Status updated to ${formatStatusLabel(data.status)}`, "info");
      setViewingApp(data);
      await fetchApplications();
    } catch (err: any) {
      showToast(err.message || "Stage update failed", "error");
    } finally {
      setUpdatingStage(false);
    }
  };

  const formatStatusLabel = (status: string) => {
    return (status || "PENDING_APPROVAL")
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const getStatusBadgeClasses = (status: string) => {
    switch ((status || "").toUpperCase()) {
      case "PENDING_APPROVAL":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "UNDER_REVIEW":
        return "bg-sky-50 text-sky-700 border-sky-200";
      case "QUOTATION_SENT":
      case "PAYMENT_PENDING":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "APPROVED":
      case "ACTIVATED":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "REJECTED":
        return "bg-rose-50 text-rose-700 border-rose-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const filteredApplications = applications.filter((app) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (app.applicationCode || "").toLowerCase().includes(q) ||
      (app.clubName || "").toLowerCase().includes(q) ||
      (app.contactPersonName || "").toLowerCase().includes(q) ||
      (app.officialEmail || "").toLowerCase().includes(q) ||
      (app.phoneNumber || "").toLowerCase().includes(q) ||
      (app.city || "").toLowerCase().includes(q) ||
      (app.country || "").toLowerCase().includes(q);
    const matchesStatus = statusFilter === "ALL" || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const kpis = [
    {
      title: "Total Applications",
      value: summary.totalApplications,
      sub: "All partnership requests",
      icon: FileText,
      color: "text-orange-600",
      bg: "bg-orange-50 border-orange-200",
    },
    {
      title: "Pending Approval",
      value: summary.pendingCount,
      sub: "Awaiting initial review",
      icon: Clock,
      color: "text-amber-600",
      bg: "bg-amber-50 border-amber-200",
    },
    {
      title: "Approved",
      value: summary.approvedCount + summary.quotationSentCount + summary.paymentPendingCount,
      sub: "Commercial & payment stage",
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-50 border-emerald-200",
    },
    {
      title: "Rejected",
      value: summary.rejectedCount,
      sub: "Declined applications",
      icon: XCircle,
      color: "text-rose-600",
      bg: "bg-rose-50 border-rose-200",
    },
  ];

  if (loading) {
    return <CricketLoader message="Loading Partnership Applications..." />;
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Partnership Applications</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-extrabold uppercase tracking-wider">
              Clubs Onboarding Queue
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Review incoming Become a CPI Partner applications, configure commercial terms, and approve or reject requests.
          </p>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.title} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">{kpi.title}</span>
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${kpi.bg} ${kpi.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-3xl font-black text-slate-900 tracking-tight">{kpi.value}</p>
              <p className="text-[11px] text-slate-500 mt-1 font-semibold">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Search & Status Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col lg:flex-row items-center justify-between gap-4">
        <div className="relative w-full lg:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Application ID, club, contact, email, or city..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-10 pr-4 text-xs font-medium focus:outline-none focus:border-orange-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold overflow-x-auto w-full lg:w-auto">
          {[
            { key: "ALL", label: "All" },
            { key: "PENDING_APPROVAL", label: "Pending" },
            { key: "UNDER_REVIEW", label: "Under Review" },
            { key: "QUOTATION_SENT", label: "Quotation Sent" },
            { key: "PAYMENT_PENDING", label: "Payment Pending" },
            { key: "APPROVED", label: "Approved" },
            { key: "REJECTED", label: "Rejected" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === tab.key
                  ? "bg-white text-slate-900 shadow-sm font-black"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Applications Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-extrabold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Application ID</th>
                <th className="px-4 py-3.5">Club / Academy</th>
                <th className="px-4 py-3.5">Contact Person</th>
                <th className="px-4 py-3.5">Email</th>
                <th className="px-4 py-3.5">Phone</th>
                <th className="px-4 py-3.5">Location</th>
                <th className="px-4 py-3.5">Coaches</th>
                <th className="px-4 py-3.5">Players</th>
                <th className="px-4 py-3.5">Preferred Plan</th>
                <th className="px-4 py-3.5">Application Date</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredApplications.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <FileText className="w-8 h-8 text-slate-400" />
                      <p className="text-sm font-bold text-slate-700">
                        {applications.length === 0
                          ? "No partnership applications submitted yet"
                          : "No applications match your filter"}
                      </p>
                      <p className="text-xs text-slate-400">
                        {applications.length === 0
                          ? "Applications submitted from 'Become a CPI Partner' on the login page will appear here."
                          : "Try adjusting your search query or status filter."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredApplications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-4 font-mono font-extrabold text-orange-600 whitespace-nowrap">
                      {app.applicationCode}
                    </td>
                    <td className="px-4 py-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-slate-900 text-orange-400 flex items-center justify-center font-black text-[11px] overflow-hidden border border-slate-200 shrink-0">
                          {app.logoUrl ? (
                            <img src={app.logoUrl} alt={app.clubName} className="w-full h-full object-cover" />
                          ) : (
                            <span>{app.clubName.substring(0, 2).toUpperCase()}</span>
                          )}
                        </div>
                        <div>
                          <p className="font-extrabold text-slate-900 whitespace-nowrap">{app.clubName}</p>
                          <p className="text-[10px] text-slate-400">{app.organizationType}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-bold text-slate-900 whitespace-nowrap">{app.contactPersonName}</p>
                      <p className="text-[10px] text-slate-400">{app.designation}</p>
                    </td>
                    <td className="px-4 py-4 text-slate-600 font-semibold">{app.officialEmail}</td>
                    <td className="px-4 py-4 text-slate-600 font-semibold whitespace-nowrap">{app.phoneNumber}</td>
                    <td className="px-4 py-4 text-slate-600 font-semibold whitespace-nowrap">
                      {[app.city, app.country].filter(Boolean).join(", ")}
                    </td>
                    <td className="px-4 py-4 font-extrabold text-slate-900">{app.numberOfCoaches}</td>
                    <td className="px-4 py-4 font-extrabold text-slate-900">{app.numberOfPlayers}</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-extrabold">
                        {app.preferredPlan}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-slate-500 whitespace-nowrap">
                      {app.submittedAt ? new Date(app.submittedAt).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${getStatusBadgeClasses(
                          app.status
                        )}`}
                      >
                        {formatStatusLabel(app.status)}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setViewingApp(app)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        {app.status !== "ACTIVATED" && (
                          <>
                            <button
                              onClick={() => openApproveModal(app)}
                              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              onClick={() => openRejectModal(app)}
                              className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* VIEW APPLICATION MODAL */}
      {viewingApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
          onClick={() => setViewingApp(null)}
        >
          <div
            className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-slate-900 text-orange-400 flex items-center justify-center font-black text-sm overflow-hidden border border-slate-200">
                  {viewingApp.logoUrl ? (
                    <img src={viewingApp.logoUrl} alt={viewingApp.clubName} className="w-full h-full object-cover" />
                  ) : (
                    <span>{viewingApp.clubName.substring(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-black text-slate-900">{viewingApp.clubName}</h2>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${getStatusBadgeClasses(
                        viewingApp.status
                      )}`}
                    >
                      {formatStatusLabel(viewingApp.status)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    {viewingApp.applicationCode} • Submitted{" "}
                    {viewingApp.submittedAt ? new Date(viewingApp.submittedAt).toLocaleString() : "—"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingApp(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">
              {/* Review Stage Quick Selector */}
              {viewingApp.status !== "ACTIVATED" && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-extrabold text-slate-900 uppercase text-[11px]">Workflow Stage</p>
                    <p className="text-[11px] text-slate-500">
                      Track review progress prior to commercial approval and payment confirmation.
                    </p>
                  </div>
                  <select
                    disabled={updatingStage}
                    value={viewingApp.status}
                    onChange={(e) => handleStageChange(viewingApp.id, e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:border-orange-500"
                  >
                    <option value="PENDING_APPROVAL">Pending Approval</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="QUOTATION_SENT">Quotation Sent</option>
                    <option value="PAYMENT_PENDING">Payment Pending</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
              )}

              {/* Organisation & Contact Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" /> Organisation Information
                  </p>
                  <p><span className="text-slate-400">Type:</span> <strong className="text-slate-900">{viewingApp.organizationType}</strong></p>
                  <p><span className="text-slate-400">Website:</span> <strong className="text-slate-900">{viewingApp.website || "—"}</strong></p>
                  <p><span className="text-slate-400">Location:</span> <strong className="text-slate-900">{[viewingApp.city, viewingApp.state, viewingApp.country].filter(Boolean).join(", ")}</strong></p>
                  <p><span className="text-slate-400">Full Address:</span> <strong className="text-slate-900">{viewingApp.fullAddress || "—"}</strong></p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> Contact Information
                  </p>
                  <p><span className="text-slate-400">Contact Person:</span> <strong className="text-slate-900">{viewingApp.contactPersonName}</strong></p>
                  <p><span className="text-slate-400">Designation:</span> <strong className="text-slate-900">{viewingApp.designation}</strong></p>
                  <p><span className="text-slate-400">Email:</span> <strong className="text-slate-900 break-all">{viewingApp.officialEmail}</strong></p>
                  <p><span className="text-slate-400">Phone / WhatsApp:</span> <strong className="text-slate-900">{viewingApp.phoneNumber}</strong></p>
                  <p><span className="text-slate-400">Alternative Contact:</span> <strong className="text-slate-900">{viewingApp.alternativeContact || "—"}</strong></p>
                </div>
              </div>

              {/* Cricket Org Details */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Users2 className="w-3.5 h-3.5" /> Cricket Organisation Details
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Coaches</span>
                    <strong className="text-sm font-black text-slate-900">{viewingApp.numberOfCoaches}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Players</span>
                    <strong className="text-sm font-black text-slate-900">{viewingApp.numberOfPlayers}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Teams</span>
                    <strong className="text-sm font-black text-slate-900">{viewingApp.numberOfTeams ?? "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Age Groups</span>
                    <strong className="text-slate-900">{viewingApp.ageGroups || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Category</span>
                    <strong className="text-slate-900">{viewingApp.cricketCategory || "—"}</strong>
                  </div>
                </div>
              </div>

              {/* CPI Requirements */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Selected CPI Features & Requirements
                  </p>
                  <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-extrabold">
                    Preferred Plan: {viewingApp.preferredPlan}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {viewingApp.cpiRequirements && viewingApp.cpiRequirements.length > 0 ? (
                    viewingApp.cpiRequirements.map((req) => (
                      <span
                        key={req}
                        className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 font-bold text-[11px]"
                      >
                        {req}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400">No specific features selected.</span>
                  )}
                </div>
                {viewingApp.additionalRequirements && (
                  <div className="pt-2 border-t border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      Additional Requirements
                    </span>
                    <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {viewingApp.additionalRequirements}
                    </p>
                  </div>
                )}
              </div>

              {/* Approved Configuration Summary (if approved) */}
              {viewingApp.approvedPlan && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <p className="text-[10px] font-black text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" /> Saved Approval Configuration
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-emerald-900">
                    <div><span className="text-[10px] block opacity-75">Final Plan</span><strong>{viewingApp.approvedPlan}</strong></div>
                    <div><span className="text-[10px] block opacity-75">Max Coaches</span><strong>{viewingApp.approvedMaxCoaches}</strong></div>
                    <div><span className="text-[10px] block opacity-75">Max Players</span><strong>{viewingApp.approvedMaxPlayers}</strong></div>
                    <div><span className="text-[10px] block opacity-75">Dates</span><strong>{viewingApp.approvedStartDate} → {viewingApp.approvedExpiryDate}</strong></div>
                  </div>
                  {viewingApp.commercialTerms && (
                    <p className="text-emerald-800 pt-1">
                      <span className="font-bold">Commercial Terms:</span> {viewingApp.commercialTerms}
                    </p>
                  )}
                </div>
              )}

              {/* Rejection Summary (if rejected) */}
              {viewingApp.status === "REJECTED" && viewingApp.rejectionReason && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-1">
                  <p className="text-[10px] font-black text-rose-700 uppercase tracking-wider">Rejection Reason</p>
                  <p className="text-rose-800 font-medium">{viewingApp.rejectionReason}</p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              {viewingApp.status !== "ACTIVATED" && (
                <>
                  <button
                    onClick={() => openApproveModal(viewingApp)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase cursor-pointer"
                  >
                    Approve & Configure
                  </button>
                  <button
                    onClick={() => openRejectModal(viewingApp)}
                    className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black uppercase cursor-pointer"
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                onClick={() => setViewingApp(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* APPROVE CONFIGURATION MODAL */}
      {approvingApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
          onClick={() => !submittingApprove && setApprovingApp(null)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-black text-slate-900 uppercase">
                  Approve Partnership — {approvingApp.clubName}
                </h2>
                <p className="text-[11px] text-slate-500 font-medium">
                  Configure final plan, limits, and commercial terms ({approvingApp.applicationCode}).
                </p>
              </div>
              <button
                disabled={submittingApprove}
                onClick={() => setApprovingApp(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApproveSubmit} className="p-6 space-y-4 text-xs">
              {approveError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl font-bold">
                  {approveError}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                Saving moves this application to the next activation stage. Access is not auto-activated until commercial approval and payment confirmation are completed.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Final Subscription Plan</label>
                  <select
                    value={approveForm.approvedPlan}
                    onChange={(e) => setApproveForm({ ...approveForm, approvedPlan: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-bold focus:outline-none focus:border-orange-500"
                  >
                    {PLAN_OPTIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Next Activation Stage</label>
                  <select
                    value={approveForm.nextStage}
                    onChange={(e) => setApproveForm({ ...approveForm, nextStage: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-bold focus:outline-none focus:border-orange-500"
                  >
                    <option value="APPROVED">Approved (Awaiting Activation)</option>
                    <option value="QUOTATION_SENT">Quotation Sent</option>
                    <option value="PAYMENT_PENDING">Payment Pending</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Permitted Coaches</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={approveForm.approvedMaxCoaches}
                    onChange={(e) => setApproveForm({ ...approveForm, approvedMaxCoaches: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-bold focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Permitted Players</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={approveForm.approvedMaxPlayers}
                    onChange={(e) => setApproveForm({ ...approveForm, approvedMaxPlayers: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-bold focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Subscription Start Date</label>
                  <input
                    type="date"
                    required
                    value={approveForm.approvedStartDate}
                    onChange={(e) => setApproveForm({ ...approveForm, approvedStartDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Subscription Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={approveForm.approvedExpiryDate}
                    onChange={(e) => setApproveForm({ ...approveForm, approvedExpiryDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Custom Commercial Terms (Optional)
                </label>
                <textarea
                  rows={3}
                  value={approveForm.commercialTerms}
                  onChange={(e) => setApproveForm({ ...approveForm, commercialTerms: e.target.value })}
                  placeholder="Enter agreed pricing, billing schedule, SLA, or onboarding notes..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  disabled={submittingApprove}
                  onClick={() => setApprovingApp(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingApprove}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submittingApprove && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Approval Configuration</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REJECT APPLICATION MODAL */}
      {rejectingApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => !submittingReject && setRejectingApp(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 space-y-5 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Reject Partnership Application</h3>
                <p className="text-slate-500 mt-0.5">
                  Reject application <strong className="text-slate-900">{rejectingApp.applicationCode}</strong> for{" "}
                  <strong className="text-slate-900">{rejectingApp.clubName}</strong>.
                </p>
              </div>
            </div>

            <form onSubmit={handleRejectSubmit} className="space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Rejection Reason (Optional)
                </label>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Provide an optional internal or applicant-facing reason for rejection..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={submittingReject}
                  onClick={() => setRejectingApp(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReject}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black uppercase flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submittingReject && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Reject</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
