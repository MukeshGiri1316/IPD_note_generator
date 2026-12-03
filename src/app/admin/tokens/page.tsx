"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { DynamicTokenDTO } from "@/types/template-builder";
import {
  FiTag,
  FiPlus,
  FiSearch,
  FiEdit2,
  FiTrash2,
  FiCpu,
  FiDatabase,
  FiGlobe,
  FiFileText,
  FiX,
  FiCheck,
  FiAlertCircle,
  FiChevronLeft,
  FiChevronRight,
} from "react-icons/fi";

interface TemplateOption {
  id: string;
  name: string;
  category: string | null;
  status: string;
}

const CATEGORIES = [
  "Clinical",
  "Patient",
  "Admission",
  "Vitals",
  "Hospital",
  "Signatures",
  "Repeating Lists",
  "Custom",
];

function slugifyTitleToKey(title: string, category: string): string {
  const prefix = category.toLowerCase().replace(/[^a-z0-9]/g, "") || "custom";
  const body = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s_]/g, "")
    .replace(/\s+/g, "_");
  return body ? `${prefix}.${body}` : "";
}

export default function DynamicTokensPage() {
  const [tokens, setTokens] = useState<DynamicTokenDTO[]>([]);
  const [templates, setTemplates] = useState<TemplateOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Debounced Search
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "AI" | "SYSTEM">("ALL");
  const [scopeFilter, setScopeFilter] = useState<"all" | "global" | "template">("all");
  const [templateFilter, setTemplateFilter] = useState<string>("");

  // Pagination & Server Stats
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [stats, setStats] = useState({
    total: 0,
    aiCount: 0,
    systemCount: 0,
    templateScopedCount: 0,
  });

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingToken, setEditingToken] = useState<DynamicTokenDTO | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [category, setCategory] = useState("Clinical");
  const [sourceType, setSourceType] = useState<"AI" | "SYSTEM">("AI");
  const [dataType, setDataType] = useState<"text" | "number" | "date" | "choice" | "list">("text");
  const [wordLimit, setWordLimit] = useState<string>("50");
  const [options, setOptions] = useState<string[]>([]);
  const [optionInput, setOptionInput] = useState("");
  const [fallback, setFallback] = useState("");
  const [description, setDescription] = useState("");
  const [boundMode, setBoundMode] = useState<"global" | "template">("global");
  const [boundTemplateId, setBoundTemplateId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Debounce search input (350ms) so typing does not fire API calls on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Load templates list once for scope dropdowns
  useEffect(() => {
    fetch("/api/admin/templates")
      .then((res) => (res.ok ? res.json() : null))
      .then((tplData) => {
        if (tplData?.templates) {
          setTemplates(tplData.templates);
        }
      })
      .catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (sourceFilter !== "ALL") params.set("sourceType", sourceFilter);
      if (scopeFilter !== "all") params.set("scope", scopeFilter);
      if (templateFilter) params.set("templateId", templateFilter);

      const tokRes = await fetch(`/api/admin/tokens?${params.toString()}`);

      if (!tokRes.ok) {
        const err = await tokRes.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load dynamic tokens");
      }

      const tokData = await tokRes.json();
      setTokens(tokData.tokens || []);
      if (tokData.pagination) {
        setPagination(tokData.pagination);
      }
      if (tokData.stats) {
        setStats(tokData.stats);
      }
    } catch (err: any) {
      setError(err.message || "Error loading tokens");
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, sourceFilter, scopeFilter, templateFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreateModal = () => {
    setEditingToken(null);
    setTitle("");
    setKey("");
    setKeyTouched(false);
    setCategory("Clinical");
    setSourceType("AI");
    setDataType("text");
    setWordLimit("50");
    setOptions([]);
    setOptionInput("");
    setFallback("");
    setDescription("");
    setBoundMode("global");
    setBoundTemplateId(templates[0]?.id || "");
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (t: DynamicTokenDTO) => {
    setEditingToken(t);
    setTitle(t.title);
    setKey(t.key);
    setKeyTouched(true);
    setCategory(t.category || "Clinical");
    setSourceType(t.sourceType);
    setDataType((t.dataType as any) || "text");
    setWordLimit(t.wordLimit ? String(t.wordLimit) : "");
    setOptions(Array.isArray(t.options) ? t.options : []);
    setOptionInput("");
    setFallback(t.fallback || "");
    setDescription(t.description || "");
    setBoundMode(t.isGlobal ? "global" : "template");
    setBoundTemplateId(t.templateId || templates[0]?.id || "");
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleAddOption = () => {
    const raw = optionInput.trim();
    if (!raw) return;
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !options.includes(s));
    if (parts.length > 0) {
      setOptions((prev) => [...prev, ...parts]);
    }
    setOptionInput("");
  };

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !key.trim()) {
      setFormError("Token Title and Token Key are required.");
      return;
    }
    if (boundMode === "template" && !boundTemplateId) {
      setFormError("Please select which template this token should be bound with.");
      return;
    }

    try {
      setIsSaving(true);
      setFormError(null);

      const parsedLimit = wordLimit.trim() ? parseInt(wordLimit, 10) : null;
      const payload = {
        title: title.trim(),
        key: key.trim(),
        category,
        sourceType,
        dataType,
        wordLimit: parsedLimit && parsedLimit > 0 ? parsedLimit : null,
        options: options.length > 0 ? options : null,
        fallback: fallback.trim() || null,
        description: description.trim() || null,
        isGlobal: boundMode === "global",
        templateId: boundMode === "template" ? boundTemplateId : null,
      };

      const url = editingToken
        ? `/api/admin/tokens/${editingToken.id}`
        : "/api/admin/tokens";
      const method = editingToken ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save token");
      }

      setIsModalOpen(false);
      await fetchData();
    } catch (err: any) {
      setFormError(err.message || "Error saving token");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteToken = async (t: DynamicTokenDTO) => {
    const actionWord = t.isBuiltIn ? "deactivate" : "delete";
    if (!confirm(`Are you sure you want to ${actionWord} token "${t.title}" (${t.key})?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/tokens/${t.id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to remove token");
      }
      await fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const aiCount = stats.aiCount;
  const sysCount = stats.systemCount;
  const scopedCount = stats.templateScopedCount;
  const startItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto">
        {/* Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white mb-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30">
                <FiTag className="w-3.5 h-3.5" />
                Dynamic Token Registry
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Dynamic Tokens &amp; Clinical Data Fields
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Create AI-generated or System-filled tokens with word limits, choice options, and global or template-specific scope.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto">
            <Link
              href="/admin/prompts"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <FiCpu className="w-4 h-4 text-blue-400" />
              <span>Configure AI Prompts</span>
            </Link>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow hover:bg-blue-500 transition-colors"
            >
              <FiPlus className="w-4 h-4" />
              <span>Create Dynamic Token</span>
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
            <span className="text-xs font-medium text-slate-500">Matching Active Tokens</span>
            <p className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</p>
          </div>
          <div className="bg-white rounded-xl border border-indigo-200 p-4 shadow-2xs">
            <span className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              <FiCpu className="w-3.5 h-3.5" /> AI Generated Tokens
            </span>
            <p className="text-2xl font-bold text-indigo-700 mt-1">{aiCount}</p>
          </div>
          <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-2xs">
            <span className="text-xs font-medium text-emerald-600 flex items-center gap-1">
              <FiDatabase className="w-3.5 h-3.5" /> System Tokens
            </span>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{sysCount}</p>
          </div>
          <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-2xs">
            <span className="text-xs font-medium text-amber-700 flex items-center gap-1">
              <FiFileText className="w-3.5 h-3.5" /> Template-Specific
            </span>
            <p className="text-2xl font-bold text-amber-800 mt-1">{scopedCount}</p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6 shadow-2xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tokens by title, key (e.g. clinical.allergies), or category..."
              className="w-full pl-9 pr-16 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:border-blue-500 focus:outline-none"
            />
            {search.trim() !== debouncedSearch ? (
              <span className="absolute right-8 top-1/2 -translate-y-1/2 text-[10px] font-medium text-blue-600">
                Typing...
              </span>
            ) : null}
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                title="Clear search"
              >
                <FiX className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as any);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Types (AI + System)</option>
              <option value="AI">AI Generated Only</option>
              <option value="SYSTEM">System Generated Only</option>
            </select>

            <select
              value={scopeFilter}
              onChange={(e) => {
                setScopeFilter(e.target.value as any);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">All Scopes</option>
              <option value="global">Global Tokens</option>
              <option value="template">Template-Specific</option>
            </select>

            <select
              value={templateFilter}
              onChange={(e) => {
                setTemplateFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 max-w-[220px]"
            >
              <option value="">Filter by Template (All)</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex items-center gap-2">
            <FiAlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Tokens Grid / Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Loading dynamic token registry...
            </div>
          ) : tokens.length === 0 ? (
            <div className="p-12 text-center">
              <FiTag className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Matching Dynamic Tokens</h3>
              <p className="text-xs text-slate-500 mt-1">
                Try adjusting your search filter or create a new custom dynamic token.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Token Title &amp; Key</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Word Limit &amp; Options</th>
                    <th className="py-3 px-4">Bound With</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {tokens.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{t.title}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <code className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-blue-700">
                            {`{{ ${t.key} }}`}
                          </code>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">
                            {t.category} • {t.dataType}
                          </span>
                        </div>
                        {t.description && (
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                            {t.description}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {t.sourceType === "AI" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            <FiCpu className="w-3 h-3" />
                            <span>AI Generated</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <FiDatabase className="w-3 h-3" />
                            <span>System</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          {t.wordLimit ? (
                            <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                              Max {t.wordLimit} words
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">No word limit</span>
                          )}
                          {t.options && t.options.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1 max-w-xs">
                              {t.options.map((opt) => (
                                <span
                                  key={opt}
                                  className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-800"
                                >
                                  {opt}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {t.isGlobal ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                            <FiGlobe className="w-3 h-3" />
                            <span>Global (All Templates)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[11px] font-semibold text-purple-700">
                            <FiFileText className="w-3 h-3" />
                            <span>{t.template?.name || "Specific Template"}</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEditModal(t)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            title="Edit Token"
                          >
                            <FiEdit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteToken(t)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                            title={t.isBuiltIn ? "Deactivate Built-in Token" : "Delete Token"}
                          >
                            <FiTrash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination Footer */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/70 text-xs">
                <div className="flex items-center gap-3 text-slate-600">
                  <span>
                    Showing <strong className="text-slate-900">{startItem}</strong>–
                    <strong className="text-slate-900">{endItem}</strong> of{" "}
                    <strong className="text-slate-900">{pagination.total}</strong> tokens
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500">Per page:</span>
                    <select
                      value={limit}
                      onChange={(e) => {
                        setLimit(parseInt(e.target.value, 10) || 15);
                        setPage(1);
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                    >
                      {[10, 15, 25, 50].map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <FiChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                    .filter(
                      (pNum) =>
                        pNum === 1 ||
                        pNum === pagination.totalPages ||
                        Math.abs(pNum - pagination.page) <= 1
                    )
                    .reduce<(number | "ellipsis")[]>((acc, pNum, idx, arr) => {
                      if (idx > 0 && pNum - arr[idx - 1] > 1) {
                        acc.push("ellipsis");
                      }
                      acc.push(pNum);
                      return acc;
                    }, [])
                    .map((item, idx) =>
                      item === "ellipsis" ? (
                        <span key={`e-${idx}`} className="px-1.5 text-slate-400">
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setPage(item)}
                          className={`min-w-[30px] rounded-lg px-2.5 py-1.5 font-semibold transition-colors ${
                            item === pagination.page
                              ? "bg-blue-600 text-white shadow-2xs"
                              : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {item}
                        </button>
                      )
                    )}

                  <button
                    type="button"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Next</span>
                    <FiChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Create / Edit Dynamic Token Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-700/30 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
                  <FiTag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold">
                    {editingToken ? "Edit Dynamic Token" : "Create New Dynamic Token"}
                  </h2>
                  <p className="text-xs text-slate-300">
                    Define metadata, AI/System source type, word budget, choice options, and template scope.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveToken} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {formError && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-red-700 font-medium">
                  {formError}
                </div>
              )}

              {/* Token Source Type Selector */}
              <div>
                <label className="block font-bold text-slate-700 mb-2">
                  Token Source Type *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSourceType("AI")}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      sourceType === "AI"
                        ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-indigo-900">
                      <FiCpu className="w-4 h-4 text-indigo-600" />
                      <span>AI Generated Token</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      Synthesized by the AI agent from clinical context respecting word limit &amp; options.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSourceType("SYSTEM")}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      sourceType === "SYSTEM"
                        ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-emerald-900">
                      <FiDatabase className="w-4 h-4 text-emerald-600" />
                      <span>System Generated Token</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">
                      Filled deterministically from patient/admission records or admin-defined defaults.
                    </p>
                  </button>
                </div>
              </div>

              {/* Title & Key */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Token Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTitle(val);
                      if (!keyTouched && !editingToken) {
                        setKey(slugifyTitleToKey(val, category));
                      }
                    }}
                    placeholder="e.g. Patient Known Allergies"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Token Key *
                  </label>
                  <input
                    type="text"
                    value={key}
                    onChange={(e) => {
                      setKeyTouched(true);
                      setKey(e.target.value);
                    }}
                    disabled={Boolean(editingToken?.isBuiltIn)}
                    placeholder="e.g. clinical.allergies"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono focus:border-blue-500 focus:outline-none disabled:bg-slate-100"
                    required
                  />
                </div>
              </div>

              {/* Category, DataType, Word Limit */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      if (!keyTouched && !editingToken && title) {
                        setKey(slugifyTitleToKey(title, e.target.value));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Data Format</label>
                  <select
                    value={dataType}
                    onChange={(e) => setDataType(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="text">Text / Narrative</option>
                    <option value="choice">Choice / Options</option>
                    <option value="number">Number / Numeric</option>
                    <option value="date">Date</option>
                    <option value="list">List / Table Rows</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Word Limit (Max Words)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={wordLimit}
                    onChange={(e) => setWordLimit(e.target.value)}
                    placeholder="e.g. 50"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              {/* Options Tag Builder */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <label className="block font-semibold text-slate-700">
                  Predefined Options / Choices (Optional)
                </label>
                <p className="text-[11px] text-slate-500">
                  Useful for checkboxes or constrained fields like Allergies (e.g., Drug Allergy, Food Allergy, None).
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={optionInput}
                    onChange={(e) => setOptionInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddOption();
                      }
                    }}
                    placeholder="Type option (or comma-separated) and press Add"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={handleAddOption}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-white font-semibold hover:bg-slate-700"
                  >
                    Add
                  </button>
                </div>

                {options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {options.map((opt) => (
                      <span
                        key={opt}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900"
                      >
                        <span>{opt}</span>
                        <button
                          type="button"
                          onClick={() => setOptions((prev) => prev.filter((o) => o !== opt))}
                          className="text-amber-700 hover:text-red-700"
                        >
                          <FiX className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Bound With (Global vs Specific Template) */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-2.5">
                <label className="block font-bold text-blue-950">
                  Bound With (Scope) *
                </label>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                    <input
                      type="radio"
                      name="boundMode"
                      checked={boundMode === "global"}
                      onChange={() => setBoundMode("global")}
                      className="text-blue-600"
                    />
                    <FiGlobe className="w-4 h-4 text-blue-600" />
                    <span>Global (Available in ALL Templates)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                    <input
                      type="radio"
                      name="boundMode"
                      checked={boundMode === "template"}
                      onChange={() => setBoundMode("template")}
                      className="text-purple-600"
                    />
                    <FiFileText className="w-4 h-4 text-purple-600" />
                    <span>Specific Template Only</span>
                  </label>
                </div>

                {boundMode === "template" && (
                  <select
                    value={boundTemplateId}
                    onChange={(e) => setBoundTemplateId(e.target.value)}
                    className="w-full rounded-lg border border-purple-300 bg-white px-3 py-2 text-xs font-medium"
                    required
                  >
                    <option value="">-- Select Target Template --</option>
                    {templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.status})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Fallback & Guidance */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Default / Fallback Value
                  </label>
                  <input
                    type="text"
                    value={fallback}
                    onChange={(e) => setFallback(e.target.value)}
                    placeholder="e.g. None Known or N/A"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Clinical Guidance / AI Prompt Note
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Instruction shown to AI and staff..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <FiCheck className="w-4 h-4" />
                  <span>{isSaving ? "Saving..." : editingToken ? "Save Changes" : "Create Token"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
