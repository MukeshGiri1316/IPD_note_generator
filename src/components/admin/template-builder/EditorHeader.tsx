"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { useFeedback } from "@/components/ui/StatusFeedbackProvider";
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
  FiLayers,
  FiFile,
  FiBox,
} from "react-icons/fi";

export default function EditorHeader() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const feedback = useFeedback();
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
    placeholders,
    setIsPreviewOpen,
    setIsPlaceholderModalOpen,
    setIsPageSettingsOpen,
    setIsCardBoxModalOpen,
    groupSelectedComponents,
    ungroupComponent,
  } = useTemplateBuilderStore();

  const currentPage = pages[currentPageIndex];
  const selectedComp = currentPage?.components.find((c) => c.id === selectedComponentId);
  const isCardSelected = selectedComp?.type === "card";
  const activePaperSize = ((currentPage?.metadata as any)?.paperSize as string) || "A4";
  const isLandscape = (currentPage?.width || 210) > (currentPage?.height || 297);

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
    queryClient.invalidateQueries({ queryKey: ["admin", "templates"] });
  };

  const handleSaveDraft = async () => {
    try {
      await executeSaveDraft();
      feedback.success("Template draft saved");
    } catch (error: any) {
      console.error("Save draft error:", error);
      setSaveStatus("error", error.message);
      feedback.critical(`Error saving draft: ${error.message}`, {
        title: "Save Failed",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!templateId) return;
    const ok = await feedback.confirm({
      title: "Publish Template Version",
      message: "Are you sure you want to publish this template version? Published versions are immutable.",
      confirmText: "Publish Version",
      variant: "primary",
    });
    if (!ok) {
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
      queryClient.invalidateQueries({ queryKey: ["admin", "templates"] });
      queryClient.invalidateQueries({ queryKey: ["documents", "templates"] });
      feedback.success(`Template Version ${data.version.versionNumber} published successfully!`);
    } catch (error: any) {
      console.error("Publish error:", error);
      feedback.critical(`Error publishing template: ${error.message}`, {
        title: "Publish Failed",
      });
    } finally {
      setIsPublishing(false);
      setIsSaving(false);
    }
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 lg:px-6 shadow-2xs z-20 gap-3">
      {/* Left: Back & Title */}
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href="/admin/templates"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-slate-600 hover:bg-surface-muted transition-colors"
          title="Back to Templates"
        >
          <FiArrowLeft className="w-4 h-4" />
        </Link>

        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            value={name}
            onChange={(e) => setTemplateMeta({ name: e.target.value })}
            className="w-40 lg:w-56 truncate rounded-md border border-transparent px-2 py-1 text-sm font-bold text-slate-900 hover:border-slate-300 focus:border-primary focus:outline-none"
            placeholder="Template Name..."
          />

          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              status === "PUBLISHED"
                ? "bg-green-100 text-green-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {status} v{currentVersion}
          </span>
        </div>

        {/* Save status badge */}
        <div className="hidden xl:flex text-[11px] text-slate-500 items-center gap-1 ml-1 shrink-0">
          {saveStatus === "saving" && (
            <span className="flex items-center gap-1 text-blue-600">
              <span className="h-2 w-2 animate-ping rounded-full bg-blue-500" />
              Saving...
            </span>
          )}
          {saveStatus === "saved" && (
            <span className="text-emerald-600 flex items-center gap-1 font-medium">
              <FiCheck className="w-3.5 h-3.5" /> Saved {lastSavedAt && lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          {saveStatus === "unsaved" && (
            <span className="text-amber-600 font-medium">● Unsaved</span>
          )}
          {saveStatus === "error" && (
            <span className="text-red-600 font-medium flex items-center gap-1">
              <FiAlertTriangle className="w-3.5 h-3.5" /> Save Error
            </span>
          )}
        </div>
      </div>

      {/* Center: Studio Controls & Context Actions */}
      <div className="flex items-center gap-1.5 border-x border-border px-3">
        <button
          onClick={undo}
          disabled={history.length === 0}
          className="rounded-md p-1.5 text-slate-600 hover:bg-surface-muted disabled:opacity-30 disabled:hover:bg-transparent"
          title="Undo (Ctrl+Z)"
        >
          <FiRotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={redo}
          disabled={future.length === 0}
          className="rounded-md p-1.5 text-slate-600 hover:bg-surface-muted disabled:opacity-30 disabled:hover:bg-transparent"
          title="Redo (Ctrl+Shift+Z)"
        >
          <FiRotateCw className="w-3.5 h-3.5" />
        </button>

        <div className="h-5 w-px bg-border mx-1" />

        <div className="flex items-center rounded-md border border-border bg-surface-muted/60 px-1 py-0.5">
          <button
            onClick={() => setZoom(zoom - 0.1)}
            className="rounded px-1.5 py-0.5 text-xs text-slate-600 hover:bg-white font-bold"
            title="Zoom Out"
          >
            −
          </button>
          <span className="text-[11px] font-mono text-slate-700 w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(zoom + 0.1)}
            className="rounded px-1.5 py-0.5 text-xs text-slate-600 hover:bg-white font-bold"
            title="Zoom In"
          >
            +
          </button>
        </div>

        <button
          onClick={() => setGridSnap(!gridSnap)}
          className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold border transition-colors ${
            gridSnap
              ? "bg-primary-light border-primary-border text-primary-dark"
              : "bg-surface-muted border-border text-slate-600"
          }`}
          title="Toggle Grid & Snapping"
        >
          <FiGrid className="w-3.5 h-3.5" />
          <span>Snap</span>
        </button>

        <button
          type="button"
          onClick={() => setIsPageSettingsOpen(true)}
          className="flex items-center gap-1.5 rounded-md border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-primary hover:text-primary transition-colors"
          title="Configure Paper Size, Orientation, Color, Margins & Borders"
        >
          <FiFile className="w-3.5 h-3.5 text-primary" />
          <span>{activePaperSize} · {isLandscape ? "Land" : "Port"}</span>
        </button>

        {isCardSelected && (
          <button
            type="button"
            onClick={() => setIsCardBoxModalOpen(true)}
            className="flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
            title="Open Card Box Designer Modal"
          >
            <FiBox className="w-3.5 h-3.5" />
            <span>Edit Card</span>
          </button>
        )}

        {selectedComponentIds.length >= 2 && (
          <button
            onClick={() => groupSelectedComponents()}
            className="flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
            title="Group selected components (Ctrl+G)"
          >
            <FiLayers className="w-3.5 h-3.5" />
            <span>Group ({selectedComponentIds.length})</span>
          </button>
        )}

        {selectedComp?.type === "group" && selectedComponentIds.length <= 1 && (
          <button
            onClick={() => ungroupComponent(selectedComp.id)}
            className="flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 transition-colors"
            title="Ungroup components (Ctrl+Shift+G)"
          >
            <FiLayers className="w-3.5 h-3.5" />
            <span>Ungroup</span>
          </button>
        )}
      </div>

      {/* Right: Actions (Tokens, Preview, Save Draft, Publish) */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => setIsPlaceholderModalOpen(true)}
          className="flex items-center gap-1.5 rounded-lg border border-primary-border bg-primary-light px-2.5 py-1.5 text-xs font-semibold text-primary-dark hover:bg-blue-100 transition-colors"
          title="Manage dynamic tokens"
        >
          <FiTag className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Tokens</span>
        </button>

        <button
          onClick={() => setIsPreviewOpen(true)}
          className="flex items-center gap-1.5 rounded-lg border border-border-strong bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-surface-muted transition-colors"
        >
          <FiEye className="w-3.5 h-3.5" />
          <span>Preview</span>
        </button>

        <button
          onClick={handleSaveDraft}
          disabled={isSaving}
          className="flex items-center gap-1.5 rounded-lg border border-border-strong bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-surface-muted disabled:opacity-50 transition-colors"
        >
          <FiSave className="w-3.5 h-3.5" />
          <span>{isSaving ? "Saving..." : "Save"}</span>
        </button>

        <button
          onClick={handlePublish}
          disabled={isPublishing}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-primary-hover disabled:opacity-50 transition-colors"
        >
          <FiUploadCloud className="w-3.5 h-3.5" />
          <span>{isPublishing ? "Publishing..." : "Publish"}</span>
        </button>
      </div>
    </header>
  );
}
