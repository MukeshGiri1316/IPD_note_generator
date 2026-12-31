"use client";

import React, { useState, useEffect, useRef } from "react";
import SectionEditor from "./SectionEditor";
import { SECTION_LABELS, TEMPLATE_SECTIONS } from "@/templates/registry";
import { FiEye, FiSave } from "react-icons/fi";

interface NoteEditorFormProps {
  admissionId: string;
  documentId?: string;
  templateSlug?: string;
  initialContent: Record<string, string>;
  onSaveDraft: (content: Record<string, string>) => Promise<void>;
  onPreview: (content: Record<string, string>) => void;
  isSaving: boolean;
  onChangeContent?: (content: Record<string, string>) => void;
  onUsageLogged?: (usageLogId: string) => void;
}

export default function NoteEditorForm({
  admissionId,
  documentId,
  templateSlug = "discharge-summary",
  initialContent,
  onSaveDraft,
  onPreview,
  isSaving,
  onChangeContent,
  onUsageLogged,
}: NoteEditorFormProps) {
  const [content, setContent] = useState<Record<string, string>>(initialContent || {});
  const contentRef = useRef<Record<string, string>>(initialContent || {});
  const [regeneratingKey, setRegeneratingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Sync state whenever initialContent changes from outside (e.g., initial full AI generation)
  useEffect(() => {
    if (initialContent && initialContent !== contentRef.current) {
      contentRef.current = initialContent;
      setContent(initialContent);
    }
  }, [initialContent]);

  const handleFieldChange = (key: string, value: string) => {
    const next = {
      ...contentRef.current,
      [key]: value,
    };
    contentRef.current = next;
    setContent(next);
    onChangeContent?.(next);
  };

  const handleRegenerateSection = async (sectionKey: string, label: string) => {
    try {
      setError(null);
      setRegeneratingKey(sectionKey);
      const res = await fetch("/api/generate-note/section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admissionId,
          ...(documentId ? { documentId } : {}),
          templateSlug,
          sectionKey,
          sectionLabel: label,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to regenerate section");
      }
      if (data.usageLogId) {
        onUsageLogged?.(String(data.usageLogId));
      }

      const next = {
        ...contentRef.current,
        [sectionKey]: data.content,
      };
      contentRef.current = next;
      setContent(next);
      onChangeContent?.(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error regenerating section");
    } finally {
      setRegeneratingKey(null);
    }
  };

  const handleSave = async () => {
    try {
      setError(null);
      await onSaveDraft(contentRef.current);
      setSuccessMessage("Draft saved successfully!");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save draft");
    }
  };

  const sectionKeys =
    TEMPLATE_SECTIONS[templateSlug] || TEMPLATE_SECTIONS["discharge-summary"];

  const shortFields = new Set([
    "temp",
    "pulse",
    "bp",
    "rr",
    "wt",
    "height",
    "painScore",
    "painLocation",
    "pallor",
    "clubbing",
    "icterus",
    "edema",
    "emaciated",
    "bodyHabitus",
    "allergies",
  ]);

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="p-3 bg-green-50 border border-green-200 text-green-700 text-sm rounded">
          {successMessage}
        </div>
      )}

      <div className="space-y-4">
        {sectionKeys.map((key) => {
          const isShort = shortFields.has(key);
          return (
            <SectionEditor
              key={key}
              sectionKey={key}
              label={SECTION_LABELS[key] || key}
              value={content[key] || ""}
              rows={isShort ? 1 : 4}
              onChange={(val) => handleFieldChange(key, val)}
              onRegenerate={() =>
                handleRegenerateSection(key, SECTION_LABELS[key] || key)
              }
              isRegenerating={regeneratingKey === key}
            />
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <button
          type="button"
          onClick={() => onPreview(contentRef.current)}
          className="inline-flex items-center gap-1.5 px-4 py-2 border border-gray-300 text-gray-700 hover:bg-gray-50 rounded text-sm font-medium transition-colors"
        >
          <FiEye className="w-4 h-4" />
          <span>Live Preview</span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-medium transition-colors disabled:opacity-50"
        >
          <FiSave className="w-4 h-4" />
          <span>{isSaving ? "Saving..." : "Save Changes"}</span>
        </button>
      </div>
    </div>
  );
}
