"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Building2,
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Eye,
  Edit2,
  Trash2,
  X,
  Loader2,
  Upload,
  Mail,
  Phone,
  MapPin,
  Globe,
  Calendar,
  User,
  ShieldCheck,
  EyeOff,
  Power,
  Users2,
} from "lucide-react";
import { useAdminToast } from "@/app/admin/layout";
import { getApiBaseUrl } from "@/lib/api";
import CricketLoader from "@/components/CricketLoader";

interface ClubItem {
  id: number;
  name: string;
  logoUrl?: string | null;
  contactPerson?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  location?: string | null;
  country?: string | null;
  subscriptionPlan: "Free Trial" | "Premium" | string;
  subscriptionStartDate?: string | null;
  subscriptionExpiryDate?: string | null;
  clubAdminName?: string | null;
  clubAdminEmail?: string | null;
  adminCoachId?: number | null;
  coachCount: number;
  maxCoaches: number;
  status: "ACTIVE" | "TRIAL" | "SUSPENDED" | "EXPIRED" | string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

interface ClubsSummary {
  totalClubs: number;
  activeClubs: number;
  trialClubs: number;
  expiredClubs: number;
  suspendedClubs?: number;
}

interface ClubFormState {
  name: string;
  logoUrl: string;
  contactPerson: string;
  email: string;
  phoneNumber: string;
  location: string;
  country: string;
  subscriptionPlan: "Free Trial" | "Premium";
  subscriptionStartDate: string;
  subscriptionExpiryDate: string;
  clubAdminName: string;
  clubAdminEmail: string;
  temporaryPassword: string;
}

interface ClubsDirectoryViewProps {
  initialStatusFilter?: "ALL" | "ACTIVE" | "TRIAL" | "EXPIRED" | "SUSPENDED";
  pageTitle?: string;
  badgeLabel?: string;
}

const getTodayStr = () => new Date().toISOString().split("T")[0];

const addDaysStr = (baseDateStr: string, days: number) => {
  const d = baseDateStr ? new Date(baseDateStr) : new Date();
  if (isNaN(d.getTime())) return getTodayStr();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
};

const createInitialFormState = (): ClubFormState => {
  const today = getTodayStr();
  return {
    name: "",
    logoUrl: "",
    contactPerson: "",
    email: "",
    phoneNumber: "",
    location: "",
    country: "",
    subscriptionPlan: "Free Trial",
    subscriptionStartDate: today,
    subscriptionExpiryDate: addDaysStr(today, 14),
    clubAdminName: "",
    clubAdminEmail: "",
    temporaryPassword: "",
  };
};

const getAuthToken = () => {
  if (typeof window === "undefined") return "";
  return (
    localStorage.getItem("cpi_admin_token") ||
    localStorage.getItem("jwt_token") ||
    localStorage.getItem("token") ||
    ""
  );
};

export default function ClubsDirectoryView({
  initialStatusFilter = "ALL",
  pageTitle = "Clubs Overview",
  badgeLabel = "Academy & Club Directory",
}: ClubsDirectoryViewProps) {
  const { showToast } = useAdminToast();
  const [loading, setLoading] = useState(true);
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [summary, setSummary] = useState<ClubsSummary>({
    totalClubs: 0,
    activeClubs: 0,
    trialClubs: 0,
    expiredClubs: 0,
    suspendedClubs: 0,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "TRIAL" | "EXPIRED" | "SUSPENDED">(
    initialStatusFilter
  );

  // Add / Edit Modal State
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingClub, setEditingClub] = useState<ClubItem | null>(null);
  const [formData, setFormData] = useState<ClubFormState>(createInitialFormState);
  const [showTempPassword, setShowTempPassword] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  // View Modal State
  const [viewingClub, setViewingClub] = useState<ClubItem | null>(null);

  // Delete Confirmation Modal State
  const [deletingClub, setDeletingClub] = useState<ClubItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Status Toggle Loading State
  const [togglingClubId, setTogglingClubId] = useState<number | null>(null);

  useEffect(() => {
    fetchClubs();
  }, []);

  const fetchClubs = async () => {
    setLoading(true);
    try {
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/admin/clubs`, {
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message || "Failed to load clubs");
      }
      const data = await res.json();
      setClubs(Array.isArray(data?.clubs) ? data.clubs : []);
      if (data?.summary) {
        setSummary({
          totalClubs: data.summary.totalClubs ?? 0,
          activeClubs: data.summary.activeClubs ?? 0,
          trialClubs: data.summary.trialClubs ?? 0,
          expiredClubs: data.summary.expiredClubs ?? 0,
          suspendedClubs: data.summary.suspendedClubs ?? 0,
        });
      }
    } catch (err: any) {
      console.error("Error fetching clubs:", err);
      showToast(err.message || "Could not load clubs", "error");
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingClub(null);
    setFormData(createInitialFormState());
    setShowTempPassword(false);
    setFormError("");
    setShowFormModal(true);
  };

  const openEditModal = (club: ClubItem) => {
    setEditingClub(club);
    setFormData({
      name: club.name || "",
      logoUrl: club.logoUrl || "",
      contactPerson: club.contactPerson || "",
      email: club.email || "",
      phoneNumber: club.phoneNumber || "",
      location: club.location || "",
      country: club.country || "",
      subscriptionPlan: club.subscriptionPlan === "Premium" ? "Premium" : "Free Trial",
      subscriptionStartDate: club.subscriptionStartDate || getTodayStr(),
      subscriptionExpiryDate: club.subscriptionExpiryDate || addDaysStr(getTodayStr(), 14),
      clubAdminName: club.clubAdminName || "",
      clubAdminEmail: club.clubAdminEmail || "",
      temporaryPassword: "",
    });
    setShowTempPassword(false);
    setFormError("");
    setShowFormModal(true);
  };

  const handlePlanChange = (nextPlan: "Free Trial" | "Premium") => {
    setFormData((prev) => {
      if (!editingClub) {
        const start = prev.subscriptionStartDate || getTodayStr();
        const nextExpiry = nextPlan === "Premium" ? addDaysStr(start, 365) : addDaysStr(start, 14);
        return { ...prev, subscriptionPlan: nextPlan, subscriptionExpiryDate: nextExpiry };
      }
      return { ...prev, subscriptionPlan: nextPlan };
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_SIZE = 320;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/png", 0.9);
          setFormData((prev) => ({ ...prev, logoUrl: dataUrl }));
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveClub = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!formData.name.trim()) {
      setFormError("Club / Academy Name is required.");
      return;
    }
    if (!formData.clubAdminName.trim()) {
      setFormError("Club Admin Name is required.");
      return;
    }
    if (!formData.clubAdminEmail.trim()) {
      setFormError("Club Admin Email is required.");
      return;
    }
    if (!editingClub && formData.temporaryPassword.trim().length < 6) {
      setFormError("Temporary Password must be at least 6 characters.");
      return;
    }
    if (editingClub && formData.temporaryPassword.trim().length > 0 && formData.temporaryPassword.trim().length < 6) {
      setFormError("Temporary Password must be at least 6 characters if provided.");
      return;
    }

    setSaving(true);
    try {
      const baseUrl = getApiBaseUrl();
      const url = editingClub
        ? `${baseUrl}/admin/clubs/${editingClub.id}`
        : `${baseUrl}/admin/clubs`;
      const method = editingClub ? "PUT" : "POST";

      const payload: Record<string, any> = {
        name: formData.name.trim(),
        logoUrl: formData.logoUrl.trim() || null,
        contactPerson: formData.contactPerson.trim() || null,
        email: formData.email.trim() || null,
        phoneNumber: formData.phoneNumber.trim() || null,
        location: formData.location.trim() || null,
        country: formData.country.trim() || null,
        subscriptionPlan: formData.subscriptionPlan,
        subscriptionStartDate: formData.subscriptionStartDate || null,
        subscriptionExpiryDate: formData.subscriptionExpiryDate || null,
        clubAdminName: formData.clubAdminName.trim(),
        clubAdminEmail: formData.clubAdminEmail.trim().toLowerCase(),
      };

      if (formData.temporaryPassword.trim()) {
        payload.temporaryPassword = formData.temporaryPassword.trim();
      }

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.message || `Failed to ${editingClub ? "update" : "create"} club`);
      }

      showToast(
        editingClub
          ? `Club "${formData.name.trim()}" updated successfully!`
          : `Club "${formData.name.trim()}" created successfully!`,
        "success"
      );
      setShowFormModal(false);
      await fetchClubs();
    } catch (err: any) {
      setFormError(err.message || "Failed to save club.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (club: ClubItem) => {
    setTogglingClubId(club.id);
    try {
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/admin/clubs/${club.id}/status`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.message || "Failed to update club status");
      }
      const updated: ClubItem = await res.json();
      showToast(`Club "${updated.name}" is now ${formatStatusLabel(updated.status)}`, "info");
      await fetchClubs();
    } catch (err: any) {
      showToast(err.message || "Status update failed", "error");
    } finally {
      setTogglingClubId(null);
    }
  };

