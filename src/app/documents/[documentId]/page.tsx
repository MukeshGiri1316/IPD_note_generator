"use client";

import React, { useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import NoteEditorForm from "@/components/editor/NoteEditorForm";
import BuilderTokenForm from "@/components/editor/BuilderTokenForm";
import TemplatePreview from "@/components/preview/TemplatePreview";
import BuilderTemplatePreview from "@/components/preview/BuilderTemplatePreview";
import { TemplateProps } from "@/templates/registry";
import { DynamicTokenDTO } from "@/types/template-builder";
import type { PreviewFontOverride } from "@/lib/fonts/handwriting-style";
import {
  QUERY_KEYS,
  useCurrentUserQuery,
  useDocumentDetailQuery,
} from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import {
  FiDownload,
  FiCheckCircle,
  FiFileText,
  FiEdit3,
  FiClock,
  FiTrash2,
  FiChevronLeft,
} from "react-icons/fi";

interface DocumentDetail {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  templateVersion: number;
  template?: {
    id: string;
    name: string;
    slug: string;
  };
  noteType: string;
  generatedContent: Record<string, string>;
  finalContent: Record<string, string>;
  admission: {
    id: string;
    ipdNumber: string;
    admissionDate: string;
    dischargeDate?: string | null;
    primaryDiagnosis: string;
    secondaryDiagnosis?: string | null;
    consultantName?: string | null;
    wardName?: string | null;
    bedNumber?: string | null;
    department?: { id: string; name: string } | null;
    consultant?: {
      id: string;
      name: string;
      qualification?: string | null;
      signatureUrl?: string | null;
    } | null;
    ward?: {
      id: string;
      name: string;
      location?: { id: string; name: string } | null;
    } | null;
    bed?: {
      id: string;
      bedNumber: string;
    } | null;
    patient: {
      id: string;
      name: string;
      patientNumber: string;
      age: number;
      gender: string;
    };
  };
  createdBy: { name: string; email: string };
  approvedBy?: { name: string; email: string } | null;
  approvedAt?: string | null;
  versions: {
    id: string;
    versionNumber: number;
    createdAt: string;
    changeDescription?: string | null;
    modifiedBy: { name: string };
    content: Record<string, string>;
  }[];
}

interface PageProps {
  params: Promise<{ documentId: string }>;
}

export default function DocumentDetailPage({ params }: PageProps) {
  const { documentId } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const feedback = useFeedback();

  const { data: userData } = useCurrentUserQuery();
  const currentUser = userData?.user || null;

  const {
    data: docData,
    isLoading: loading,
    error: queryError,
  } = useDocumentDetailQuery(documentId);

  const doc: DocumentDetail | null = docData?.document || null;
  const isBuilderTemplate = Boolean(docData?.isBuilderTemplate);
  const boundTokens: {
    allTokens: DynamicTokenDTO[];
    aiTokens: DynamicTokenDTO[];
    systemTokens: DynamicTokenDTO[];
  } | null = docData?.boundTokens || null;

  const [activeTab, setActiveTab] = useState<"preview" | "editor" | "versions">("preview");
  const [draftContent, setDraftContent] = useState<Record<string, string> | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [previewFontOverride, setPreviewFontOverride] = useState<PreviewFontOverride>({
    mode: "default",
  });

  const error =
    actionError ||
    (queryError instanceof Error ? queryError.message : queryError ? "Error loading document" : null);

  // Save changes & create new version
  const handleSaveDraft = async (updatedContent: Record<string, string>) => {
    if (!doc) return;
    try {
      setIsSaving(true);
      setActionError(null);

      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          finalContent: updatedContent,
          changeDescription: `Edited by ${currentUser?.name || "clinician"}`,
          status: "REVIEWED",
        }),
      });

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "Failed to update document");
      }

      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.documentDetail(documentId) });
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] });
      setDraftContent(null);
      feedback.success("Document changes saved");
      setActiveTab("preview");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error saving document";
      setActionError(msg);
      feedback.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  // Clinician approval workflow
  const handleApprove = async () => {
    if (!doc) return;
    const ok = await feedback.confirm({
      title: "Approve Clinical Document",
      message: "Are you sure you want to approve this clinical document? Approved documents cannot be further edited.",
      confirmText: "Approve Document",
      variant: "primary",
    });
    if (!ok) {
      return;
    }

    try {
      setIsApproving(true);
      setActionError(null);

      const res = await fetch(`/api/documents/${doc.id}/approve`, {
        method: "POST",
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to approve document");
      }

      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.documentDetail(documentId) });
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] });
      feedback.success("Document approved and locked");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error approving document";
      setActionError(msg);
      feedback.error(msg);
    } finally {
      setIsApproving(false);
    }
  };

  // Official PDF download via Playwright API
  const handleDownloadPdf = async () => {
    if (!doc) return;
    try {
      setIsDownloadingPdf(true);
      const res = await fetch("/api/generate-pdf/ipd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: doc.id,
          fontOverride: previewFontOverride,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to generate PDF");
      }

      const isDoctorAssessment =
        doc.template?.slug === "doctor-initial-assessment" ||
        doc.noteType === "DOCTOR_INITIAL_ASSESSMENT";
      const prefix = isBuilderTemplate && doc.template?.name
        ? doc.template.name.replace(/[^a-zA-Z0-9]+/g, "_")
        : isDoctorAssessment
        ? "Doctor_Initial_Assessment"
        : "Discharge_Summary";

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${prefix}_${doc.admission.ipdNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      feedback.success("PDF generated and downloaded");
    } catch (err) {
      feedback.error(err instanceof Error ? err.message : "Error generating PDF");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleDeleteDocument = async () => {
    if (!doc) return;
    const ok = await feedback.confirm({
      title: "Delete Clinical Document",
      message: `Are you sure you want to permanently delete this document (${doc.admission.ipdNumber} — ${doc.admission.patient.name})? This action cannot be undone.`,
      confirmText: "Delete Document",
      variant: "danger",
    });
    if (!ok) return;

    try {
      setIsDeleting(true);
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to delete document");
      }

      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      feedback.success("Document deleted");
      router.replace("/documents");
      router.refresh();
    } catch (err) {
      feedback.error(err instanceof Error ? err.message : "Error deleting document");
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100/80 flex flex-col md:flex-row">
        <Navbar />
        <main className="flex-1 min-w-0">
          <PageSkeleton layout="detail" />
        </main>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
        <Navbar />
        <main className="flex-1 min-w-0 max-w-4xl mx-auto p-8">
          <StatusBar
            variant="error"
            critical
            title="Unable to load document"
            message={error || "Document not found."}
          />
        </main>
      </div>
    );
  }

  const p = doc.admission.patient;
  const isApproved = doc.status === "APPROVED";
  const canApprove =
    !isApproved &&
    (currentUser?.role === "DOCTOR" || currentUser?.role === "ADMIN");

  const templateSlug = doc.template?.slug || (doc.noteType === "DOCTOR_INITIAL_ASSESSMENT" ? "doctor-initial-assessment" : "discharge-summary");
  const docTitle = doc.template?.name || (templateSlug === "doctor-initial-assessment" ? "Doctor Initial Assessment" : "Discharge Summary");

  const activeContent: Record<string, string> =
    draftContent ?? ((doc.finalContent as Record<string, string>) || {});

  const resolvedConsultantInfo = docData?.consultantResolution as
    | { consultantName?: string; signatureUrl?: string }
    | undefined;
  const resolvedConsultantName =
    activeContent["admission.consultant"] ||
    resolvedConsultantInfo?.consultantName ||
    (doc.admission.consultant?.name
      ? doc.admission.consultant.qualification
        ? `${doc.admission.consultant.name}, ${doc.admission.consultant.qualification}`
        : doc.admission.consultant.name
      : doc.admission.consultantName) ||
    undefined;
  const resolvedConsultantSig =
    activeContent["signature.consultant"] ||
    resolvedConsultantInfo?.signatureUrl ||
    doc.admission.consultant?.signatureUrl ||
    undefined;

  const templateProps: TemplateProps = {
    patientData: {
      name: p.name,
      age: p.age,
      gender: p.gender,
      patientNumber: p.patientNumber,
      ipdNumber: doc.admission.ipdNumber,
      admissionDate: new Date(doc.admission.admissionDate).toISOString().split("T")[0],
      dischargeDate: doc.admission.dischargeDate
        ? new Date(doc.admission.dischargeDate).toISOString().split("T")[0]
        : undefined,
      primaryDiagnosis: doc.admission.primaryDiagnosis,
      secondaryDiagnosis: doc.admission.secondaryDiagnosis || undefined,
      department: doc.admission.department?.name || undefined,
      ward: doc.admission.ward?.name || doc.admission.wardName || undefined,
      bed: doc.admission.bed?.bedNumber || doc.admission.bedNumber || undefined,
      wardLocation: doc.admission.ward?.location?.name || undefined,
      unit: doc.admission.department?.name || undefined,
      consultant: resolvedConsultantName,
      consultantSignatureUrl: resolvedConsultantSig,
    },
    generatedContent: activeContent,
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        {/* Back Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 transition-colors"
          >
            <FiChevronLeft className="w-4 h-4" />
            <span>Back to IPD Documents</span>
          </Link>
        </div>

        {/* Document Hero Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-200 border border-blue-400/30 font-mono">
                  {doc.admission.ipdNumber}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                    doc.status === "APPROVED"
                      ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                      : doc.status === "REVIEWED"
                      ? "bg-sky-500/20 text-sky-200 border border-sky-400/30"
                      : "bg-amber-500/20 text-amber-200 border border-amber-400/30"
                  }`}
                >
                  {doc.status}
                </span>
                <span className="text-xs text-slate-300 font-semibold">
                  v{doc.versions.length}
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight mt-2">{docTitle}</h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Patient:{" "}
                <Link
                  href={`/patients/${p.id}`}
                  className="font-semibold text-white underline decoration-blue-400/50 hover:text-blue-200"
                >
                  {p.name}
                </Link>{" "}
                ({p.patientNumber} • {p.age}y / {p.gender})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleDownloadPdf}
                disabled={isDownloadingPdf}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer shadow"
              >
                {isDownloadingPdf ? (
                  <Loader variant="inline" size="xs" color="white" label="Generating PDF..." />
                ) : (
                  <>
                    <FiDownload className="w-4 h-4" />
                    <span>Download PDF</span>
                  </>
                )}
              </button>

              {canApprove && (
                <button
                  onClick={handleApprove}
                  disabled={isApproving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer shadow"
                >
                  {isApproving ? (
                    <Loader variant="inline" size="xs" color="white" label="Approving..." />
                  ) : (
                    <>
                      <FiCheckCircle className="w-4 h-4" />
                      <span>Approve Document</span>
                    </>
                  )}
                </button>
              )}

              <button
                onClick={handleDeleteDocument}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-600/20 hover:bg-red-600/35 border border-red-400/35 text-red-200 rounded-xl text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isDeleting ? (
                  <Loader variant="inline" size="xs" color="white" label="Deleting..." />
                ) : (
                  <>
                    <FiTrash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-700/70 text-xs text-slate-300">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                Department
              </span>
              <span className="font-semibold text-white">
                {doc.admission.department?.name || "—"}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                Consultant In-Charge
              </span>
              <span className="font-semibold text-white inline-flex items-center gap-1.5">
                {resolvedConsultantName || "—"}
                {resolvedConsultantSig && (
                  <span className="rounded bg-emerald-500/20 border border-emerald-400/30 px-1.5 py-0.2 text-[10px] text-emerald-200">
                    Signed ✓
                  </span>
                )}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                Ward &amp; Bed
              </span>
              <span className="font-semibold text-white">
                {doc.admission.ward?.name || doc.admission.wardName || "—"}
                {doc.admission.bed?.bedNumber || doc.admission.bedNumber
                  ? ` · Bed ${doc.admission.bed?.bedNumber || doc.admission.bedNumber}`
                  : ""}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                Author / Approval
              </span>
              <span className="font-semibold text-white">
                {doc.createdBy.name}
                {doc.approvedBy ? ` • ✓ Dr. ${doc.approvedBy.name}` : ""}
              </span>
            </div>
          </div>
        </div>

        {/* Tabs: Preview / Edit / Version History */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="flex border-b border-slate-200 bg-slate-50/70">
            <button
              onClick={() => setActiveTab("preview")}
              className={`flex items-center gap-1.5 px-6 py-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === "preview"
                  ? "border-blue-600 text-blue-700 bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <FiFileText className="w-4 h-4" />
              <span>Document Preview</span>
            </button>

            {!isApproved && (
              <button
                onClick={() => setActiveTab("editor")}
                className={`flex items-center gap-1.5 px-6 py-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  activeTab === "editor"
                    ? "border-blue-600 text-blue-700 bg-white"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <FiEdit3 className="w-4 h-4" />
                <span>Edit Content</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab("versions")}
              className={`flex items-center gap-1.5 px-6 py-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === "versions"
                  ? "border-blue-600 text-blue-700 bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <FiClock className="w-4 h-4" />
              <span>Revisions ({doc.versions.length})</span>
            </button>
          </div>

          <div className="p-6">
            {activeTab === "preview" && (
              isBuilderTemplate && doc.template?.id ? (
                <BuilderTemplatePreview
                  templateId={doc.template.id}
                  admissionId={doc.admission.id}
                  values={activeContent}
                  fontOverride={previewFontOverride}
                  onFontOverrideChange={setPreviewFontOverride}
                  onDownloadPdf={handleDownloadPdf}
                  isDownloadingPdf={isDownloadingPdf}
                />
              ) : (
                <TemplatePreview
                  props={templateProps}
                  templateSlug={templateSlug}
                  fontOverride={
                    previewFontOverride.mode === "default"
                      ? { mode: "handwriting", fontFamily: "'Kalam', cursive, sans-serif" }
                      : previewFontOverride
                  }
                  onFontOverrideChange={setPreviewFontOverride}
                  onDownloadPdf={handleDownloadPdf}
                  isDownloadingPdf={isDownloadingPdf}
                />
              )
            )}

            {activeTab === "editor" && !isApproved && (
              isBuilderTemplate && doc.template?.id ? (
                <BuilderTokenForm
                  templateId={doc.template.id}
                  admissionId={doc.admission.id}
                  patientId={p.id}
                  documentId={doc.id}
                  aiTokens={boundTokens?.aiTokens || []}
                  systemTokens={boundTokens?.systemTokens || []}
                  values={activeContent}
                  onChangeValues={(updated) => setDraftContent(updated)}
                  onSaveDraft={handleSaveDraft}
                  onPreview={(updated) => {
                    setDraftContent(updated);
                    setActiveTab("preview");
                  }}
                  isSaving={isSaving}
                />
              ) : (
                <NoteEditorForm
                  admissionId={doc.admission.id}
                  documentId={doc.id}
                  templateSlug={templateSlug}
                  initialContent={activeContent}
                  onChangeContent={(updated) => setDraftContent(updated)}
                  onSaveDraft={handleSaveDraft}
                  onPreview={(updated) => {
                    setDraftContent(updated);
                    setActiveTab("preview");
                  }}
                  isSaving={isSaving}
                />
              )
            )}

            {activeTab === "versions" && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-gray-800 mb-2">
                  Document Revision History
                </h3>
                <div className="divide-y divide-gray-200 border border-gray-200 rounded-md">
                  {doc.versions.map((ver) => (
                    <div key={ver.id} className="p-4 flex justify-between items-center text-sm">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">
                            Version {ver.versionNumber}
                          </span>
                          {ver.versionNumber === doc.versions[0]?.versionNumber && (
                            <span className="px-1.5 py-0.2 bg-blue-100 text-blue-800 text-[10px] font-bold rounded">
                              CURRENT
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          {ver.changeDescription || "Updated clinical content"} • by{" "}
                          {ver.modifiedBy.name} on{" "}
                          {new Date(ver.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <button
                        onClick={() => {
                          setDraftContent(ver.content);
                          setActiveTab("preview");
                        }}
                        className="text-xs text-blue-600 hover:underline font-medium"
                      >
                        Inspect Version →
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
