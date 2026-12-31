"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import NoteEditorForm from "@/components/editor/NoteEditorForm";
import BuilderTokenForm from "@/components/editor/BuilderTokenForm";
import TemplatePreview from "@/components/preview/TemplatePreview";
import BuilderTemplatePreview from "@/components/preview/BuilderTemplatePreview";
import { TemplateProps, TEMPLATES } from "@/templates/registry";
import { DynamicTokenDTO } from "@/types/template-builder";
import {
  useAdmissionDetailQuery,
  useDocumentsTemplatesQuery,
  usePatientsListQuery,
} from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import { FiArrowLeft, FiZap, FiEdit3, FiFileText, FiSave } from "react-icons/fi";

interface AvailableTemplateOption {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  category?: string | null;
  isBuilderTemplate: boolean;
  pageCount: number;
  tokens?: {
    all: DynamicTokenDTO[];
    ai: DynamicTokenDTO[];
    system: DynamicTokenDTO[];
  } | null;
}

interface AdmissionDetail {
  id: string;
  ipdNumber: string;
  admissionDate: string;
  dischargeDate?: string | null;
  primaryDiagnosis: string;
  secondaryDiagnosis?: string | null;
  clinicalHistory?: string | null;
  symptoms?: string | null;
  examinationFindings?: string | null;
  treatmentDetails?: string | null;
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
  diagnosis?: {
    id: string;
    name: string;
    commonSymptoms?: string[] | null;
    typicalFindings?: string | null;
    typicalTreatment?: string | null;
    clinicalSummaryTemplate?: string | null;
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
}

const TEMPLATE_OPTIONS = [
  {
    id: "discharge-summary",
    name: "Discharge Summary (Standard Inpatient Template v1.0)",
  },
  {
    id: "doctor-initial-assessment",
    name: "Doctor Initial Assessment (VSSH/DIAF/FORM/09)",
  },
];

function getDefaultContentForTemplate(templateSlug: string): Record<string, string> {
  if (templateSlug === "doctor-initial-assessment") {
    return {
      temp: "",
      pulse: "",
      bp: "",
      rr: "",
      wt: "",
      height: "",
      painScore: "",
      painLocation: "",
      pallor: "No",
      clubbing: "No",
      icterus: "No",
      edema: "No",
      emaciated: "No",
      bodyHabitus: "Average Built",
      allergies: "None",
      chiefComplaints: "",
      hopi: "",
      birthHistory: "",
      growthDevelopment: "",
      immunizationHistory: "",
      nutritionalHistory: "",
    };
  }
  return {
    clinicalHistory: "",
    examination: "",
    investigationSummary: "",
    hospitalCourse: "",
    conditionAtDischarge: "",
    dischargeAdvice: "",
  };
}

function CreateDocumentContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const searchParams = useSearchParams();
  const initialAdmissionId = searchParams.get("admissionId") || "";

  const [selectedAdmissionId, setSelectedAdmissionId] = useState(initialAdmissionId);
  const [selectedBuilderTemplateId, setSelectedBuilderTemplateId] = useState<string | null>(null);
  const [selectedTemplateSlug, setSelectedTemplateSlug] = useState<string>("discharge-summary");

  const { data: templatesData } = useDocumentsTemplatesQuery();
  const availableTemplates: AvailableTemplateOption[] = templatesData?.templates || [];

  const { data: patientsData } = usePatientsListQuery("", 1, 50);
  const admissions: AdmissionDetail[] = useMemo(() => {
    const patients = patientsData?.patients;
    if (!Array.isArray(patients)) return [];
    const admList: AdmissionDetail[] = [];
    for (const p of patients) {
      if (p.admissions) {
        for (const adm of p.admissions) {
          admList.push({
            ...adm,
            patient: {
              id: p.id,
              name: p.name,
              patientNumber: p.patientNumber,
              age: p.age,
              gender: p.gender,
            },
          });
        }
      }
    }
    return admList;
  }, [patientsData]);

