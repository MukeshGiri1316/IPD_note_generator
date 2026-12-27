"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import {
  QUERY_KEYS,
  useAdminTemplatesQuery,
  usePromptConfigQuery,
  useTemplatePromptQuery,
} from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import {
  AiPromptConfigDTO,
  DynamicTokenDTO,
  TemplatePromptDTO,
} from "@/types/template-builder";
import {
  FiCpu,
  FiSave,
  FiRotateCcw,
  FiEye,
  FiTag,
  FiFileText,
  FiDatabase,
  FiCheck,
  FiSliders,
  FiExternalLink,
  FiBookOpen,
  FiCopy,
} from "react-icons/fi";

interface ExamplePromptPreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  clinicalFocus: string;
  tone: string;
  systemInstructions: string;
  userPromptTemplate: string;
}

const EXAMPLE_TEMPLATE_PROMPTS: ExamplePromptPreset[] = [
  {
    id: "surgical-discharge",
    label: "Surgical / IPD Discharge Summary",
    badge: "Complete Reference",
    description:
      "Ideal for postoperative or inpatient discharge templates with hospital course, medications, wound care, and follow-up advice.",
    clinicalFocus: "Orthopedic & General Surgery Inpatient Discharge Summary",
    tone: "Clinical, objective, structured, NABH-compliant",
    systemInstructions: `1. Summarize admission presentation chronologically into intra-operative / active inpatient management and post-procedure recovery.
2. Explicitly document surgical wound status (clean/dry/intact), drain/catheter removal timing, mobilization status, and thromboprophylaxis if relevant.
3. For discharge medications (list.medications), always include drug name, strength, frequency, route, and duration cleanly.
4. For clinical.allergies or vitals tokens with Allowed Options, pick strictly from the allowed choices unless patient history documents a specific drug allergy.
5. Respect every bound token's Word Limit strictly so text fits inside fixed A4 boxes without clipping.`,
    userPromptTemplate: `Generate a complete, NABH-compliant IPD Discharge Summary tailored for the following patient admission.

PATIENT & ADMISSION CONTEXT:
{{patient_context}}

CLINICAL DOCUMENTATION REQUIREMENTS:
1. Presenting Complaints & Clinical History: Summarize reason for admission, relevant comorbidities, and pertinent baseline findings concisely.
2. Hospital Course & Management: Describe diagnostics performed, procedures/interventions completed, clinical response, and complication-free recovery milestones.
3. Condition at Discharge & Vitals: Ensure hemodynamic stability and vitals are consistent with safe discharge criteria.
4. Discharge Advice & Follow-up Plan: Provide clear wound care/diet/activity precautions, red-flag emergency symptoms, and follow-up OPD schedule.

OUTPUT DISCIPLINE:
- Populate EVERY AI token listed in the Target AI Token Schema below using the exact JSON keys.
- Stay within each token's specified word limit and allowed options.
- Avoid generic filler phrases ("N/A", "Not specified"); synthesize appropriate clinical detail grounded in the diagnosis.`,
  },
  {
    id: "initial-assessment",
    label: "Doctor Initial Assessment (Admission Note)",
    badge: "ER / Ward Intake",
    description:
      "Designed for first-contact IPD admission forms focusing on chief complaints, allergies, pain score, vitals, and initial treatment plan.",
    clinicalFocus: "General Medicine & Multi-Specialty IPD Initial Assessment",
    tone: "Concise, diagnostic, medico-legal, action-oriented",
    systemInstructions: `1. Prioritize acute admission triage: duration/severity of chief complaints, red-flag systemic symptoms, and relevant past medical/surgical history.
2. Calibrate synthesized vitals (vitals.bp, vitals.pulse, vitals.temp, vitals.rr, vitals.painScore) realistically to the patient's age and primary diagnosis.
3. Verify and highlight allergy screening (clinical.allergies) and body habitus (vitals.bodyHabitus) strictly using the token's Allowed Options when present.
4. Frame initial investigations and medication plan logically for the first 24 hours of inpatient care.`,
    userPromptTemplate: `Prepare an accurate Doctor Initial Assessment note for a newly admitted IPD patient.

PATIENT & ADMISSION CONTEXT:
{{patient_context}}

ASSESSMENT FOCUS AREAS:
1. Chief Complaints & HOPI: Capture onset, duration, progression, and associated factors of the presenting illness.
2. General & Systemic Examination: Document pertinent positive and negative physical exam findings across CVS, RS, P/A, and CNS.
3. Risk Screening & Vitals: Complete all vital parameter tokens and allergy/pain screening fields realistically matching the diagnosis.
4. Initial Care Plan: Outline immediate ward monitoring, diagnostic workup, and initial therapeutic orders.

CRITICAL RULES:
- Return ONLY valid JSON matching the exact Target AI Token Schema keys appended below.
- Strictly adhere to each token's max word budget so every printed cell fits cleanly.`,
  },
];

