"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import {
  QUERY_KEYS,
  useAdminDepartmentsQuery,
  useAdminDoctorsQuery,
} from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import {
  FiUserCheck,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiUploadCloud,
  FiX,
  FiPenTool,
  FiRotateCcw,
} from "react-icons/fi";

interface DoctorRow {
  id: string;
  name: string;
  qualification: string | null;
  designation: string | null;
  registrationNumber: string | null;
  phone: string | null;
  departmentId: string;
  signatureUrl: string | null;
  isActive: boolean;
  department?: { id: string; name: string; code: string | null };
  _count?: { admissions: number };
}

export default function AdminDoctorsPage() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();

  const [deptFilter, setDeptFilter] = useState("");
  const { data: deptData } = useAdminDepartmentsQuery();
  const departments: Array<{ id: string; name: string; code: string | null; isActive: boolean }> =
    deptData?.departments || [];

  const { data: docsData, isLoading, error } = useAdminDoctorsQuery(deptFilter || undefined);
  const doctors: DoctorRow[] = docsData?.doctors || [];

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<DoctorRow | null>(null);
  const [name, setName] = useState("");
  const [qualification, setQualification] = useState("");
  const [designation, setDesignation] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [isActive, setIsActive] = useState(true);

  // Signature handling: upload file OR draw on pad OR preview existing
  const [sigMode, setSigMode] = useState<"upload" | "draw">("upload");
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null);
  const [clearSignature, setClearSignature] = useState(false);
  const [saving, setSaving] = useState(false);

  // Mini HTML Canvas for drawing signature directly
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "doctors"] });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminDepartments });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.masterData });
  };

  const openCreate = () => {
    setEditing(null);
    setName("");
    setQualification("");
    setDesignation("Consultant");
    setRegistrationNumber("");
    setPhone("");
    setDepartmentId(departments.find((d) => d.isActive)?.id || departments[0]?.id || "");
    setIsActive(true);
    setSigMode("upload");
    setSignatureFile(null);
    setSignaturePreview(null);
    setClearSignature(false);
    setIsModalOpen(true);
  };

  const openEdit = (doc: DoctorRow) => {
    setEditing(doc);
    setName(doc.name);
    setQualification(doc.qualification || "");
    setDesignation(doc.designation || "");
    setRegistrationNumber(doc.registrationNumber || "");
    setPhone(doc.phone || "");
    setDepartmentId(doc.departmentId);
    setIsActive(doc.isActive);
    setSigMode("upload");
    setSignatureFile(null);
    setSignaturePreview(doc.signatureUrl || null);
    setClearSignature(false);
    setIsModalOpen(true);
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(
      ((e.clientX - rect.left) / rect.width) * canvas.width,
      ((e.clientY - rect.top) / rect.height) * canvas.height
    );
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0b3b91";
    ctx.lineTo(
      ((e.clientX - rect.left) / rect.width) * canvas.width,
      ((e.clientY - rect.top) / rect.height) * canvas.height
    );
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    setSignaturePreview(dataUrl);
    setSignatureFile(null);
    setClearSignature(false);
  };

  const resetDrawPad = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignaturePreview(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      feedback.warning("Doctor name is required");
      return;
    }
    if (!departmentId) {
      feedback.warning("Please select a Department before saving the doctor");
      return;
    }

    try {
      setSaving(true);
      const fd = new FormData();
      fd.append("name", name.trim());
      fd.append("departmentId", departmentId);
      if (qualification.trim()) fd.append("qualification", qualification.trim());
      if (designation.trim()) fd.append("designation", designation.trim());
      if (registrationNumber.trim()) fd.append("registrationNumber", registrationNumber.trim());
      if (phone.trim()) fd.append("phone", phone.trim());
      fd.append("isActive", String(isActive));

      if (clearSignature) {
        fd.append("clearSignature", "true");
      } else if (signatureFile) {
        fd.append("signatureFile", signatureFile);
      } else if (signaturePreview) {
        fd.append("signatureUrl", signaturePreview);
      }

      const res = await fetch(
        editing ? `/api/admin/doctors/${editing.id}` : "/api/admin/doctors",
        {
          method: editing ? "PUT" : "POST",
          body: fd,
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save consultant doctor");

      invalidateAll();
      feedback.success(
        editing ? `Updated ${name.trim()}` : `Added consultant ${name.trim()}`
      );
      setIsModalOpen(false);
    } catch (err: any) {
      feedback.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (doc: DoctorRow) => {
    const ok = await feedback.confirm({
      title: "Delete Consultant Doctor",
      message: `Are you sure you want to delete "${doc.name}"? Existing documents will retain snapshot text.`,
      confirmText: "Delete Doctor",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/admin/doctors/${doc.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete doctor");

      invalidateAll();
      feedback.success(`Consultant "${doc.name}" deleted`);
    } catch (err: any) {
      feedback.error(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 mb-2">
              <FiUserCheck className="w-3.5 h-3.5" />
              Consultant Directory &amp; Digital Signatures
            </span>
            <h1 className="text-2xl font-bold">Consultant Doctors</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Assign consultants to departments with digital signatures. Any document naming a consultant automatically embeds their signature.
            </p>
          </div>

          <button
            onClick={openCreate}
            disabled={departments.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 shadow transition-colors self-start sm:self-auto cursor-pointer"
          >
            <FiPlus className="w-4 h-4" />
            <span>Add Consultant Doctor</span>
          </button>
        </div>

        {departments.length === 0 && (
          <StatusBar
            variant="warning"
            title="Department required"
            message="Create at least one Department first so you can assign consultant doctors to it."
            actionLabel="Manage Departments →"
            onAction={() => {
              window.location.href = "/admin/departments";
            }}
          />
        )}

        {error && (
          <StatusBar
            variant="error"
            critical
            title="Could not load consultant doctors"
            message={error instanceof Error ? error.message : "Failed to load doctors"}
          />
        )}

        {/* Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600">Department:</span>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs text-slate-500">
            {doctors.length} consultant{doctors.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Doctors Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} hasAvatar lines={3} hasFooter />
            ))}
          </div>
        ) : doctors.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
            <FiUserCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-slate-800">No Consultant Doctors Found</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Add consultant doctors with their department and signature to auto-populate IPD notes and PDFs.
            </p>
            {departments.length > 0 ? (
              <button
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <FiPlus className="w-4 h-4" /> Add Consultant Doctor
              </button>
            ) : (
              <Link
                href="/admin/departments"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Go to Departments First
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {doctors.map((doc) => (
              <div
                key={doc.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                      {doc.department?.name || "Department"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        doc.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {doc.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900">{doc.name}</h3>
                    <p className="text-xs text-slate-600">
                      {[doc.qualification, doc.designation].filter(Boolean).join(" • ") || "Consultant Physician"}
                    </p>
                    {doc.registrationNumber && (
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        Reg No: {doc.registrationNumber}
                      </p>
                    )}
                  </div>

                  {/* Signature Preview Box */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 h-20 flex flex-col items-center justify-center">
                    {doc.signatureUrl ? (
                      <img
                        src={doc.signatureUrl}
                        alt={`${doc.name} signature`}
                        className="max-h-14 max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        No signature uploaded yet
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400">
                    {doc._count?.admissions || 0} Admission(s)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openEdit(doc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <FiEdit2 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleDelete(doc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <FiTrash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create / Edit Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto">
            <form
              onSubmit={handleSave}
              className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  {editing ? "Edit Consultant Doctor" : "Add Consultant Doctor"}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-sm max-h-[75vh] overflow-y-auto">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department *
                  </label>
                  <select
                    required
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">-- Choose Department --</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Doctor Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Dr. A. K. Verma"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Qualification
                    </label>
                    <input
                      type="text"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder="e.g. MS, MCh"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Designation
                    </label>
                    <input
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="Senior Consultant"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reg. Number
                    </label>
                    <input
                      type="text"
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                      placeholder="MCI-48219"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="98XXXXXXXX"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Signature Upload or Draw */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Consultant Signature
                    </span>
                    <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSigMode("upload")}
                        className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 ${
                          sigMode === "upload" ? "bg-blue-600 text-white" : "text-slate-600"
                        }`}
                      >
                        <FiUploadCloud className="w-3 h-3" /> Upload Image
                      </button>
                      <button
                        type="button"
                        onClick={() => setSigMode("draw")}
                        className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 ${
                          sigMode === "draw" ? "bg-blue-600 text-white" : "text-slate-600"
                        }`}
                      >
                        <FiPenTool className="w-3 h-3" /> Draw Signature
                      </button>
                    </div>
                  </div>

                  {sigMode === "upload" ? (
                    <div className="space-y-2">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setSignatureFile(file);
                          setClearSignature(false);
                          const reader = new FileReader();
                          reader.onload = () => setSignaturePreview(String(reader.result || ""));
                          reader.readAsDataURL(file);
                        }}
                        className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Sign inside the box below using mouse or touch:</span>
                        <button
                          type="button"
                          onClick={resetDrawPad}
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                        >
                          <FiRotateCcw className="w-3 h-3" /> Clear Pad
                        </button>
                      </div>
                      <canvas
                        ref={canvasRef}
                        width={420}
                        height={120}
                        onPointerDown={startDraw}
                        onPointerMove={moveDraw}
                        onPointerUp={endDraw}
                        onPointerLeave={endDraw}
                        className="w-full h-28 bg-white rounded-lg border border-dashed border-slate-400 touch-none cursor-crosshair"
                      />
                    </div>
                  )}

                  {signaturePreview && (
                    <div className="flex items-center justify-between rounded-lg bg-white border border-slate-200 px-3 py-2">
                      <img
                        src={signaturePreview}
                        alt="Signature preview"
                        className="h-12 max-w-[200px] object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setSignatureFile(null);
                          setSignaturePreview(null);
                          setClearSignature(true);
                        }}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Remove Signature
                      </button>
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Consultant is Active</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 bg-slate-50 px-5 py-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader variant="inline" size="xs" color="white" label="Saving..." />
                  ) : (
                    <span>{editing ? "Update Doctor" : "Add Consultant"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