  const {
    data: admissionDetailData,
    error: admissionDetailError,
  } = useAdmissionDetailQuery(selectedAdmissionId);

  const admission: AdmissionDetail | null = useMemo(() => {
    if (!selectedAdmissionId) return null;
    return (
      admissionDetailData?.admission ||
      admissions.find((a) => a.id === selectedAdmissionId) ||
      null
    );
  }, [selectedAdmissionId, admissionDetailData, admissions]);

  const activeBuilderTemplate =
    availableTemplates.find((t) => t.id === selectedBuilderTemplateId) || null;

  const [activeTab, setActiveTab] = useState<"editor" | "preview">("editor");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Content state for the note
  const [aiContent, setAiContent] = useState<Record<string, string>>(() =>
    getDefaultContentForTemplate("discharge-summary")
  );
  const [pendingUsageLogIds, setPendingUsageLogIds] = useState<string[]>([]);

  const [hasGenerated, setHasGenerated] = useState(false);

  // When template selection changes, update the content keys
  const handleTemplateChange = (selectionValue: string) => {
    setHasGenerated(false);
    setSuccessBanner(null);
    setGenerationError(null);
    setPendingUsageLogIds([]);

    if (selectionValue.startsWith("builder:")) {
      const bId = selectionValue.replace("builder:", "");
      const found = availableTemplates.find((t) => t.id === bId);
      setSelectedBuilderTemplateId(bId);
      if (found) setSelectedTemplateSlug(found.slug);
      setAiContent({});
      return;
    }

    setSelectedBuilderTemplateId(null);
    setSelectedTemplateSlug(selectionValue);
    const defaults = getDefaultContentForTemplate(selectionValue);
    if (admission) {
      if (selectionValue === "discharge-summary") {
        defaults.clinicalHistory = admission.clinicalHistory || "";
        defaults.examination = admission.examinationFindings || "";
      } else {
        defaults.chiefComplaints = admission.symptoms || "";
        defaults.hopi = admission.clinicalHistory || "";
      }
    }
    setAiContent(defaults);
  };

