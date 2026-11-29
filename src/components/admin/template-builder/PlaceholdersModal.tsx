"use client";

import React, { useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { TemplatePlaceholder } from "@/types/template-builder";

const SUGGESTED_PLACEHOLDERS: TemplatePlaceholder[] = [
  {
    key: "patient.allergies",
    label: "Patient Allergies & Sensitivities",
    category: "patient",
    fallback: "None Known",
    type: "list",
  },
  {
    key: "clinical.chiefComplaints",
    label: "Chief Complaints & Duration",
    category: "clinical",
    fallback: "No complaints specified",
    type: "text",
  },
  {
    key: "clinical.hopi",
    label: "History of Present Illness (HOPI)",
    category: "clinical",
    fallback: "Patient presented with acute symptoms",
    type: "text",
  },
  {
    key: "clinical.pastMedicalHistory",
    label: "Past Medical / Surgical History",
    category: "clinical",
    fallback: "No significant history",
    type: "text",
  },
  {
    key: "vitals.bodyHabitus",
    label: "Body Habitus (Built)",
    category: "vitals",
    fallback: "Average Built",
    type: "text",
  },
  {
    key: "vitals.painScore",
    label: "Pain Score & Location",
    category: "vitals",
    fallback: "0 / 10 - No pain",
    type: "text",
  },
  {
    key: "clinical.generalExamMatrix",
    label: "General Exam (Pallor, Icterus, Edema)",
    category: "clinical",
    fallback: "Pallor: No, Icterus: No, Edema: No",
    type: "text",
  },
  {
    key: "clinical.treatmentGiven",
    label: "Treatment Given & Operations",
    category: "clinical",
    fallback: "Conservative management under supervision",
    type: "text",
  },
  {
    key: "clinical.dischargeAdvice",
    label: "Discharge Advice & Follow-up Instructions",
    category: "clinical",
    fallback: "Follow up after 7 days in OPD",
    type: "text",
  },
];

export default function PlaceholdersModal() {
  const {
    isPlaceholderModalOpen,
    setIsPlaceholderModalOpen,
    placeholders,
    addPlaceholder,
    deletePlaceholder,
  } = useTemplateBuilderStore();

  const [key, setKey] = useState("");
  const [label, setLabel] = useState("");
  const [fallback, setFallback] = useState("");
  const [category, setCategory] = useState<TemplatePlaceholder["category"]>("clinical");
  const [type, setType] = useState<TemplatePlaceholder["type"]>("text");
  const [error, setError] = useState<string | null>(null);

  if (!isPlaceholderModalOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = key.trim().toLowerCase().replace(/[^a-z0-9_.]/g, "");
    if (!cleanKey) {
      setError("Please provide a valid placeholder token key (e.g. clinical.diagnosis).");
      return;
    }

    if (placeholders.some((p) => p.key === cleanKey)) {
      setError(`Placeholder "${cleanKey}" already exists.`);
      return;
    }

    addPlaceholder({
      key: cleanKey,
      label: label.trim() || cleanKey,
      fallback: fallback.trim(),
      category,
      type,
    });

    setKey("");
    setLabel("");
    setFallback("");
    setError(null);
  };

  const handleQuickAdd = (suggested: TemplatePlaceholder) => {
    if (!placeholders.some((p) => p.key === suggested.key)) {
      addPlaceholder(suggested);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-in fade-in zoom-in duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
          <div className="flex items-center gap-2">
            <span className="text-xl">🏷️</span>
            <div>
              <h2 className="text-sm font-bold text-slate-800">Dynamic Fields & Placeholders</h2>
              <p className="text-[11px] text-slate-500">
                Define dynamic data tokens to bind components or embed inline like{" "}
                <code className="bg-slate-200 px-1 py-0.5 rounded text-blue-700 font-mono">
                  {"{{ patient.name }}"}
                </code>
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsPlaceholderModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 text-lg leading-none"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Add New Placeholder Form */}
          <form
            onSubmit={handleAdd}
            className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 space-y-3"
          >
            <h3 className="text-xs font-bold text-blue-900 uppercase tracking-wider">
              + Define New Dynamic Field
            </h3>

            {error && (
              <div className="rounded bg-red-100 p-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Field Token Key *
                </label>
                <input
                  type="text"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="e.g. clinical.allergies"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono bg-white focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Human-Readable Label
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Known Allergies List"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs bg-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="patient">Patient Demographics</option>
                  <option value="admission">Admission Details</option>
                  <option value="clinical">Clinical Notes</option>
                  <option value="vitals">Vitals & Exam</option>
                  <option value="consultant">Consultant</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Data Type
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as any)}
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs bg-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="text">Text / String</option>
                  <option value="number">Numeric</option>
                  <option value="date">Date & Time</option>
                  <option value="list">Bullet List / Array</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Fallback Value
                </label>
                <input
                  type="text"
                  value={fallback}
                  onChange={(e) => setFallback(e.target.value)}
                  placeholder="e.g. N/A or None"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="rounded bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                Add Field
              </button>
            </div>
          </form>

          {/* Quick Suggestions */}
          <div>
            <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
              Common Hospital Form Placeholders
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PLACEHOLDERS.map((sug) => {
                const isAdded = placeholders.some((p) => p.key === sug.key);
                return (
                  <button
                    key={sug.key}
                    type="button"
                    disabled={isAdded}
                    onClick={() => handleQuickAdd(sug)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      isAdded
                        ? "border-slate-200 bg-slate-100 text-slate-400 cursor-default"
                        : "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                    }`}
                  >
                    {isAdded ? "✓ " : "+ "}
                    {sug.label} ({sug.key})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Current Placeholders List */}
          <div>
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Template Placeholders ({placeholders.length})</span>
              <span className="text-[11px] font-normal text-slate-400">
                Automatically saved with this template
              </span>
            </h3>

            {placeholders.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                No custom placeholders defined yet. Click suggestions above or define a new field.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 overflow-hidden">
                {placeholders.map((p) => (
                  <div
                    key={p.key}
                    className="flex items-center justify-between bg-white px-3.5 py-2.5 text-xs hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">{p.label}</span>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-blue-600">
                          {`{{ ${p.key} }}`}
                        </code>
                        <span className="rounded bg-slate-200 px-1 py-0.2 text-[9px] font-medium uppercase text-slate-600">
                          {p.category}
                        </span>
                      </div>
                      {p.fallback && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Fallback: &quot;{p.fallback}&quot;
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => deletePlaceholder(p.key)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 text-xs"
                      title="Remove placeholder"
                    >
                      🗑️
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 flex items-center justify-between">
          <div className="text-[11px] text-slate-500">
            Defined fields can be bound directly in the Properties Panel or written as <code>{`{{ token }}`}</code>.
          </div>
          <button
            type="button"
            onClick={() => setIsPlaceholderModalOpen(false)}
            className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
