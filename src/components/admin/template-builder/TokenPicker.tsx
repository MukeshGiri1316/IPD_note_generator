"use client";

import React, { useMemo, useState, useRef, useEffect } from "react";
import { FiSearch, FiPlus, FiX, FiCpu, FiDatabase, FiGlobe, FiLayers, FiChevronDown } from "react-icons/fi";
import { SUPPORTED_DATA_FIELDS } from "@/types/template-builder";
import { DynamicTokenDTO } from "@/types/template-builder";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";

export interface TokenPickerOption {
  id?: string;
  key: string;
  label: string;
  category: string;
  sourceType: "SYSTEM" | "AI";
  wordLimit?: number | null;
  options?: string[];
  templateId?: string | null;
  isBuiltIn?: boolean;
}

interface TokenPickerProps {
  mode: "bind" | "insert";
  value?: string;
  placeholder?: string;
  buttonLabel?: string;
  compact?: boolean;
  onSelect: (tokenKey: string, token?: TokenPickerOption) => void;
  onBeforeOpen?: () => void;
  showManageButton?: boolean;
}

export default function TokenPicker({
  mode,
  value,
  placeholder = "Search dynamic tokens...",
  buttonLabel = "+ Insert Dynamic Token",
  compact = false,
  onSelect,
  onBeforeOpen,
  showManageButton = false,
}: TokenPickerProps) {
  const { availableTokens, placeholders, templateId, setIsPlaceholderModalOpen } =
    useTemplateBuilderStore();

  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Merge DB availableTokens with local placeholders & fallback SUPPORTED_DATA_FIELDS
  const allTokens: TokenPickerOption[] = useMemo(() => {
    const map = new Map<string, TokenPickerOption>();

    if (availableTokens && availableTokens.length > 0) {
      availableTokens.forEach((t: DynamicTokenDTO) => {
        map.set(t.key, {
          id: t.id,
          key: t.key,
          label: t.title,
          category: t.category || "Custom",
          sourceType: t.sourceType === "SYSTEM" ? "SYSTEM" : "AI",
          wordLimit: t.wordLimit ?? null,
          options: Array.isArray(t.options) ? t.options : [],
          templateId: t.templateId ?? null,
          isBuiltIn: t.isBuiltIn,
        });
      });
    } else {
      SUPPORTED_DATA_FIELDS.forEach((f) => {
        map.set(f.key, {
          key: f.key,
          label: f.label,
          category: f.category,
          sourceType:
            f.key.startsWith("patient.") ||
            f.key.startsWith("admission.") ||
            f.key.startsWith("consultant.") ||
            f.key.startsWith("vitals.")
              ? "SYSTEM"
              : "AI",
          templateId: null,
          isBuiltIn: true,
        });
      });
    }

    if (placeholders && placeholders.length > 0) {
      placeholders.forEach((p) => {
        if (!map.has(p.key)) {
          map.set(p.key, {
            key: p.key,
            label: p.label || p.key,
            category: p.category || "Custom Dynamic",
            sourceType: p.sourceType || "AI",
            wordLimit: p.wordLimit ?? null,
            options: Array.isArray(p.options) ? p.options : [],
            templateId: templateId || null,
          });
        }
      });
    }

    return Array.from(map.values());
  }, [availableTokens, placeholders, templateId]);

  const selectedToken = useMemo(
    () => allTokens.find((t) => t.key === value),
    [allTokens, value]
  );

  const filteredTokens = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allTokens;
    return allTokens.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.key.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.sourceType.toLowerCase().includes(q) ||
        (t.options || []).some((opt) => opt.toLowerCase().includes(q))
    );
  }, [allTokens, search]);

  // Group: Template-Specific first, then AI, then System/Built-in
  const groupedTokens = useMemo(() => {
    const groups: Record<string, TokenPickerOption[]> = {};
    filteredTokens.forEach((t) => {
      let groupLabel = t.category || "General";
      if (t.templateId && t.templateId === templateId) {
        groupLabel = "This Template Only";
      } else if (!t.isBuiltIn && !t.templateId) {
        groupLabel = "Global Custom Tokens";
      }
      if (!groups[groupLabel]) groups[groupLabel] = [];
      groups[groupLabel].push(t);
    });
    return groups;
  }, [filteredTokens, templateId]);

  const handleToggle = () => {
    if (!isOpen && onBeforeOpen) {
      onBeforeOpen();
    }
    setIsOpen((prev) => !prev);
  };

  const handlePick = (token: TokenPickerOption) => {
    onSelect(token.key, token);
    setIsOpen(false);
    setSearch("");
  };

  return (
    <div ref={containerRef} className="relative">
      {mode === "bind" ? (
        <button
          type="button"
          onMouseDown={() => onBeforeOpen?.()}
          onClick={handleToggle}
          className="w-full flex items-center justify-between gap-2 rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-left text-xs text-slate-800 hover:border-blue-500 transition-colors"
        >
          <div className="min-w-0 flex-1">
            {selectedToken ? (
              <div className="flex items-center gap-1.5 truncate">
                <span
                  className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                    selectedToken.sourceType === "AI"
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {selectedToken.sourceType === "AI" ? "AI" : "SYS"}
                </span>
                <span className="font-semibold text-slate-800 truncate">{selectedToken.label}</span>
                <span className="text-[10px] font-mono text-slate-400 truncate">
                  ({selectedToken.key})
                </span>
              </div>
            ) : value ? (
              <span className="font-mono text-slate-700 truncate block">{value}</span>
            ) : (
              <span className="text-slate-400">-- Search &amp; Select Dynamic Token --</span>
            )}
          </div>
          <FiChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onMouseDown={() => onBeforeOpen?.()}
          onClick={handleToggle}
          className={`w-full flex items-center justify-between gap-1.5 rounded-lg border border-blue-300 bg-blue-50/70 hover:bg-blue-100/70 text-blue-800 font-semibold transition-colors ${
            compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1.5 text-xs"
          }`}
        >
          <span className="truncate">{buttonLabel}</span>
          <FiSearch className="w-3 h-3 shrink-0 text-blue-600" />
        </button>
      )}

      {isOpen && (
        <div
          className="absolute left-0 right-0 z-50 mt-1 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden min-w-[260px]"
          style={{ maxHeight: "320px" }}
        >
          {/* Search Bar */}
          <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center gap-1.5">
            <FiSearch className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={placeholder}
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-slate-400 hover:text-slate-700"
              >
                <FiX className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Token List */}
          <div className="max-h-[220px] overflow-y-auto divide-y divide-slate-100">
            {Object.keys(groupedTokens).length === 0 ? (
              <div className="p-4 text-center text-[11px] text-slate-400">
                No tokens match &ldquo;{search}&rdquo;
              </div>
            ) : (
              Object.entries(groupedTokens).map(([groupName, tokens]) => (
                <div key={groupName} className="py-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                    {groupName} ({tokens.length})
                  </div>
                  {tokens.map((t) => {
                    const isSelected = value === t.key;
                    const isTemplateBound = Boolean(t.templateId && t.templateId === templateId);
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handlePick(t)}
                        className={`w-full px-2.5 py-1.5 text-left hover:bg-blue-50 transition-colors flex flex-col gap-0.5 ${
                          isSelected ? "bg-blue-50/90" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-800 truncate">
                            {t.label}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-bold ${
                                t.sourceType === "AI"
                                  ? "bg-indigo-100 text-indigo-700"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {t.sourceType === "AI" ? (
                                <FiCpu className="w-2.5 h-2.5" />
                              ) : (
                                <FiDatabase className="w-2.5 h-2.5" />
                              )}
                              {t.sourceType === "AI" ? "AI" : "SYS"}
                            </span>
                            {isTemplateBound ? (
                              <span
                                className="inline-flex items-center gap-0.5 rounded bg-purple-100 text-purple-700 px-1 py-0.5 text-[9px] font-semibold"
                                title="Created specifically for this template"
                              >
                                <FiLayers className="w-2.5 h-2.5" />
                                Template
                              </span>
                            ) : !t.isBuiltIn ? (
                              <span
                                className="inline-flex items-center gap-0.5 rounded bg-teal-100 text-teal-700 px-1 py-0.5 text-[9px] font-semibold"
                                title="Global token reusable across templates"
                              >
                                <FiGlobe className="w-2.5 h-2.5" />
                                Global
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                          <span className="font-mono truncate">{t.key}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {t.wordLimit ? (
                              <span className="text-amber-700 font-medium">{t.wordLimit}w</span>
                            ) : null}
                            {t.options && t.options.length > 0 ? (
                              <span className="text-violet-700 font-medium">
                                {t.options.length} opts
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          {showManageButton && (
            <div className="p-1.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setIsPlaceholderModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-white border border-slate-200 px-2 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
              >
                <FiPlus className="w-3 h-3" />
                <span>Create / Manage Dynamic Tokens</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
