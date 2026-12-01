"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import {
  FiRotateCcw,
  FiRotateCw,
  FiCheck,
  FiAlertTriangle,
  FiTag,
  FiEye,
  FiSave,
  FiUploadCloud,
  FiArrowLeft,
  FiGrid,
  FiType,
  FiLayers,
} from "react-icons/fi";

export default function EditorHeader() {
  const router = useRouter();
  const {
    templateId,
    name,
    status,
    currentVersion,
    setTemplateMeta,
    saveStatus,
    setSaveStatus,
    lastSavedAt,
    undo,
    redo,
    history,
    future,
    zoom,
    setZoom,
    gridSnap,
    setGridSnap,
    pages,
    currentPageIndex,
    selectedComponentId,
    selectedComponentIds,
    editingGroupChildId,
    placeholders,
    setIsPreviewOpen,
    setIsPlaceholderModalOpen,
    setIsTextFormatterOpen,
    groupSelectedComponents,
    ungroupComponent,
  } = useTemplateBuilderStore();

  const currentPage = pages[currentPageIndex];
  const selectedComp = currentPage?.components.find((c) => c.id === selectedComponentId);
  const activeGroupChild =
    selectedComp?.type === "group" && editingGroupChildId
      ? (selectedComp.properties?.children || []).find((c: any) => c.id === editingGroupChildId)
      : null;
  const isTextSelected = (activeGroupChild?.type || selectedComp?.type) === "text";

  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const executeSaveDraft = async () => {
    if (!templateId) return;
    setIsSaving(true);
    setSaveStatus("saving");

    const sanitizedPages = pages.map((p) => ({
      ...p,
      metadata: p.metadata ?? null,
      background: p.background || "#ffffff",
      components: (p.components || []).map((c) => ({
        ...c,
        name: c.name || null,
        assetId: c.assetId || null,
        properties: c.properties || {},
      })),
    }));

    const res = await fetch(`/api/admin/templates/${templateId}/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        pages: sanitizedPages,
        placeholders,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to save draft");
    }

    setSaveStatus("saved");
  };

  const handleSaveDraft = async () => {
    try {
      await executeSaveDraft();
    } catch (error: any) {
      console.error("Save draft error:", error);
      setSaveStatus("error", error.message);
      alert(`Error saving draft: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!templateId) return;
    if (!confirm("Are you sure you want to publish this template version? Published versions are immutable.")) {
      return;
    }

    try {
      setIsPublishing(true);
      // First save current draft changes
      await executeSaveDraft();

      const res = await fetch(`/api/admin/templates/${templateId}/publish`, {
        method: "POST",
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to publish");
      }

      const data = await res.json();
      setTemplateMeta({
        status: "PUBLISHED",
        currentVersion: data.version?.versionNumber || currentVersion + 1,
      });
      alert(`Template Version ${data.version.versionNumber} published successfully!`);
    } catch (error: any) {
      console.error("Publish error:", error);
      alert(`Error publishing template: ${error.message}`);
    } finally {
      setIsPublishing(false);
      setIsSaving(false);
    }
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-sm z-20">
      {/* Left: Back & Title */}
      <div className="flex items-center gap-4">
        <Link
          href="/admin/templates"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
          title="Back to Templates"
        >
          <FiArrowLeft className="w-4 h-4" />
        </Link>

        <div className="flex items-center gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setTemplateMeta({ name: e.target.value })}
            className="rounded border border-transparent px-2 py-1 text-base font-semibold text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none"
            placeholder="Template Name..."
          />

          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              status === "PUBLISHED"
                ? "bg-green-100 text-green-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {status} (v{currentVersion})
          </span>
        </div>

        {/* Save status badge */}
        <div className="text-xs text-slate-500 flex items-center gap-1.5 ml-2">
          {saveStatus === "saving" && (
            <span className="flex items-center gap-1 text-blue-600">
              <span className="h-2 w-2 animate-ping rounded-full bg-blue-500" />
              Saving...
            </span>
          )}
          {saveStatus === "saved" && (
            <span className="text-emerald-600 flex items-center gap-1 font-medium">
              <FiCheck className="w-3.5 h-3.5" /> Saved {lastSavedAt && `at ${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
            </span>
          )}
          {saveStatus === "unsaved" && (
            <span className="text-amber-600 font-medium">● Unsaved changes</span>
          )}
          {saveStatus === "error" && (
            <span className="text-red-600 font-medium flex items-center gap-1">
              <FiAlertTriangle className="w-3.5 h-3.5" /> Error saving
            </span>
          )}
        </div>
      </div>

      {/* Center: Tools (Undo, Redo, Zoom, Grid) */}
      <div className="flex items-center gap-2 border-x border-slate-200 px-4">
        <button
          onClick={undo}
          disabled={history.length === 0}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent"
          title="Undo (Ctrl+Z)"
        >
          <FiRotateCcw className="w-4 h-4" />
        </button>
        <button
          onClick={redo}
          disabled={future.length === 0}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent"
          title="Redo (Ctrl+Shift+Z)"
        >
          <FiRotateCw className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-slate-200 mx-1" />

        <button
          onClick={() => setZoom(zoom - 0.1)}
          className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 font-bold"
          title="Zoom Out"
        >
          −
        </button>
        <span className="text-xs font-mono text-slate-600 w-12 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom(zoom + 0.1)}
          className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 font-bold"
          title="Zoom In"
        >
          +
        </button>

        <div className="h-5 w-px bg-slate-200 mx-1" />

        <button
          onClick={() => setGridSnap(!gridSnap)}
          className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium border transition-colors ${
            gridSnap
              ? "bg-blue-50 border-blue-200 text-blue-700"
              : "bg-slate-50 border-slate-200 text-slate-600"
          }`}
          title="Toggle Grid & Snapping"
        >
          <FiGrid className="w-3.5 h-3.5" />
          <span>Snap</span>
        </button>

        {isTextSelected && (
          <>
            <div className="h-5 w-px bg-slate-200 mx-1" />
            <button
              onClick={() => setIsTextFormatterOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
              title="Open separate Word-Style Text Formatter (Multi-color & multi-size)"
            >
              <FiType className="w-3.5 h-3.5" />
              <span>Format Text</span>
            </button>
          </>
        )}

        {selectedComponentIds.length >= 2 && (
          <>
            <div className="h-5 w-px bg-slate-200 mx-1" />
            <button
              onClick={() => groupSelectedComponents()}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
              title="Group selected components (Ctrl+G)"
            >
              <FiLayers className="w-3.5 h-3.5" />
              <span>Group ({selectedComponentIds.length})</span>
            </button>
          </>
        )}

        {selectedComp?.type === "group" && selectedComponentIds.length <= 1 && (
          <>
            <div className="h-5 w-px bg-slate-200 mx-1" />
            <button
              onClick={() => ungroupComponent(selectedComp.id)}
              className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-colors"
              title="Ungroup components (Ctrl+Shift+G)"
            >
              <FiLayers className="w-3.5 h-3.5" />
              <span>Ungroup</span>
            </button>
          </>
        )}
      </div>

      {/* Right: Actions (Preview, Save Draft, Publish) */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={() => setIsPlaceholderModalOpen(true)}
          className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-xs hover:bg-blue-100 transition-colors"
          title="Manage dynamic placeholders and tokens"
        >
          <FiTag className="w-3.5 h-3.5" />
          <span>Dynamic Fields ({placeholders.length})</span>
        </button>

        <button
          onClick={() => setIsPreviewOpen(true)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
        >
          <FiEye className="w-3.5 h-3.5" />
          <span>Preview</span>
        </button>

        <button
          onClick={handleSaveDraft}
          disabled={isSaving}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 transition-colors"
        >
          <FiSave className="w-3.5 h-3.5" />
          <span>{isSaving ? "Saving..." : "Save Draft"}</span>
        </button>

        <button
          onClick={handlePublish}
          disabled={isPublishing}
          className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          <FiUploadCloud className="w-3.5 h-3.5" />
          <span>{isPublishing ? "Publishing..." : "Publish"}</span>
        </button>
      </div>
    </header>
  );
}
