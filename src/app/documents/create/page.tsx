"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import NoteEditorForm from "@/components/editor/NoteEditorForm";
import BuilderTokenForm from "@/components/editor/BuilderTokenForm";
import TemplatePreview from "@/components/preview/TemplatePreview";
import BuilderTemplatePreview from "@/components/preview/BuilderTemplatePreview";
import { TemplateProps, TEMPLATES } from "@/templates/registry";
import { DynamicTokenDTO } from "@/types/template-builder";
import { FiArrowLeft, FiLoader, FiZap, FiEdit3, FiFileText, FiSave } from "react-icons/fi";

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
  const searchParams = useSearchParams();
  const initialAdmissionId = searchParams.get("admissionId") || "";

  const [admissions, setAdmissions] = useState<AdmissionDetail[]>([]);
  const [selectedAdmissionId, setSelectedAdmissionId] = useState(initialAdmissionId);
  const [availableTemplates, setAvailableTemplates] = useState<AvailableTemplateOption[]>([]);
  const [selectedBuilderTemplateId, setSelectedBuilderTemplateId] = useState<string | null>(null);
  const [selectedTemplateSlug, setSelectedTemplateSlug] = useState<string>("discharge-summary");
  const [admission, setAdmission] = useState<AdmissionDetail | null>(null);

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

  const [hasGenerated, setHasGenerated] = useState(false);

  // When template selection changes, update the content keys
  const handleTemplateChange = (selectionValue: string) => {
    setHasGenerated(false);
    setSuccessBanner(null);
    setGenerationError(null);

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

  // Load published & built-in templates for selection
  useEffect(() => {
    fetch("/api/documents/templates")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.templates)) {
          setAvailableTemplates(data.templates);
        }
      })
      .catch((err) => console.error("Error loading templates:", err));
  }, []);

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

  // Load recent admissions for selection
  useEffect(() => {
    fetch("/api/patients?limit=50")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data) => {
        if (data?.patients) {
          const admList: AdmissionDetail[] = [];
          for (const p of data.patients) {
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
          setAdmissions(admList);
        }
      });
  }, []);

  // Fetch complete admission details when selected
  useEffect(() => {
    if (!selectedAdmissionId) {
      setAdmission(null);
      return;
    }

    // Check if we already have it in the loaded admissions list
    const foundInList = admissions.find((a) => a.id === selectedAdmissionId);
    if (foundInList) {
      setAdmission(foundInList);
    }

    let isMounted = true;
    fetch(`/api/admissions/${selectedAdmissionId}`)
      .then(async (res) => {
        if (res.status === 401) {
          router.push(
            `/login?redirect=${encodeURIComponent(
              window.location.pathname + window.location.search
            )}`
          );
          return null;
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(
            errData?.error || `Failed to fetch admission details (${res.status})`
          );
        }
        return res.json();
      })
      .then((data) => {
        if (!isMounted || !data?.admission) return;
        setAdmission(data.admission);
        setGenerationError(null);
        // Pre-fill initial notes if available
        setAiContent((prev) => ({
          ...prev,
          ...(selectedTemplateSlug === "discharge-summary"
            ? {
                clinicalHistory:
                  prev.clinicalHistory || data.admission.clinicalHistory || "",
                examination:
                  prev.examination || data.admission.examinationFindings || "",
              }
            : {
                chiefComplaints:
                  prev.chiefComplaints || data.admission.symptoms || "",
                hopi: prev.hopi || data.admission.clinicalHistory || "",
              }),
        }));
      })
      .catch((err) => {
        if (isMounted) {
          console.error("Error loading admission:", err);
          if (!foundInList) {
            setGenerationError(
              err instanceof Error
                ? err.message
                : "Error loading admission details"
            );
          }
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedAdmissionId]);

  // Generate full note using AI
  const handleGenerateNote = async () => {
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
      setHasGenerated(true);
      const templateName =
        activeBuilderTemplate?.name ||
        TEMPLATES[selectedTemplateSlug]?.name ||
        "Clinical document";
      setSuccessBanner(
        `${templateName} generated successfully! Review the populated fields below, edit any token, or open 'A4 Document Preview'.`
      );
    } catch (err) {
      setGenerationError(
        err instanceof Error ? err.message : "Error during AI note generation"
      );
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
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save draft");
      }

      router.push(`/documents/${data.document.id}`);
    } finally {
      setIsSaving(false);
    }
  };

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
              {admission.treatmentDetails && (
                <p className="text-xs text-gray-600 mt-1 truncate">
                  <span className="font-semibold">Treatment recorded:</span>{" "}
                  {admission.treatmentDetails}
                </p>
              )}

              {/* Generate button */}
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleGenerateNote}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-semibold shadow-xs disabled:opacity-50 transition-colors"
                >
                  {isGenerating ? (
                    <>
                      <FiLoader className="w-4 h-4 animate-spin" />
                      <span>Generating Note with AI...</span>
                    </>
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
                <span className="text-xs text-gray-500">
                  Generates realistic clinical findings, vitals, and narrative matching the selected template.
                </span>
              </div>
            </div>
          )}
        </div>

        {generationError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
            ❌ {generationError}
          </div>
        )}

        {successBanner && (
          <div className="mb-6 p-4 bg-green-50 border border-green-300 text-green-800 text-sm rounded-lg flex items-center justify-between shadow-xs">
            <span>{successBanner}</span>
            <button
              onClick={() => setActiveTab("preview")}
              className="ml-4 px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-semibold"
            >
              View Document Preview →
            </button>
          </div>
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
                    aiTokens={activeBuilderTemplate.tokens?.ai || []}
                    systemTokens={activeBuilderTemplate.tokens?.system || []}
                    values={aiContent}
                    onChangeValues={(updated) => setAiContent(updated)}
                    onSaveDraft={handleSaveDraft}
                    onPreview={(updated) => {
                      setAiContent(updated);
                      setActiveTab("preview");
                    }}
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
        <div className="p-8 text-center text-sm text-gray-500">
          Loading document generator...
        </div>
      }
    >
      <CreateDocumentContent />
    </Suspense>
  );
}