  // Pre-fill deterministic SYSTEM tokens whenever a Visual Builder template + admission are active
  useEffect(() => {
    if (!selectedBuilderTemplateId || !selectedAdmissionId) return;
    let active = true;
    fetch("/api/documents/preview-builder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        templateId: selectedBuilderTemplateId,
        admissionId: selectedAdmissionId,
        values: {},
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.dataDictionary) return;
        const stringified: Record<string, string> = {};
        for (const [k, v] of Object.entries(data.dataDictionary)) {
          stringified[k] = v === null || v === undefined ? "" : String(v);
        }
        setAiContent((prev) => ({ ...stringified, ...prev }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedBuilderTemplateId, selectedAdmissionId]);

  // Pre-fill narrative defaults once admission loads
  useEffect(() => {
    if (!admissionDetailData?.admission) return;
    const loaded = admissionDetailData.admission;
    setGenerationError(null);
    setAiContent((prev) => ({
      ...prev,
      ...(selectedTemplateSlug === "discharge-summary"
        ? {
            clinicalHistory:
              prev.clinicalHistory || loaded.clinicalHistory || "",
            examination:
              prev.examination || loaded.examinationFindings || "",
          }
        : {
            chiefComplaints: prev.chiefComplaints || loaded.symptoms || "",
            hopi: prev.hopi || loaded.clinicalHistory || "",
          }),
    }));
  }, [admissionDetailData, selectedTemplateSlug]);

  useEffect(() => {
    if (admissionDetailError && !admission) {
      setGenerationError(
        admissionDetailError instanceof Error
          ? admissionDetailError.message
          : "Error loading admission details"
      );
    }
  }, [admissionDetailError, admission]);

  // Generate full note using AI OR Zero-AI Diagnosis Protocol
  const handleGenerateNote = async (mode: "ai" | "protocol" = "ai") => {
    if (!selectedAdmissionId) return;

    try {
      setIsGenerating(true);
      setGenerationError(null);

      const res = await fetch("/api/generate-note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionId: selectedAdmissionId,
          templateSlug: selectedTemplateSlug,
          mode,
          ...(selectedBuilderTemplateId ? { templateId: selectedBuilderTemplateId } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate note");
      }

      const normalizedContent: Record<string, string> = {};
      if (data.content && typeof data.content === "object") {
        for (const [k, v] of Object.entries(data.content)) {
          normalizedContent[k] = v === null || v === undefined ? "" : String(v);
        }
      }

      setAiContent(normalizedContent);
      if (data.usageLogId) {
        setPendingUsageLogIds((prev) => [...prev, String(data.usageLogId)]);
      }
      setHasGenerated(true);
      const templateName =
        activeBuilderTemplate?.name ||
        TEMPLATES[selectedTemplateSlug]?.name ||
        "Clinical document";
      const sourceNote =
        data.generationSource === "protocol"
          ? " (Filled from Diagnosis Protocol — 0 AI tokens)"
          : data.generationSource === "cache"
          ? " (Loaded from clinical cache — 0 AI tokens)"
          : "";
      const msg = `${templateName} ready${sourceNote}! Review the populated fields below or open Document Preview.`;
      setSuccessBanner(msg);
      feedback.success(msg);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Error during note generation";
      setGenerationError(errMsg);
      feedback.error(errMsg);
    } finally {
      setIsGenerating(false);
    }
  };

  // Save document draft
  const handleSaveDraft = async (updatedContent: Record<string, string>) => {
    if (!admission) throw new Error("No admission selected");

    setIsSaving(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionId: admission.id,
          ...(selectedBuilderTemplateId ? { templateId: selectedBuilderTemplateId } : {}),
          templateSlug: selectedTemplateSlug,
          generatedContent: aiContent,
          finalContent: updatedContent,
          status: "DRAFT",
          ...(pendingUsageLogIds.length > 0 ? { usageLogIds: pendingUsageLogIds } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save draft");
      }

      queryClient.invalidateQueries({ queryKey: ["documents"] });
      feedback.success("Document draft saved");
      router.push(`/documents/${data.document.id}`);
    } finally {
      setIsSaving(false);
    }
  };

  const resolvedConsultantName = admission?.consultant?.name
    ? admission.consultant.qualification
      ? `${admission.consultant.name}, ${admission.consultant.qualification}`
      : admission.consultant.name
    : admission?.consultantName || undefined;

  const templateProps: TemplateProps | null = admission
    ? {
        patientData: {
          name: admission.patient.name,
          age: admission.patient.age,
          gender: admission.patient.gender,
          patientNumber: admission.patient.patientNumber,
          ipdNumber: admission.ipdNumber,
          admissionDate: new Date(admission.admissionDate).toISOString().split("T")[0],
          dischargeDate: admission.dischargeDate
            ? new Date(admission.dischargeDate).toISOString().split("T")[0]
            : undefined,
          primaryDiagnosis: admission.primaryDiagnosis,
          secondaryDiagnosis: admission.secondaryDiagnosis || undefined,
          department: admission.department?.name || undefined,
          ward: admission.ward?.name || admission.wardName || undefined,
          bed: admission.bed?.bedNumber || admission.bedNumber || undefined,
          wardLocation: admission.ward?.location?.name || undefined,
          unit: admission.department?.name || undefined,
          consultant: resolvedConsultantName,
          consultantSignatureUrl: admission.consultant?.signatureUrl || undefined,
        },
        generatedContent: aiContent,
      }
    : null;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto">
        <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Generate IPD Clinical Note
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Select admission &amp; document paper → Generate AI draft → Review &amp; Edit → Preview &amp; Save
            </p>
          </div>

          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded px-3 py-1.5 transition-colors"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span>Back to Documents</span>
          </Link>
        </div>

        {/* Step 1: Select Admission & Template */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1">
                1. Select IPD Admission *
              </label>
              <select
                value={selectedAdmissionId}
                onChange={(e) => setSelectedAdmissionId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
              >
                <option value="">-- Choose IPD Admission --</option>
                {admissions.map((adm) => (
                  <option key={adm.id} value={adm.id}>
                    {adm.ipdNumber} — {adm.patient.name} ({adm.primaryDiagnosis})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1">
                2. Select Document Paper / Template *
              </label>
              <select
                value={selectedBuilderTemplateId ? `builder:${selectedBuilderTemplateId}` : selectedTemplateSlug}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white font-medium text-gray-800 focus:ring-blue-500 focus:border-blue-500"
              >
                {availableTemplates.some((t) => t.isBuilderTemplate) && (
                  <optgroup label="Published Visual Templates (Dynamic Tokens + AI Prompts)">
                    {availableTemplates
                      .filter((t) => t.isBuilderTemplate)
                      .map((t) => (
                        <option key={t.id} value={`builder:${t.id}`}>
                          {t.name} ({t.tokens?.ai.length || 0} AI / {t.tokens?.system.length || 0} Sys tokens)
                        </option>
                      ))}
                  </optgroup>
                )}
                <optgroup label="Built-in Hospital Forms">
                  {TEMPLATE_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {/* Admission summary card */}
          {admission && (
            <div className="mt-4 pt-4 border-t border-gray-100 bg-blue-50/40 p-4 rounded-md">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
                <div>
                  <span className="font-semibold text-gray-900 text-sm">
                    {admission.patient.name}
                  </span>{" "}
                  <span className="text-xs text-gray-600">
                    ({admission.patient.age}y / {admission.patient.gender} • Reg:{" "}
                    {admission.patient.patientNumber})
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-blue-700">
                  IPD: {admission.ipdNumber}
                </span>
              </div>
              <p className="text-xs text-gray-700">
                <span className="font-semibold">Primary Diagnosis:</span>{" "}
                {admission.primaryDiagnosis}
              </p>
              {(admission.department || resolvedConsultantName || admission.ward || admission.bed) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                  {admission.department?.name && (
                    <span>
                      <strong>Dept:</strong> {admission.department.name}
                    </span>
                  )}
                  {resolvedConsultantName && (
                    <span className="inline-flex items-center gap-1.5">
                      <strong>Consultant:</strong> {resolvedConsultantName}
                      {admission.consultant?.signatureUrl && (
                        <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.2 text-[10px] font-semibold">
                          Signature Ready ✓
                        </span>
                      )}
                    </span>
                  )}
                  {(admission.ward?.name || admission.wardName) && (
                    <span>
                      <strong>Ward / Bed:</strong>{" "}
                      {admission.ward?.name || admission.wardName}
                      {admission.bed?.bedNumber || admission.bedNumber
                        ? ` · Bed ${admission.bed?.bedNumber || admission.bedNumber}`
                        : ""}
                    </span>
                  )}
                </div>
              )}
              {admission.treatmentDetails && (
                <p className="text-xs text-gray-600 mt-1 truncate">
                  <span className="font-semibold">Treatment recorded:</span>{" "}
                  {admission.treatmentDetails}
                </p>
              )}

              {/* Generate buttons */}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleGenerateNote("ai")}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-semibold shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isGenerating ? (
                    <Loader variant="inline" size="xs" color="white" label="Generating Note..." />
                  ) : (
                    <>
                      <FiZap className="w-4 h-4" />
                      <span>
                        {hasGenerated
                          ? `Regenerate Full ${activeBuilderTemplate?.name || TEMPLATES[selectedTemplateSlug]?.name || "Note"}`
                          : `Generate ${activeBuilderTemplate?.name || TEMPLATES[selectedTemplateSlug]?.name || "Draft"} with AI`}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleGenerateNote("protocol")}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
                  title="Populates sections deterministically from department diagnosis & bound symptoms without calling the LLM"
                >
                  <span>⚡ Quick Fill from Diagnosis Protocol (0 AI)</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {generationError && (
          <StatusBar
            variant="error"
            critical
            title="Generation error"
            message={generationError}
            onDismiss={() => setGenerationError(null)}
            className="mb-6"
          />
        )}

        {successBanner && (
          <StatusBar
            variant="success"
            message={successBanner}
            durationMs={6000}
            onDismiss={() => setSuccessBanner(null)}
            actionLabel="View Document Preview →"
            onAction={() => setActiveTab("preview")}
            className="mb-6"
          />
        )}

        {/* Step 2: Editor and Preview Tabs */}
        {admission && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-xs">
            <div className="flex border-b border-gray-200">
              <button
                type="button"
                onClick={() => setActiveTab("editor")}
                className={`flex items-center gap-1.5 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === "editor"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                <FiEdit3 className="w-4 h-4" />
                <span>Edit Sections ({Object.keys(aiContent).length} fields)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={`flex items-center gap-1.5 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === "preview"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                <FiFileText className="w-4 h-4" />
                <span>A4 Document Preview</span>
              </button>
            </div>

            <div className="p-6">
              {activeTab === "editor" ? (
                activeBuilderTemplate ? (
                  <BuilderTokenForm
                    templateId={activeBuilderTemplate.id}
                    admissionId={admission.id}
                    patientId={admission.patient.id}
                    aiTokens={activeBuilderTemplate.tokens?.ai || []}
                    systemTokens={activeBuilderTemplate.tokens?.system || []}
                    values={aiContent}
                    onChangeValues={(updated) => setAiContent(updated)}
                    onSaveDraft={handleSaveDraft}
                    onPreview={(updated) => {
                      setAiContent(updated);
                      setActiveTab("preview");
                    }}
                    onUsageLogged={(id) =>
                      setPendingUsageLogIds((prev) => [...prev, id])
                    }
                    isSaving={isSaving}
                  />
                ) : (
                  <NoteEditorForm
                    key={`${selectedTemplateSlug}-${hasGenerated ? "has-gen" : "initial"}`}
                    admissionId={admission.id}
                    templateSlug={selectedTemplateSlug}
                    initialContent={aiContent}
                    onChangeContent={(updated) => setAiContent(updated)}
                    onSaveDraft={handleSaveDraft}
                    onPreview={(updated) => {
                      setAiContent(updated);
                      setActiveTab("preview");
                    }}
                    onUsageLogged={(id) =>
                      setPendingUsageLogIds((prev) => [...prev, id])
                    }
                    isSaving={isSaving}
                  />
                )
              ) : activeBuilderTemplate ? (
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-xs text-gray-500">
                      Live A4 render using bound dynamic tokens &amp; Admin template layout.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("editor")}
                      className="px-3 py-1.5 border border-gray-300 rounded text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      ← Back to Editing
                    </button>
                  </div>

                  <BuilderTemplatePreview
                    templateId={activeBuilderTemplate.id}
                    admissionId={admission.id}
                    values={aiContent}
                  />

                  <div className="mt-6 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleSaveDraft(aiContent)}
                      disabled={isSaving}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-semibold disabled:opacity-50 transition-colors"
                    >
                      <FiSave className="w-4 h-4" />
                      <span>{isSaving ? "Saving..." : "Save and Finalize Draft"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                templateProps && (
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-xs text-gray-500">
                        Rendered with rough real-handwriting typography (Kalam) on pre-printed stationery.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("editor")}
                        className="px-3 py-1.5 border border-gray-300 rounded text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        ← Back to Editing
                      </button>
                    </div>

                    <TemplatePreview
                      props={templateProps}
                      templateSlug={selectedTemplateSlug}
                    />

                    <div className="mt-6 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSaveDraft(aiContent)}
                        disabled={isSaving}
                        className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-semibold disabled:opacity-50 transition-colors"
                      >
                        <FiSave className="w-4 h-4" />
                        <span>{isSaving ? "Saving..." : "Save and Finalize Draft"}</span>
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CreateDocumentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100/80 flex flex-col md:flex-row">
          <Navbar />
          <main className="flex-1 min-w-0">
            <PageSkeleton layout="detail" />
          </main>
        </div>
      }
    >
      <CreateDocumentContent />
    </Suspense>
  );
}
