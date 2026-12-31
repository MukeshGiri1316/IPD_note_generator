"use client";

import React, { useState } from "react";
import { DynamicTokenDTO } from "@/types/template-builder";
import { Loader } from "@/components/ui/Loader";
import { useFeedback } from "@/components/ui/StatusFeedbackProvider";
import { FiCpu, FiDatabase, FiRefreshCw, FiSave, FiEye, FiTag } from "react-icons/fi";

interface BuilderTokenFormProps {
  templateId: string;
  admissionId: string;
  patientId?: string;
  documentId?: string;
  aiTokens: DynamicTokenDTO[];
  systemTokens: DynamicTokenDTO[];
  values: Record<string, string>;
  onChangeValues: (updated: Record<string, string>) => void;
  onSaveDraft: (content: Record<string, string>) => void;
  onPreview: (content: Record<string, string>) => void;
  onUsageLogged?: (usageLogId: string) => void;
  isSaving?: boolean;
}

function countWords(str: string): number {
  const trimmed = (str || "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export default function BuilderTokenForm({
  templateId,
  admissionId,
  documentId,
  aiTokens,
  systemTokens,
  values,
  onChangeValues,
  onSaveDraft,
  onPreview,
  onUsageLogged,
  isSaving = false,
}: BuilderTokenFormProps) {
  const feedback = useFeedback();
  const [regeneratingKey, setRegeneratingKey] = useState<string | null>(null);
  const [showSystemFields, setShowSystemFields] = useState(true);

  const isPatientDataToken = (token: DynamicTokenDTO) =>
    token.key.startsWith("patient.") || token.category === "Patient";

  const visibleAiTokens = aiTokens.filter((t) => !isPatientDataToken(t));
  const visibleSystemTokens = systemTokens.filter((t) => !isPatientDataToken(t));

  const handleFieldChange = (key: string, val: string) => {
    onChangeValues({
      ...values,
      [key]: val,
    });
  };

  const handleOptionClick = (token: DynamicTokenDTO, option: string) => {
    const current = (values[token.key] || "").trim();
    if (!current) {
      handleFieldChange(token.key, option);
      return;
    }
    // Toggle option if comma-separated multi-select or replace if exact match
    const parts = current
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.includes(option)) {
      handleFieldChange(
        token.key,
        parts.filter((p) => p !== option).join(", ")
      );
    } else {
      handleFieldChange(token.key, [...parts, option].join(", "));
    }
  };

  const handleRegenerateToken = async (token: DynamicTokenDTO) => {
    try {
      setRegeneratingKey(token.key);
      const res = await fetch("/api/generate-note/section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionId,
          templateId,
          ...(documentId ? { documentId } : {}),
          sectionKey: token.key,
          sectionLabel: token.title,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to regenerate token");
      }
      if (data.usageLogId) {
        onUsageLogged?.(String(data.usageLogId));
      }
      if (data.content !== undefined) {
        handleFieldChange(token.key, String(data.content));
        feedback.success(`Regenerated "${token.title}"`);
      }
    } catch (err: any) {
      feedback.error(err.message || "Error regenerating token");
    } finally {
      setRegeneratingKey(null);
    }
  };

  const renderTokenCard = (token: DynamicTokenDTO) => {
    const val = values[token.key] ?? "";
    const words = countWords(val);
    const overLimit = Boolean(token.wordLimit && words > token.wordLimit);
    const isAi = token.sourceType === "AI";
    const isLongField = !token.wordLimit || token.wordLimit > 15;

    return (
      <div
        key={token.key}
        className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                isAi ? "bg-indigo-100 text-indigo-700" : "bg-emerald-100 text-emerald-700"
              }`}
            >
              {isAi ? <FiCpu className="w-2.5 h-2.5" /> : <FiDatabase className="w-2.5 h-2.5" />}
              {isAi ? "AI" : "SYSTEM"}
            </span>
            <label className="text-xs font-bold text-slate-800 truncate">{token.title}</label>
            <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
              {`{{ ${token.key} }}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {token.wordLimit ? (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                  overLimit
                    ? "bg-red-100 text-red-700 font-bold"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {words} / {token.wordLimit} words
              </span>
            ) : (
              <span className="text-[10px] text-slate-400 font-mono">{words} words</span>
            )}

            {isAi && (
              <button
                type="button"
                disabled={regeneratingKey === token.key}
                onClick={() => handleRegenerateToken(token)}
                className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                title="Regenerate only this field with AI"
              >
                {regeneratingKey === token.key ? (
                  <Loader variant="inline" size="xs" label="Generating..." />
                ) : (
                  <>
                    <FiRefreshCw className="w-3 h-3" />
                    <span>AI Regen</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {token.description && (
          <p className="text-[11px] text-slate-500">{token.description}</p>
        )}

        {/* Pre-defined Options (click to toggle/apply) */}
        {token.options && token.options.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-semibold text-slate-400 inline-flex items-center gap-1">
              <FiTag className="w-2.5 h-2.5" /> Quick Options:
            </span>
            {token.options.map((opt) => {
              const isActive = val
                .split(",")
                .map((s) => s.trim())
                .includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleOptionClick(token, opt)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors ${
                    isActive
                      ? "border-violet-600 bg-violet-600 text-white"
                      : "border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        )}

        {isLongField ? (
          <textarea
            rows={token.wordLimit && token.wordLimit > 80 ? 4 : 2}
            value={val}
            onChange={(e) => handleFieldChange(token.key, e.target.value)}
            placeholder={token.fallback || `Enter ${token.title}...`}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        ) : (
          <input
            type="text"
            value={val}
            onChange={(e) => handleFieldChange(token.key, e.target.value)}
            placeholder={token.fallback || `Enter ${token.title}...`}
            className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* AI Generated Tokens */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800 flex items-center gap-1.5">
            <FiCpu className="w-3.5 h-3.5" />
            AI Clinical Tokens ({visibleAiTokens.length})
          </h3>
        </div>
        {visibleAiTokens.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-500">
            No AI tokens bound directly to this template canvas.
          </div>
        ) : (
          <div className="space-y-3">{visibleAiTokens.map(renderTokenCard)}</div>
        )}
      </div>

      {/* System / Admission Data Tokens (Patient demographics excluded from note editing) */}
      {visibleSystemTokens.length > 0 && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowSystemFields((p) => !p)}
            className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 hover:underline"
          >
            <FiDatabase className="w-3.5 h-3.5" />
            <span>
              System / Admission Tokens ({visibleSystemTokens.length}){" "}
              {showSystemFields ? "▾" : "▸"}
            </span>
          </button>

          {showSystemFields && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleSystemTokens.map(renderTokenCard)}
            </div>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={() => onPreview(values)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <FiEye className="w-4 h-4" />
          <span>Preview Live Document</span>
        </button>
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onSaveDraft(values)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <FiSave className="w-4 h-4" />
          <span>{isSaving ? "Saving Draft..." : "Save Note Draft"}</span>
        </button>
      </div>
    </div>
  );
}