interface TemplateListItem {
  id: string;
  name: string;
  category: string | null;
  status: string;
}

export default function AdminPromptsPage() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();

  const [activeTab, setActiveTab] = useState<"template" | "base">("template");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

  // Base Prompt state
  const [baseConfig, setBaseConfig] = useState<AiPromptConfigDTO | null>(null);
  const [baseSystemPrompt, setBaseSystemPrompt] = useState("");
  const [outputRules, setOutputRules] = useState("");
  const [temperature, setTemperature] = useState(0.35);
  const [maxTokens, setMaxTokens] = useState(3000);
  const [savingBase, setSavingBase] = useState(false);

  // Template Prompt state
  const [templatePrompt, setTemplatePrompt] = useState<TemplatePromptDTO | null>(null);
  const [clinicalFocus, setClinicalFocus] = useState("");
  const [tone, setTone] = useState("Clinical, objective, NABH-compliant");
  const [systemInstructions, setSystemInstructions] = useState("");
  const [userPromptTemplate, setUserPromptTemplate] = useState("");
  const [includeBasePrompt, setIncludeBasePrompt] = useState(true);
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Live assembled preview
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showExampleModal, setShowExampleModal] = useState(false);
  const [selectedExampleId, setSelectedExampleId] = useState<string>(EXAMPLE_TEMPLATE_PROMPTS[0].id);
  const [copiedExample, setCopiedExample] = useState(false);

  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const { data: basePromptData } = usePromptConfigQuery();
  const { data: templatesData } = useAdminTemplatesQuery();
  const templates: TemplateListItem[] = templatesData?.templates || [];

  useEffect(() => {
    if (basePromptData?.baseConfig) {
      setBaseConfig(basePromptData.baseConfig);
      setBaseSystemPrompt(basePromptData.baseConfig.baseSystemPrompt || "");
      setOutputRules(basePromptData.baseConfig.outputRules || "");
      setTemperature(basePromptData.baseConfig.temperature ?? 0.35);
      setMaxTokens(basePromptData.baseConfig.maxTokens ?? 3000);
    }
  }, [basePromptData]);

  useEffect(() => {
    if (!selectedTemplateId && templates.length > 0) {
      setSelectedTemplateId(templates[0].id);
    }
  }, [selectedTemplateId, templates]);

  const {
    data: templatePromptData,
    isFetching: loadingTemplatePrompt,
    error: templatePromptError,
  } = useTemplatePromptQuery(selectedTemplateId);

  const aiTokens: DynamicTokenDTO[] = templatePromptData?.boundTokens?.aiTokens || [];
  const systemTokens: DynamicTokenDTO[] = templatePromptData?.boundTokens?.systemTokens || [];
  const assembledPreview: { systemPrompt: string; userPrompt: string } | null =
    templatePromptData?.assembledPreview || null;

  useEffect(() => {
    if (!templatePromptData?.templatePrompt) return;
    setTemplatePrompt(templatePromptData.templatePrompt);
    setClinicalFocus(templatePromptData.templatePrompt.clinicalFocus || "");
    setTone(templatePromptData.templatePrompt.tone || "Clinical, objective, NABH-compliant");
    setSystemInstructions(templatePromptData.templatePrompt.systemInstructions || "");
    setUserPromptTemplate(templatePromptData.templatePrompt.userPromptTemplate || "");
    setIncludeBasePrompt(templatePromptData.templatePrompt.includeBasePrompt !== false);
  }, [templatePromptData]);

  useEffect(() => {
    if (templatePromptError) {
      setErrorBanner(
        templatePromptError instanceof Error
          ? templatePromptError.message
          : "Failed to load template prompt"
      );
    }
  }, [templatePromptError]);

  const handleSaveBasePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingBase(true);
      setErrorBanner(null);
      setStatusBanner(null);

      const res = await fetch("/api/admin/prompts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: "base",
          baseSystemPrompt,
          outputRules,
          temperature,
          maxTokens,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save base prompt");

      setBaseConfig(data.baseConfig);
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.promptsConfig });
      if (selectedTemplateId) {
        await queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.templatePrompt(selectedTemplateId),
        });
      }
      const msg = "Master Base Prompt saved and active for all AI generations.";
      setStatusBanner(msg);
      feedback.success(msg);
    } catch (err: any) {
      setErrorBanner(err.message);
      feedback.error(err.message);
    } finally {
      setSavingBase(false);
    }
  };

  const handleResetBasePrompt = async () => {
    const ok = await feedback.confirm({
      title: "Reset Master Base Prompt",
      message: "Reset the Master Base Prompt back to the recommended clinical baseline?",
      confirmText: "Reset to Default",
      variant: "warning",
    });
    if (!ok) {
      return;
    }
    try {
      setSavingBase(true);
      const res = await fetch("/api/admin/prompts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: "base", reset: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset base prompt");
      setBaseConfig(data.baseConfig);
      setBaseSystemPrompt(data.baseConfig.baseSystemPrompt);
      setOutputRules(data.baseConfig.outputRules || "");
      setTemperature(data.baseConfig.temperature);
      setMaxTokens(data.baseConfig.maxTokens);
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.promptsConfig });
      if (selectedTemplateId) {
        await queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.templatePrompt(selectedTemplateId),
        });
      }
      const msg = "Master Base Prompt reset to recommended hospital default.";
      setStatusBanner(msg);
      feedback.info(msg);
    } catch (err: any) {
      setErrorBanner(err.message);
      feedback.error(err.message);
    } finally {
      setSavingBase(false);
    }
  };

  const handleSaveTemplatePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplateId) return;

    try {
      setSavingTemplate(true);
      setErrorBanner(null);
      setStatusBanner(null);

      const res = await fetch("/api/admin/prompts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: "template",
          templateId: selectedTemplateId,
          clinicalFocus,
          tone,
          systemInstructions,
          userPromptTemplate,
          includeBasePrompt,
          isActive: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save template prompt");

      setTemplatePrompt(data.templatePrompt);
      await queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.templatePrompt(selectedTemplateId),
      });
      const msg = "Template prompt saved and preview refreshed.";
      setStatusBanner(msg);
      feedback.success(msg);
    } catch (err: any) {
      setErrorBanner(err.message);
      feedback.error(err.message);
    } finally {
      setSavingTemplate(false);
    }
  };

  const insertTokenIntoPrompt = (key: string) => {
    setUserPromptTemplate((prev) => `${prev}${prev.endsWith("\n") || !prev ? "" : " "}{{ ${key} }}`);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto">
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white mb-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                <FiCpu className="w-3.5 h-3.5" />
                AI Prompt Orchestration Studio
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Base Prompt &amp; Template AI Configuration
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Customize the global AI guide and tune per-template prompts with live visibility into all bound dynamic tokens.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setShowExampleModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/20 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 transition-colors"
            >
              <FiBookOpen className="w-4 h-4 text-amber-300" />
              <span>View Complete Example Prompts</span>
            </button>
            <Link
              href="/admin/tokens"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <FiTag className="w-4 h-4 text-blue-400" />
              <span>Manage Dynamic Tokens</span>
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mb-6">
          <button
            onClick={() => setActiveTab("template")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all ${
              activeTab === "template"
                ? "bg-slate-900 text-white shadow"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <FiFileText className="w-4 h-4" />
            <span>Template Prompt &amp; Bound Tokens</span>
          </button>

          <button
            onClick={() => setActiveTab("base")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all ${
              activeTab === "base"
                ? "bg-slate-900 text-white shadow"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <FiSliders className="w-4 h-4" />
            <span>Master Base Prompt (Global AI Guide)</span>
          </button>
        </div>

        {statusBanner && (
          <StatusBar
            variant="success"
            message={statusBanner}
            durationMs={4500}
            onDismiss={() => setStatusBanner(null)}
            className="mb-5"
          />
        )}

        {errorBanner && (
          <StatusBar
            variant="error"
            critical
            title="Prompt configuration error"
            message={errorBanner}
            onDismiss={() => setErrorBanner(null)}
            className="mb-5"
          />
        )}

        {loadingTemplatePrompt && (
          <div className="mb-4">
            <Loader variant="inline" size="xs" label="Loading template prompt and bound tokens..." />
          </div>
        )}

        {/* TAB 1: TEMPLATE PROMPT + BOUND TOKENS VIEW */}
        {activeTab === "template" ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Columns: Template Selector & Prompt Form */}
            <form
              onSubmit={handleSaveTemplatePrompt}
              className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Select Target Template
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} [{t.status}]
                      </option>
                    ))}
                  </select>
                </div>

                {selectedTemplateId && (
                  <div className="flex flex-wrap items-center gap-2 sm:pt-5">
                    <button
                      type="button"
                      onClick={() => setShowExampleModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <FiBookOpen className="w-3.5 h-3.5" />
                      <span>Example Prompt</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPreviewModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <FiEye className="w-3.5 h-3.5" />
                      <span>Preview Full Prompt</span>
                    </button>
                    <Link
                      href={`/admin/templates/${selectedTemplateId}/edit`}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <span>Open Studio</span>
                      <FiExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Clinical Focus / Department Specialty
                  </label>
                  <input
                    type="text"
                    value={clinicalFocus}
                    onChange={(e) => setClinicalFocus(e.target.value)}
                    placeholder="e.g. Orthopedic Post-Op Assessment, ICU Admission"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Documentation Tone
                  </label>
                  <input
                    type="text"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    placeholder="Clinical, objective, NABH-compliant"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-semibold text-slate-700 mb-1">
                  Template-Specific System Instructions
                </label>
                <p className="text-[11px] text-slate-500 mb-1.5">
                  Special rules for this form (e.g. bullet formatting preferences, specialty-specific vitals checks).
                </p>
                <textarea
                  rows={4}
                  value={systemInstructions}
                  onChange={(e) => setSystemInstructions(e.target.value)}
                  placeholder="Example: Focus heavily on wound healing notes, antibiotic duration, and explicit follow-up dates..."
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="text-xs">
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">
                    User Prompt Template *
                  </label>
                  <span className="text-[11px] text-blue-600 font-mono">
                    Keep {"{{patient_context}}"} where patient data should inject
                  </span>
                </div>
                <textarea
                  rows={7}
                  value={userPromptTemplate}
                  onChange={(e) => setUserPromptTemplate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs leading-relaxed focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeBasePrompt}
                    onChange={(e) => setIncludeBasePrompt(e.target.checked)}
                    className="rounded text-blue-600 h-4 w-4"
                  />
                  <span>Include Master Base Prompt (Recommended)</span>
                </label>

                <button
                  type="submit"
                  disabled={savingTemplate || !selectedTemplateId}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow hover:bg-blue-700 disabled:opacity-50"
                >
                  <FiSave className="w-4 h-4" />
                  <span>{savingTemplate ? "Saving Prompt..." : "Save Template Prompt"}</span>
                </button>
              </div>
            </form>

            {/* Right Column: Live Bound Dynamic Tokens for Selected Template */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 flex flex-col gap-4 h-fit">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Bound Template Tokens
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Auto-detected from Studio &amp; token bindings
                  </p>
                </div>
                <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 text-xs font-bold">
                  {aiTokens.length + systemTokens.length}
                </span>
              </div>

              {/* AI Generated Tokens */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1">
                    <FiCpu className="w-3.5 h-3.5" />
                    AI Generated ({aiTokens.length})
                  </span>
                  <span className="text-[10px] text-slate-400">Included in JSON Schema</span>
                </div>

                {aiTokens.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 p-3 text-[11px] text-slate-500 text-center">
                    No AI tokens bound to this template yet. Bind tokens in Studio or create template tokens.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {aiTokens.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 truncate">{t.title}</div>
                            <code className="text-[10px] font-mono text-indigo-700 block truncate">
                              {t.key}
                            </code>
                          </div>
                          <button
                            type="button"
                            onClick={() => insertTokenIntoPrompt(t.key)}
                            className="shrink-0 rounded bg-white border border-indigo-200 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                            title="Insert token into User Prompt"
                          >
                            + Insert
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {(t.overrideWordLimit || t.wordLimit) && (
                            <span className="rounded bg-white border border-indigo-200 px-1.5 py-0.2 text-[9px] font-semibold text-slate-700">
                              Max {t.overrideWordLimit || t.wordLimit}w
                            </span>
                          )}
                          {t.options && t.options.length > 0 && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[9px] font-semibold text-amber-800">
                              {t.options.length} options
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* System Generated Tokens */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                    <FiDatabase className="w-3.5 h-3.5" />
                    System Tokens ({systemTokens.length})
                  </span>
                  <span className="text-[10px] text-slate-400">Auto-filled from DB</span>
                </div>

                {systemTokens.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">No system tokens bound.</p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {systemTokens.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/40 px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-semibold text-slate-800 truncate">{t.title}</div>
                          <code className="text-[10px] font-mono text-emerald-700">{t.key}</code>
                        </div>
                        <button
                          type="button"
                          onClick={() => insertTokenIntoPrompt(t.key)}
                          className="shrink-0 rounded bg-white border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          + Insert
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: GLOBAL MASTER BASE PROMPT EDITOR */
          <form
            onSubmit={handleSaveBasePrompt}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {baseConfig?.name || "Master IPD Clinical AI Base Prompt"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Acts as the foundational system guide for all AI-generated IPD notes across the hospital.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetBasePrompt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 self-start"
              >
                <FiRotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Recommended Baseline</span>
              </button>
            </div>

            <div className="text-xs">
              <label className="block font-bold text-slate-700 mb-1.5">
                Master Base System Prompt *
              </label>
              <textarea
                rows={14}
                value={baseSystemPrompt}
                onChange={(e) => setBaseSystemPrompt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-4 font-mono text-xs leading-relaxed focus:border-blue-500 focus:outline-none bg-slate-50/40"
                required
              />
            </div>

            <div className="text-xs">
              <label className="block font-bold text-slate-700 mb-1.5">
                Strict JSON &amp; Output Formatting Rules
              </label>
              <textarea
                rows={5}
                value={outputRules}
                onChange={(e) => setOutputRules(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs leading-relaxed focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  LLM Temperature ({temperature})
                </label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <span className="text-[10px] text-slate-400">
                  Lower (0.2–0.4) keeps clinical phrasing factual and deterministic.
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Max Completion Tokens
                </label>
                <input
                  type="number"
                  min={500}
                  max={8000}
                  step={100}
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(parseInt(e.target.value, 10) || 3000)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={savingBase}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs sm:text-sm font-semibold text-white shadow hover:bg-blue-700 disabled:opacity-50"
              >
                <FiSave className="w-4 h-4" />
                <span>{savingBase ? "Saving Base Prompt..." : "Save Master Base Prompt"}</span>
              </button>
            </div>
          </form>
        )}
      </main>

      {/* Complete Example Prompts Reference Modal */}
      {showExampleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                  <FiBookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">Complete Example Prompts (Admin Reference)</h3>
                  <p className="text-[11px] text-slate-300">
                    Study how Clinical Focus, System Instructions, User Prompt Template, and {"{{patient_context}}"} combine with bound tokens.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExampleModal(false)}
                className="text-slate-400 hover:text-white text-sm font-semibold"
              >
                Close
              </button>
            </div>

            {/* Preset Tabs */}
            <div className="flex flex-wrap items-center gap-2 px-6 py-3 bg-slate-50 border-b border-slate-200">
              {EXAMPLE_TEMPLATE_PROMPTS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSelectedExampleId(preset.id);
                    setCopiedExample(false);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    selectedExampleId === preset.id
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span>{preset.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      selectedExampleId === preset.id
                        ? "bg-blue-500 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {preset.badge}
                  </span>
                </button>
              ))}
            </div>

            {(() => {
              const ex =
                EXAMPLE_TEMPLATE_PROMPTS.find((p) => p.id === selectedExampleId) ||
                EXAMPLE_TEMPLATE_PROMPTS[0];
              return (
                <>
                  <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900 text-[11.5px]">
                      <strong>How this works:</strong> {ex.description} Notice{" "}
                      <code className="font-mono bg-white px-1 rounded border border-amber-200">
                        {"{{patient_context}}"}
                      </code>{" "}
                      injects live patient demographics/diagnosis, and all AI tokens bound to your template are automatically appended as a JSON schema right below the user prompt.
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          1. Clinical Focus / Specialty
                        </div>
                        <div className="font-semibold text-slate-900">{ex.clinicalFocus}</div>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          2. Documentation Tone
                        </div>
                        <div className="font-semibold text-slate-900">{ex.tone}</div>
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        3. Template-Specific System Instructions
                      </div>
                      <pre className="whitespace-pre-wrap rounded-xl bg-slate-900 text-slate-100 p-4 font-mono text-[11px] leading-relaxed">
                        {ex.systemInstructions}
                      </pre>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        4. User Prompt Template
                      </div>
                      <pre className="whitespace-pre-wrap rounded-xl bg-slate-100 border border-slate-300 text-slate-900 p-4 font-mono text-[11px] leading-relaxed">
                        {ex.userPromptTemplate}
                      </pre>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 bg-slate-50 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(ex.userPromptTemplate);
                        setCopiedExample(true);
                        setTimeout(() => setCopiedExample(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedExample ? (
                        <>
                          <FiCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied User Prompt</span>
                        </>
                      ) : (
                        <>
                          <FiCopy className="w-3.5 h-3.5" />
                          <span>Copy User Prompt</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowExampleModal(false)}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setClinicalFocus(ex.clinicalFocus);
                          setTone(ex.tone);
                          setSystemInstructions(ex.systemInstructions);
                          setUserPromptTemplate(ex.userPromptTemplate);
                          setActiveTab("template");
                          setShowExampleModal(false);
                          setStatusBanner(
                            `Loaded "${ex.label}" example into the editor. Customize if needed and click "Save Template Prompt".`
                          );
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 shadow-2xs"
                      >
                        <FiCheck className="w-3.5 h-3.5" />
                        <span>Apply Complete Example to Active Template</span>
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Assembled Full Prompt Preview Modal */}
      {showPreviewModal && assembledPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <FiEye className="w-4 h-4 text-blue-400" />
                <span>Assembled Runtime Prompt Preview (Sent to AI Agent)</span>
              </h3>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="text-slate-400 hover:text-white text-sm font-semibold"
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                  1. System Prompt (Base + Template Focus + Output Rules)
                </h4>
                <pre className="whitespace-pre-wrap rounded-xl bg-slate-900 text-slate-100 p-4 font-mono text-[11px] leading-relaxed overflow-x-auto">
                  {assembledPreview.systemPrompt}
                </pre>
              </div>
              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                  2. User Prompt (Patient Context + Bound AI Token Schema)
                </h4>
                <pre className="whitespace-pre-wrap rounded-xl bg-slate-100 border border-slate-300 text-slate-900 p-4 font-mono text-[11px] leading-relaxed overflow-x-auto">
                  {assembledPreview.userPrompt}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
