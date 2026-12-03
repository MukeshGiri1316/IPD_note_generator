"use client";

import React, { useMemo, useState } from "react";
import {
  FiX,
  FiPlus,
  FiTrash2,
  FiSearch,
  FiCpu,
  FiDatabase,
  FiGlobe,
  FiLayers,
  FiCheck,
  FiTag,
} from "react-icons/fi";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";

export default function PlaceholdersModal() {
  const {
    isPlaceholderModalOpen,
    setIsPlaceholderModalOpen,
    templateId,
    name: templateName,
    availableTokens,
    fetchAvailableTokens,
    addPlaceholder,
    deletePlaceholder,
  } = useTemplateBuilderStore();

  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [sourceType, setSourceType] = useState<"AI" | "SYSTEM">("AI");
  const [scope, setScope] = useState<"TEMPLATE" | "GLOBAL">("TEMPLATE");
  const [category, setCategory] = useState("Clinical");
  const [wordLimit, setWordLimit] = useState<string>("60");
  const [optionsInput, setOptionsInput] = useState("");
  const [optionsList, setOptionsList] = useState<string[]>([]);
  const [fallback, setFallback] = useState("");
  const [description, setDescription] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | "TEMPLATE" | "GLOBAL">("ALL");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleLabelChange = (val: string) => {
    setLabel(val);
    if (!key || key === slugifyKey(label)) {
      setKey(slugifyKey(val));
    }
  };

  function slugifyKey(input: string): string {
    const cleaned = input
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._\s]/g, "")
      .replace(/\s+/g, "_");
    return cleaned ? `custom.${cleaned}` : "";
  }

  const handleAddOptionTag = () => {
    const trimmed = optionsInput.trim();
    if (!trimmed) return;
    if (!optionsList.includes(trimmed)) {
      setOptionsList((prev) => [...prev, trimmed]);
    }
    setOptionsInput("");
  };

  const handleRemoveOptionTag = (opt: string) => {
    setOptionsList((prev) => prev.filter((o) => o !== opt));
  };

  const filteredTokens = useMemo(() => {
    return (availableTokens || []).filter((t) => {
      if (scopeFilter === "TEMPLATE" && t.templateId !== templateId) return false;
      if (scopeFilter === "GLOBAL" && Boolean(t.templateId)) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.key.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.sourceType.toLowerCase().includes(q)
      );
    });
  }, [availableTokens, scopeFilter, templateId, searchQuery]);

  if (!isPlaceholderModalOpen) return null;

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const finalKey = (key || slugifyKey(label)).trim();
    if (!label.trim() || !finalKey) {
      setErrorMsg("Please enter a token title and valid key.");
      return;
    }

    setSubmitting(true);
    try {
      const parsedLimit = wordLimit.trim() ? parseInt(wordLimit.trim(), 10) : null;
      const res = await fetch("/api/admin/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: finalKey,
          title: label.trim(),
          category: category || "Custom",
          sourceType,
          dataType: optionsList.length > 0 ? "choice" : "text",
          wordLimit: parsedLimit && !isNaN(parsedLimit) ? parsedLimit : null,
          options: optionsList,
          fallback: fallback.trim() || undefined,
          description: description.trim() || undefined,
          isGlobal: scope === "GLOBAL",
          templateId: scope === "TEMPLATE" ? templateId : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create token");
      }

      // Sync to local store immediately
      addPlaceholder({
        key: data.token.key,
        label: data.token.title,
        category: data.token.category,
        type: optionsList.length > 0 ? "choice" : "text",
        sourceType: data.token.sourceType,
        wordLimit: data.token.wordLimit ?? undefined,
        options: data.token.options || [],
        fallback: data.token.fallback || undefined,
      });

      await fetchAvailableTokens(templateId);

      setLabel("");
      setKey("");
      setOptionsList([]);
      setOptionsInput("");
      setFallback("");
      setDescription("");
      setSuccessMsg(`Token "{{ ${data.token.key} }}" created & ready to bind!`);
    } catch (err: any) {
      setErrorMsg(err.message || "Error creating token");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteToken = async (tokenId: string, tokenKey: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/admin/tokens/${tokenId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to delete token");
      }
      deletePlaceholder(tokenKey);
      await fetchAvailableTokens(templateId);
    } catch (err: any) {
      setErrorMsg(err.message || "Delete failed");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Dynamic Tokens for &ldquo;{templateName || "Template"}&rdquo;
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Create AI-generated or System-populated tokens with word limits &amp; selectable options, scoped globally or to this template.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsPlaceholderModalOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {/* Left: Create Token Form */}
          <form onSubmit={handleCreateToken} className="md:col-span-5 p-5 overflow-y-auto space-y-3.5 bg-white">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Create New Dynamic Token
            </h3>

            {errorMsg && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center gap-1.5">
                <FiCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Token Title *
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="e.g. Known Allergies, Operative Findings"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Token Key *
              </label>
              <input
                type="text"
                required
                value={key}
                onChange={(e) => setKey(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ""))}
                placeholder="e.g. clinical.allergies"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Source Type: AI vs SYSTEM */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSourceType("AI")}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition-all ${
                  sourceType === "AI"
                    ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <FiCpu className="w-3.5 h-3.5" />
                <span>AI Generated</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceType("SYSTEM")}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition-all ${
                  sourceType === "SYSTEM"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <FiDatabase className="w-3.5 h-3.5" />
                <span>System Data</span>
              </button>
            </div>

            {/* Scope: This Template vs Global */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bound With
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope("TEMPLATE")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-semibold transition-all ${
                    scope === "TEMPLATE"
                      ? "border-purple-600 bg-purple-50 text-purple-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <FiLayers className="w-3.5 h-3.5" />
                  <span>This Template</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScope("GLOBAL")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-semibold transition-all ${
                    scope === "GLOBAL"
                      ? "border-teal-600 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <FiGlobe className="w-3.5 h-3.5" />
                  <span>Global (All)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Clinical"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Word Limit
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={wordLimit}
                  onChange={(e) => setWordLimit(e.target.value)}
                  placeholder="e.g. 60"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Selectable Options (e.g. Drug Allergy, Food Allergy) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Options / Allowed Choices (Optional)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={optionsInput}
                  onChange={(e) => setOptionsInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddOptionTag();
                    }
                  }}
                  placeholder="e.g. Drug Allergy"
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddOptionTag}
                  className="rounded-lg bg-slate-100 border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Add
                </button>
              </div>
              {optionsList.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {optionsList.map((opt) => (
                    <span
                      key={opt}
                      className="inline-flex items-center gap-1 rounded-full bg-violet-100 text-violet-800 px-2 py-0.5 text-[11px] font-medium"
                    >
                      <FiTag className="w-2.5 h-2.5" />
                      {opt}
                      <button
                        type="button"
                        onClick={() => handleRemoveOptionTag(opt)}
                        className="hover:text-red-600"
                      >
                        <FiX className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <input
                type="text"
                value={fallback}
                onChange={(e) => setFallback(e.target.value)}
                placeholder="Fallback if blank (e.g. N/A or None reported)"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="AI instruction hint (optional)"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <FiPlus className="w-4 h-4" />
              <span>{submitting ? "Saving Token..." : "Save Dynamic Token"}</span>
            </button>
          </form>

          {/* Right: Searchable Registry for this Template */}
          <div className="md:col-span-7 p-5 flex flex-col overflow-hidden bg-slate-50/60">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Available Tokens ({filteredTokens.length})
              </h3>
              <div className="flex items-center gap-1 bg-white rounded-lg border border-slate-200 p-0.5 text-[11px]">
                {(["ALL", "TEMPLATE", "GLOBAL"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setScopeFilter(tab)}
                    className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                      scopeFilter === tab
                        ? "bg-blue-600 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {tab === "ALL" ? "All" : tab === "TEMPLATE" ? "This Template" : "Global"}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Input */}
            <div className="relative mb-3">
              <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, key, category, or AI/SYS..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredTokens.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-400">
                  No tokens found matching your filter.
                </div>
              ) : (
                filteredTokens.map((token) => (
                  <div
                    key={token.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-800">{token.title}</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            token.sourceType === "AI"
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {token.sourceType === "AI" ? "AI" : "SYSTEM"}
                        </span>
                        {token.templateId === templateId ? (
                          <span className="rounded bg-purple-100 text-purple-700 px-1.5 py-0.5 text-[10px] font-semibold">
                            Template Only
                          </span>
                        ) : !token.isBuiltIn ? (
                          <span className="rounded bg-teal-100 text-teal-700 px-1.5 py-0.5 text-[10px] font-semibold">
                            Global
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 text-slate-600 px-1.5 py-0.5 text-[10px] font-medium">
                            Built-in
                          </span>
                        )}
                        {token.wordLimit && (
                          <span className="rounded bg-amber-50 border border-amber-200 text-amber-800 px-1.5 py-0.5 text-[10px] font-medium">
                            Max {token.wordLimit} words
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {`{{ ${token.key} }}`} · {token.category}
                      </div>
                      {token.options && token.options.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {token.options.map((opt) => (
                            <span
                              key={opt}
                              className="rounded bg-violet-50 border border-violet-200 px-1.5 py-0.5 text-[10px] text-violet-700"
                            >
                              {opt}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {!token.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => handleDeleteToken(token.id, token.key)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors shrink-0"
                        title="Delete custom token"
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