  const handleDeleteClub = async () => {
    if (!deletingClub) return;
    setDeleting(true);
    try {
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/admin/clubs/${deletingClub.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.message || "Failed to delete club");
      }
      showToast(`Club "${deletingClub.name}" deleted`, "success");
      setDeletingClub(null);
      await fetchClubs();
    } catch (err: any) {
      showToast(err.message || "Delete failed", "error");
    } finally {
      setDeleting(false);
    }
  };

  const formatStatusLabel = (status: string) => {
    switch ((status || "").toUpperCase()) {
      case "ACTIVE":
        return "Active";
      case "TRIAL":
        return "Trial";
      case "EXPIRED":
        return "Expired";
      case "SUSPENDED":
        return "Suspended";
      default:
        return status || "Unknown";
    }
  };

  const getStatusBadgeClasses = (status: string) => {
    switch ((status || "").toUpperCase()) {
      case "ACTIVE":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "TRIAL":
        return "bg-sky-50 text-sky-700 border-sky-200";
      case "EXPIRED":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "SUSPENDED":
        return "bg-rose-50 text-rose-700 border-rose-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const filteredClubs = clubs.filter((club) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (club.name || "").toLowerCase().includes(q) ||
      (club.clubAdminName || "").toLowerCase().includes(q) ||
      (club.clubAdminEmail || "").toLowerCase().includes(q) ||
      (club.email || "").toLowerCase().includes(q) ||
      (club.location || "").toLowerCase().includes(q) ||
      (club.country || "").toLowerCase().includes(q);
    const matchesStatus = statusFilter === "ALL" || (club.status || "").toUpperCase() === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const kpis = [
    {
      title: "Total Clubs",
      value: summary.totalClubs,
      sub: "Registered academies & clubs",
      icon: Building2,
      color: "text-orange-600",
      bg: "bg-orange-50 border-orange-200",
    },
    {
      title: "Active Clubs",
      value: summary.activeClubs,
      sub: "Live paid subscriptions",
      icon: CheckCircle2,
      color: "text-emerald-600",
      bg: "bg-emerald-50 border-emerald-200",
    },
    {
      title: "Trial Clubs",
      value: summary.trialClubs,
      sub: "Free trial onboarding",
      icon: Clock,
      color: "text-sky-600",
      bg: "bg-sky-50 border-sky-200",
    },
    {
      title: "Expired Clubs",
      value: summary.expiredClubs,
      sub: "Needs renewal or upgrade",
      icon: AlertTriangle,
      color: "text-rose-600",
      bg: "bg-rose-50 border-rose-200",
    },
  ];

  if (loading) {
    return <CricketLoader message="Loading Clubs Management..." />;
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-black text-slate-900 tracking-tight">{pageTitle}</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-extrabold uppercase tracking-wider">
              {badgeLabel}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Onboard cricket academies and clubs, manage subscription plans, monitor coach usage, and control club access.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-black rounded-xl shadow-md shadow-orange-600/25 transition-all self-start sm:self-auto cursor-pointer uppercase tracking-wider"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>+ Add Club</span>
        </button>
      </div>

      {/* 4 Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.title} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-orange-300 transition-all">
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

      {/* Search & Filter Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by club name, admin, email, or location..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-10 pr-4 text-xs font-medium focus:outline-none focus:border-orange-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold overflow-x-auto w-full md:w-auto">
          {(
            [
              { key: "ALL", label: "All" },
              { key: "ACTIVE", label: "Active" },
              { key: "TRIAL", label: "Trial" },
              { key: "EXPIRED", label: "Expired" },
              { key: "SUSPENDED", label: "Suspended" },
            ] as const
          ).map((tab) => (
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

      {/* Clubs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-extrabold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Club Logo & Name</th>
                <th className="px-5 py-3.5">Club Admin</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Location</th>
                <th className="px-5 py-3.5">Subscription Plan</th>
                <th className="px-5 py-3.5">Coach Usage</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Expiry Date</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredClubs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Building2 className="w-8 h-8 text-slate-400" />
                      <p className="text-sm font-bold text-slate-700">
                        {clubs.length === 0 ? "No clubs registered yet" : "No clubs match your filter"}
                      </p>
                      <p className="text-xs text-slate-400">
                        {clubs.length === 0
                          ? "Click '+ Add Club' above to register your first cricket academy or club."
                          : "Try adjusting your search query or status filter."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredClubs.map((club) => {
                  const isActiveOrTrial = club.status === "ACTIVE" || club.status === "TRIAL";
                  const usagePct =
                    club.maxCoaches > 0 ? Math.min(100, Math.round((club.coachCount / club.maxCoaches) * 100)) : 0;

                  return (
                    <tr key={club.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4 font-bold text-slate-900">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-900 text-orange-400 flex items-center justify-center font-black text-xs overflow-hidden border border-slate-200 shrink-0">
                            {club.logoUrl ? (
                              <img src={club.logoUrl} alt={club.name} className="w-full h-full object-cover" />
                            ) : (
                              <span>{club.name.substring(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                          <div>
                            <p className="font-extrabold text-slate-900">{club.name}</p>
                            <p className="text-[10px] text-slate-400">ID: CLB-{String(club.id).padStart(3, "0")}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-900 font-bold">{club.clubAdminName || "—"}</td>
                      <td className="px-5 py-4 text-slate-600 font-semibold">{club.clubAdminEmail || club.email || "—"}</td>
                      <td className="px-5 py-4 text-slate-600 font-semibold">
                        {[club.location, club.country].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            club.subscriptionPlan === "Premium"
                              ? "bg-orange-50 text-orange-700 border-orange-200"
                              : "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {club.subscriptionPlan}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="space-y-1 min-w-[70px]">
                          <span className="font-extrabold text-slate-900">
                            {club.coachCount}/{club.maxCoaches}
                          </span>
                          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-orange-500 rounded-full transition-all"
                              style={{ width: `${usagePct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${getStatusBadgeClasses(
                            club.status
                          )}`}
                        >
                          {club.status === "ACTIVE" && <CheckCircle2 className="w-3 h-3" />}
                          {club.status === "TRIAL" && <Clock className="w-3 h-3" />}
                          {club.status === "EXPIRED" && <AlertTriangle className="w-3 h-3" />}
                          {club.status === "SUSPENDED" && <XCircle className="w-3 h-3" />}
                          {formatStatusLabel(club.status)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500 font-semibold whitespace-nowrap">
                        {club.subscriptionExpiryDate || "—"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewingClub(club)}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                            title="View Club"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>

                          <button
                            onClick={() => openEditModal(club)}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                            title="Edit Club"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            onClick={() => handleToggleStatus(club)}
                            disabled={togglingClubId === club.id}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all border flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                              isActiveOrTrial
                                ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            }`}
                            title={isActiveOrTrial ? "Suspend Club" : "Activate Club"}
                          >
                            {togglingClubId === club.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Power className="w-3.5 h-3.5" />
                            )}
                            <span>{isActiveOrTrial ? "Suspend" : "Activate"}</span>
                          </button>

                          <button
                            onClick={() => setDeletingClub(club)}
                            className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition-all cursor-pointer"
                            title="Delete Club"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT CLUB MODAL */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
          onClick={() => !saving && setShowFormModal(false)}
        >
          <div
            className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                    {editingClub ? `Edit Club — ${editingClub.name}` : "Add New Club"}
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {editingClub
                      ? "Update club profile, subscription dates, and club administrator credentials."
                      : "Register a cricket academy/club and provision its Club Admin account."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveClub} className="p-6 space-y-6 overflow-y-auto flex-1">
              {formError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-bold">
                  {formError}
                </div>
              )}

              <div className="space-y-4">
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">
                  Club / Academy Details
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Club / Academy Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. ABC Cricket Academy"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Club Logo</label>
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                        {formData.logoUrl ? (
                          <img src={formData.logoUrl} alt="Logo preview" className="w-full h-full object-cover" />
                        ) : (
                          <Building2 className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="flex-1 flex flex-col sm:flex-row gap-2 w-full">
                        <input
                          type="text"
                          value={formData.logoUrl}
                          onChange={(e) => setFormData({ ...formData, logoUrl: e.target.value })}
                          placeholder="Paste logo URL or upload an image..."
                          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:border-orange-500"
                        />
                        <input
                          ref={logoFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => logoFileInputRef.current?.click()}
                          className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Contact Person</label>
                    <input
                      type="text"
                      value={formData.contactPerson}
                      onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Address</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="e.g. contact@abccricket.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Phone Number</label>
                    <input
                      type="tel"
                      value={formData.phoneNumber}
                      onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                      placeholder="e.g. +91 98765 43210"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Location</label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="e.g. Chennai"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Country</label>
                    <input
                      type="text"
                      value={formData.country}
                      onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                      placeholder="e.g. India"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">
                  Subscription & Licensing
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Subscription Plan <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.subscriptionPlan}
                      onChange={(e) => handlePlanChange(e.target.value as "Free Trial" | "Premium")}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:border-orange-500"
                    >
                      <option value="Free Trial">Free Trial (Max 2 Coaches)</option>
                      <option value="Premium">Premium (Max 10 Coaches)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Subscription Start Date</label>
                    <input
                      type="date"
                      value={formData.subscriptionStartDate}
                      onChange={(e) => setFormData({ ...formData, subscriptionStartDate: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Subscription Expiry Date</label>
                    <input
                      type="date"
                      value={formData.subscriptionExpiryDate}
                      onChange={(e) => setFormData({ ...formData, subscriptionExpiryDate: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">
                  Club Admin Account
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Club Admin Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.clubAdminName}
                      onChange={(e) => setFormData({ ...formData, clubAdminName: e.target.value })}
                      placeholder="e.g. Vikram Patel"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Club Admin Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.clubAdminEmail}
                      onChange={(e) => setFormData({ ...formData, clubAdminEmail: e.target.value })}
                      placeholder="e.g. admin@abccricket.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Temporary Password{" "}
                      {editingClub ? (
                        <span className="text-slate-400 font-medium">(Leave blank to keep existing password)</span>
                      ) : (
                        <span className="text-rose-500">*</span>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        type={showTempPassword ? "text" : "password"}
                        required={!editingClub}
                        value={formData.temporaryPassword}
                        onChange={(e) => setFormData({ ...formData, temporaryPassword: e.target.value })}
                        placeholder={
                          editingClub
                            ? "Enter new password (min 6 chars) to reset"
                            : "Enter temporary password (min 6 chars)"
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 pr-10 text-xs font-semibold focus:outline-none focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTempPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showTempPassword ? "Hide password" : "Show password"}
                      >
                        {showTempPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-orange-600/25 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Club</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW CLUB MODAL */}
      {viewingClub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setViewingClub(null)}
        >
          <div
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-orange-400 flex items-center justify-center font-black text-sm overflow-hidden border border-slate-200">
                  {viewingClub.logoUrl ? (
                    <img src={viewingClub.logoUrl} alt={viewingClub.name} className="w-full h-full object-cover" />
                  ) : (
                    <span>{viewingClub.name.substring(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900">{viewingClub.name}</h2>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    ID: CLB-{String(viewingClub.id).padStart(3, "0")} • {viewingClub.subscriptionPlan}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingClub(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1">
                    <User className="w-3 h-3" /> Contact Person
                  </span>
                  <p className="font-bold text-slate-900">{viewingClub.contactPerson || "—"}</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Phone Number
                  </span>
                  <p className="font-bold text-slate-900">{viewingClub.phoneNumber || "—"}</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1">
                    <Mail className="w-3 h-3" /> Club Email
                  </span>
                  <p className="font-bold text-slate-900 break-all">{viewingClub.email || "—"}</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Location & Country
                  </span>
                  <p className="font-bold text-slate-900">
                    {[viewingClub.location, viewingClub.country].filter(Boolean).join(", ") || "—"}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Club Admin
                  </span>
                  <p className="font-bold text-slate-900">{viewingClub.clubAdminName || "—"}</p>
                  <p className="text-[11px] text-slate-500 break-all">{viewingClub.clubAdminEmail || "—"}</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1">
                    <Users2 className="w-3 h-3" /> Coach Usage
                  </span>
                  <p className="font-extrabold text-slate-900 text-sm">
                    {viewingClub.coachCount} / {viewingClub.maxCoaches} Coaches
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Subscription Period
                  </span>
                  <p className="font-bold text-slate-900">
                    {viewingClub.subscriptionStartDate || "—"} → {viewingClub.subscriptionExpiryDate || "—"}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase flex items-center gap-1">
                    <Globe className="w-3 h-3" /> Status
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${getStatusBadgeClasses(
                      viewingClub.status
                    )}`}
                  >
                    {formatStatusLabel(viewingClub.status)}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                onClick={() => {
                  const target = viewingClub;
                  setViewingClub(null);
                  openEditModal(target);
                }}
                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black uppercase cursor-pointer"
              >
                Edit Club
              </button>
              <button
                onClick={() => setViewingClub(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CLUB CONFIRMATION MODAL */}
      {deletingClub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => !deleting && setDeletingClub(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-black text-slate-900">Delete Club</h3>
                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                  Are you sure you want to permanently delete{" "}
                  <span className="font-extrabold text-slate-900">{deletingClub.name}</span>? This action cannot be
                  undone.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeletingClub(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteClub}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Club</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
