"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  User,
  Users2,
  ClipboardCheck,
  Upload,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Sparkles,
  X,
  ShieldCheck,
} from "lucide-react";
import { getApiBaseUrl } from "@/lib/api";

const ORGANIZATION_TYPES = [
  "Cricket Academy",
  "Cricket Club",
  "Professional Team",
  "Other",
] as const;

const DESIGNATIONS = [
  "Owner",
  "Director",
  "Head Coach",
  "Manager",
  "Other",
] as const;

const AGE_GROUPS = ["Junior", "Senior", "Both"] as const;
const CRICKET_CATEGORIES = ["Men's", "Women's", "Both"] as const;

const CPI_REQUIREMENT_OPTIONS = [
  "Player Performance Analytics",
  "Practice & Match Assessments",
  "AI Performance Reports",
  "Team Performance Management",
  "Complete CPI Platform",
] as const;

const PREFERRED_PLANS = [
  { value: "Free Trial", label: "Free Trial", desc: "Evaluate CPI with starter squad capacity" },
  { value: "Plus", label: "Plus", desc: "Growing academies & structured squad tracking" },
  { value: "Pro", label: "Pro", desc: "Full analytics, AI insights & multi-coach workflows" },
  { value: "Custom / Enterprise", label: "Custom / Enterprise", desc: "Associations, franchises & custom terms" },
] as const;

interface SubmissionConfirmation {
  id: number;
  applicationCode: string;
  clubName: string;
  status: string;
  submittedAt: string;
  message: string;
}

export default function BecomePartnerPage() {
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    // Section A - Organisation Information
    clubName: "",
    organizationType: "Cricket Academy",
    logoUrl: "",
    website: "",
    country: "",
    state: "",
    city: "",
    fullAddress: "",

    // Section B - Contact Information
    contactPersonName: "",
    designation: "Owner",
    officialEmail: "",
    phoneNumber: "",
    alternativeContact: "",

    // Section C - Cricket Organisation Details
    numberOfCoaches: "",
    numberOfPlayers: "",
    numberOfTeams: "",
    ageGroups: "Both",
    cricketCategory: "Both",

    // Section D - CPI Requirements
    cpiRequirements: ["Player Performance Analytics", "Practice & Match Assessments"] as string[],
    preferredPlan: "Free Trial",
    additionalRequirements: "",

    // Honeypot
    websiteConfirm: "",
  });

  const [logoUploading, setLogoUploading] = useState(false);
  const [logoFileName, setLogoFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<SubmissionConfirmation | null>(null);

  const handleRequirementToggle = (req: string) => {
    setFormData((prev) => {
      const exists = prev.cpiRequirements.includes(req);
      return {
        ...prev,
        cpiRequirements: exists
          ? prev.cpiRequirements.filter((r) => r !== req)
          : [...prev.cpiRequirements, req],
      };
    });
  };

  const compressAndValidateImage = (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
      const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
      if (!allowedTypes.includes(file.type.toLowerCase())) {
        reject(new Error("Only PNG, JPG, JPEG, or WebP logo images are allowed."));
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        reject(new Error("Please choose an image smaller than 5 MB."));
        return;
      }

      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new window.Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX_DIM = 400;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_DIM) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            }
          } else {
            if (height > MAX_DIM) {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Could not process logo image."));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error("Failed to encode logo image."));
                return;
              }
              const sanitizedFile = new File([blob], "club-logo.png", { type: "image/png" });
              resolve(sanitizedFile);
            },
            "image/png",
            0.9
          );
        };
        img.onerror = () => reject(new Error("Invalid or corrupted image file."));
        img.src = ev.target?.result as string;
      };
      reader.onerror = () => reject(new Error("Unable to read selected file."));
      reader.readAsDataURL(file);
    });
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setLogoUploading(true);
    try {
      const processedFile = await compressAndValidateImage(file);
      const multipart = new FormData();
      multipart.append("file", processedFile);

      const res = await fetch(`${getApiBaseUrl()}/public/partner-applications/logo`, {
        method: "POST",
        body: multipart,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Failed to upload club logo.");
      }

      setFormData((prev) => ({ ...prev, logoUrl: data.logoUrl || "" }));
      setLogoFileName(file.name);
    } catch (err: any) {
      setError(err.message || "Club logo upload failed.");
    } finally {
      setLogoUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!formData.clubName.trim()) {
      setError("Club / Academy Name is required.");
      return;
    }
    if (!formData.country.trim()) {
      setError("Country is required.");
      return;
    }
    if (!formData.city.trim()) {
      setError("City is required.");
      return;
    }
    if (!formData.contactPersonName.trim()) {
      setError("Contact Person Name is required.");
      return;
    }
    if (!formData.officialEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.officialEmail.trim())) {
      setError("Please enter a valid Official Email Address.");
      return;
    }
    if (!formData.phoneNumber.trim() || formData.phoneNumber.trim().length < 6) {
      setError("Please enter a valid Phone Number / WhatsApp Number.");
      return;
    }

    const coachesNum = Number(formData.numberOfCoaches);
    const playersNum = Number(formData.numberOfPlayers);
    if (!Number.isInteger(coachesNum) || coachesNum < 1) {
      setError("Number of Coaches must be at least 1.");
      return;
    }
    if (!Number.isInteger(playersNum) || playersNum < 1) {
      setError("Number of Players must be at least 1.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        clubName: formData.clubName.trim(),
        organizationType: formData.organizationType,
        logoUrl: formData.logoUrl || null,
        website: formData.website.trim() || null,
        country: formData.country.trim(),
        state: formData.state.trim() || null,
        city: formData.city.trim(),
        fullAddress: formData.fullAddress.trim() || null,
        contactPersonName: formData.contactPersonName.trim(),
        designation: formData.designation,
        officialEmail: formData.officialEmail.trim().toLowerCase(),
        phoneNumber: formData.phoneNumber.trim(),
        alternativeContact: formData.alternativeContact.trim() || null,
        numberOfCoaches: coachesNum,
        numberOfPlayers: playersNum,
        numberOfTeams: formData.numberOfTeams !== "" ? Number(formData.numberOfTeams) : null,
        ageGroups: formData.ageGroups,
        cricketCategory: formData.cricketCategory,
        cpiRequirements: formData.cpiRequirements,
        preferredPlan: formData.preferredPlan,
        additionalRequirements: formData.additionalRequirements.trim() || null,
        websiteConfirm: formData.websiteConfirm,
      };

      const res = await fetch(`${getApiBaseUrl()}/public/partner-applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Failed to submit partnership application. Please try again.");
      }

      setConfirmation({
        id: data.id,
        applicationCode: data.applicationCode,
        clubName: data.clubName,
        status: data.status || "PENDING_APPROVAL",
        submittedAt: data.submittedAt || new Date().toISOString(),
        message:
          data.message ||
          "Your CPI Partnership Application has been submitted successfully and is pending review.",
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      if (err.message && err.message.includes("Failed to fetch")) {
        setError("Unable to connect to CPI server. Please check your network connection.");
      } else {
        setError(err.message || "Submission failed. Please verify your details and try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="min-h-screen bg-[#090A0E] text-[#F3F4F6] flex flex-col justify-center p-6">
        <div className="max-w-lg w-full mx-auto bg-[#12141D] border border-[#D4AF37]/30 rounded-3xl p-8 shadow-2xl shadow-black/60 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#FCE8B2] text-[10px] font-black uppercase tracking-widest">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              Application Received
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight">
              Partnership Application Submitted
            </h1>
            <p className="text-xs sm:text-sm text-[#9CA3AF] leading-relaxed font-medium">
              {confirmation.message}
            </p>
          </div>

          <div className="bg-[#0E1017] border border-white/10 rounded-2xl p-5 space-y-3 text-left text-xs">
            <div className="flex items-center justify-between border-b border-white/8 pb-2.5">
              <span className="text-[#9CA3AF] font-bold uppercase tracking-wider">Application ID</span>
              <span className="text-[#D4AF37] font-black text-sm tracking-wider font-mono">
                {confirmation.applicationCode}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-white/8 pb-2.5">
              <span className="text-[#9CA3AF] font-bold uppercase tracking-wider">Organisation</span>
              <span className="text-white font-bold">{confirmation.clubName}</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/8 pb-2.5">
              <span className="text-[#9CA3AF] font-bold uppercase tracking-wider">Status</span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-black text-[10px] uppercase">
                {confirmation.status.replace(/_/g, " ")}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#9CA3AF] font-bold uppercase tracking-wider">Submitted On</span>
              <span className="text-white font-semibold">
                {new Date(confirmation.submittedAt).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="bg-[#D4AF37]/8 border border-[#D4AF37]/25 rounded-2xl p-4 text-left text-xs text-[#FCE8B2] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <p className="leading-relaxed font-medium">
              Our CPI onboarding team will review your organisation details, prepare your commercial quotation, and reach out via your official email before activating your club portal.
            </p>
          </div>

          <Link
            href="/login"
            className="w-full inline-flex items-center justify-center gap-2 py-4 px-6 rounded-2xl bg-gradient-to-r from-[#E5A93C] via-[#D4AF37] to-[#B8860B] hover:opacity-95 text-[#090A0E] font-black text-sm uppercase tracking-wider shadow-lg shadow-[#D4AF37]/25 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090A0E] text-[#F3F4F6] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Top Navigation & Brand Header */}
        <div className="flex items-center justify-between">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#12141D] border border-white/10 hover:border-[#D4AF37]/40 text-xs font-bold text-[#9CA3AF] hover:text-white transition-all"
          >
            <ArrowLeft className="w-4 h-4 text-[#D4AF37]" />
            <span>Back to Sign In</span>
          </Link>

          <span className="px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-[10px] font-black uppercase tracking-widest">
            Official Partner Onboarding
          </span>
        </div>

        {/* Hero Title */}
        <div className="text-center space-y-3">
          <div className="relative w-20 h-24 mx-auto">
            <Image src="/cpi-logo.png" alt="CPI Logo" fill className="object-contain" priority />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-tight">
            Become a{" "}
            <span className="bg-gradient-to-r from-[#FCE8B2] via-[#D4AF37] to-[#B8860B] bg-clip-text text-transparent">
              CPI Partner
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF] max-w-2xl mx-auto font-medium leading-relaxed">
            Submit your cricket academy, club, or professional team partnership application. Our team reviews every application before issuing commercial terms and activating your white-label CPI portal.
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 px-5 py-4 rounded-2xl text-xs sm:text-sm font-bold flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Honeypot field (hidden from human users) */}
          <div className="hidden" aria-hidden="true">
            <input
              type="text"
              name="websiteConfirm"
              tabIndex={-1}
              autoComplete="off"
              value={formData.websiteConfirm}
              onChange={(e) => setFormData({ ...formData, websiteConfirm: e.target.value })}
            />
          </div>

          {/* SECTION A – ORGANISATION INFORMATION */}
          <section className="bg-[#12141D] border border-white/10 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-center gap-3 border-b border-white/8 pb-4">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-black text-white uppercase tracking-wider">
                  Section A – Organisation Information
                </h2>
                <p className="text-[11px] text-[#9CA3AF] font-medium">
                  Basic details, branding logo, and location of your cricket organisation.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Club / Academy Name <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.clubName}
                  onChange={(e) => setFormData({ ...formData, clubName: e.target.value })}
                  placeholder="e.g. ABC Cricket Academy"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Organisation Type <span className="text-[#D4AF37]">*</span>
                </label>
                <select
                  required
                  value={formData.organizationType}
                  onChange={(e) => setFormData({ ...formData, organizationType: e.target.value })}
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold focus:outline-none"
                >
                  {ORGANIZATION_TYPES.map((type) => (
                    <option key={type} value={type} className="bg-[#12141D] text-white">
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              {/* Club Logo Upload */}
              <div className="md:col-span-2">
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Club Logo Upload
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-[#0E1017] border border-white/10 rounded-2xl p-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#181B27] border border-[#D4AF37]/30 flex items-center justify-center overflow-hidden shrink-0">
                    {formData.logoUrl ? (
                      <img src={formData.logoUrl} alt="Club logo preview" className="w-full h-full object-cover" />
                    ) : (
                      <Building2 className="w-6 h-6 text-[#D4AF37]/70" />
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <p className="text-xs font-bold text-white">
                      {logoFileName ? logoFileName : "Upload your official academy or club crest"}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF]">
                      Accepted formats: PNG, JPG, JPEG, WebP (max 2 MB after optimization).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={logoUploading}
                      onClick={() => logoInputRef.current?.click()}
                      className="px-4 py-2.5 rounded-xl bg-[#1B1E2C] hover:bg-[#23273A] border border-[#D4AF37]/40 text-xs font-black text-[#D4AF37] uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {logoUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      <span>{logoUploading ? "Uploading..." : "Upload Logo"}</span>
                    </button>
                    {formData.logoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({ ...prev, logoUrl: "" }));
                          setLogoFileName("");
                        }}
                        className="p-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-[#9CA3AF] hover:text-rose-300 border border-white/10 cursor-pointer"
                        title="Remove logo"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Website (Optional)
                </label>
                <input
                  type="text"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://youracademy.com"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Country <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder="e.g. India"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  State
                </label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="e.g. Tamil Nadu"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  City <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="e.g. Chennai"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Full Address
                </label>
                <textarea
                  rows={2}
                  value={formData.fullAddress}
                  onChange={(e) => setFormData({ ...formData, fullAddress: e.target.value })}
                  placeholder="Ground / Street address, postal code..."
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* SECTION B – CONTACT INFORMATION */}
          <section className="bg-[#12141D] border border-white/10 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-center gap-3 border-b border-white/8 pb-4">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-black text-white uppercase tracking-wider">
                  Section B – Contact Information
                </h2>
                <p className="text-[11px] text-[#9CA3AF] font-medium">
                  Primary point of contact for partnership review and commercial onboarding.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Contact Person Name <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.contactPersonName}
                  onChange={(e) => setFormData({ ...formData, contactPersonName: e.target.value })}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Designation <span className="text-[#D4AF37]">*</span>
                </label>
                <select
                  required
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold focus:outline-none"
                >
                  {DESIGNATIONS.map((d) => (
                    <option key={d} value={d} className="bg-[#12141D] text-white">
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Official Email Address <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={formData.officialEmail}
                  onChange={(e) => setFormData({ ...formData, officialEmail: e.target.value })}
                  placeholder="e.g. director@abccricket.com"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Phone Number / WhatsApp Number <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Alternative Contact (Optional)
                </label>
                <input
                  type="text"
                  value={formData.alternativeContact}
                  onChange={(e) => setFormData({ ...formData, alternativeContact: e.target.value })}
                  placeholder="Secondary phone number or email address"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* SECTION C – CRICKET ORGANISATION DETAILS */}
          <section className="bg-[#12141D] border border-white/10 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-center gap-3 border-b border-white/8 pb-4">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                <Users2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-black text-white uppercase tracking-wider">
                  Section C – Cricket Organisation Details
                </h2>
                <p className="text-[11px] text-[#9CA3AF] font-medium">
                  Estimated coaching staff, player capacity, squads, and cricket programs.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Number of Coaches <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={formData.numberOfCoaches}
                  onChange={(e) => setFormData({ ...formData, numberOfCoaches: e.target.value })}
                  placeholder="e.g. 5"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Number of Players <span className="text-[#D4AF37]">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={formData.numberOfPlayers}
                  onChange={(e) => setFormData({ ...formData, numberOfPlayers: e.target.value })}
                  placeholder="e.g. 120"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Number of Teams
                </label>
                <input
                  type="number"
                  min={0}
                  value={formData.numberOfTeams}
                  onChange={(e) => setFormData({ ...formData, numberOfTeams: e.target.value })}
                  placeholder="e.g. 6"
                  className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Age Groups
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {AGE_GROUPS.map((ag) => (
                    <button
                      key={ag}
                      type="button"
                      onClick={() => setFormData({ ...formData, ageGroups: ag })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
                        formData.ageGroups === ag
                          ? "bg-gradient-to-r from-[#E5A93C] to-[#D4AF37] text-[#090A0E] border-[#D4AF37]"
                          : "bg-[#0E1017] text-[#9CA3AF] border-white/10 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {ag}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                  Cricket Category
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CRICKET_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFormData({ ...formData, cricketCategory: cat })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
                        formData.cricketCategory === cat
                          ? "bg-gradient-to-r from-[#E5A93C] to-[#D4AF37] text-[#090A0E] border-[#D4AF37]"
                          : "bg-[#0E1017] text-[#9CA3AF] border-white/10 hover:border-white/25 hover:text-white"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* SECTION D – CPI REQUIREMENTS */}
          <section className="bg-[#12141D] border border-white/10 rounded-3xl p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-center gap-3 border-b border-white/8 pb-4">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-black text-white uppercase tracking-wider">
                  Section D – CPI Requirements
                </h2>
                <p className="text-[11px] text-[#9CA3AF] font-medium">
                  Select the CPI capabilities and preferred plan for your organisation.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-2.5">
                Select CPI Features (Multiple Allowed)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CPI_REQUIREMENT_OPTIONS.map((req) => {
                  const selected = formData.cpiRequirements.includes(req);
                  return (
                    <button
                      key={req}
                      type="button"
                      onClick={() => handleRequirementToggle(req)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? "bg-[#D4AF37]/12 border-[#D4AF37]/60 text-white"
                          : "bg-[#0E1017] border-white/10 text-[#9CA3AF] hover:border-white/25 hover:text-white"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                          selected
                            ? "bg-[#D4AF37] border-[#D4AF37] text-[#090A0E]"
                            : "border-white/30 bg-transparent"
                        }`}
                      >
                        {selected && <CheckCircle2 className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <span className="text-xs font-bold">{req}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-2.5">
                Preferred Plan <span className="text-[#D4AF37]">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {PREFERRED_PLANS.map((plan) => {
                  const active = formData.preferredPlan === plan.value;
                  return (
                    <button
                      key={plan.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, preferredPlan: plan.value })}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                        active
                          ? "bg-gradient-to-br from-[#D4AF37]/20 to-[#B8860B]/10 border-[#D4AF37] shadow-md shadow-[#D4AF37]/10"
                          : "bg-[#0E1017] border-white/10 hover:border-white/25"
                      }`}
                    >
                      <span className={`text-xs font-black uppercase ${active ? "text-[#FCE8B2]" : "text-white"}`}>
                        {plan.label}
                      </span>
                      <span className="text-[11px] text-[#9CA3AF] leading-snug font-medium">{plan.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-[#9CA3AF] uppercase tracking-wider mb-1.5">
                Additional Requirements (Optional)
              </label>
              <textarea
                rows={3}
                value={formData.additionalRequirements}
                onChange={(e) => setFormData({ ...formData, additionalRequirements: e.target.value })}
                placeholder="Share custom branding requests, academy rollout timelines, or specific coaching workflows..."
                className="w-full bg-[#0E1017] border border-white/10 focus:border-[#D4AF37] rounded-xl px-4 py-3 text-sm text-white font-semibold placeholder:text-[#6B7280] focus:outline-none"
              />
            </div>
          </section>

          {/* Submit Action */}
          <div className="pt-2 space-y-3">
            <button
              type="submit"
              disabled={submitting || logoUploading}
              className="w-full py-4.5 px-6 rounded-2xl bg-gradient-to-r from-[#E5A93C] via-[#D4AF37] to-[#B8860B] hover:opacity-95 text-[#090A0E] font-black text-base uppercase tracking-widest shadow-xl shadow-[#D4AF37]/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-[#090A0E]" />
                  <span>Submitting Application...</span>
                </>
              ) : (
                <span>SUBMIT APPLICATION</span>
              )}
            </button>
            <p className="text-center text-[11px] text-[#6B7280] font-semibold">
              No password is required now. Portal credentials and access are provisioned only after CPI review and commercial confirmation.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
