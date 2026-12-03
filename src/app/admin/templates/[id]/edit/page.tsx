"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import EditorHeader from "@/components/admin/template-builder/EditorHeader";
import EditorSidebar from "@/components/admin/template-builder/EditorSidebar";
import CanvasContainer from "@/components/admin/template-builder/CanvasContainer";
import PropertiesPanel from "@/components/admin/template-builder/PropertiesPanel";
import AssetLibraryModal from "@/components/admin/template-builder/AssetLibraryModal";
import PreviewModal from "@/components/admin/template-builder/PreviewModal";
import SaveComponentModal from "@/components/admin/template-builder/SaveComponentModal";
import PlaceholdersModal from "@/components/admin/template-builder/PlaceholdersModal";
import RichTextEditorModal from "@/components/admin/template-builder/RichTextEditorModal";

export default function TemplateEditorPage() {
  const params = useParams();
  const router = useRouter();
  const templateId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { initTemplate, fetchAvailableTokens } = useTemplateBuilderStore();

  useEffect(() => {
    if (!templateId) return;

    let isMounted = true;

    async function loadTemplate() {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`/api/admin/templates/${templateId}`);
        if (!res.ok) {
          if (res.status === 403 || res.status === 401) {
            throw new Error("Admin privileges required to access the Template Builder.");
          }
          if (res.status === 404) {
            throw new Error("Template not found.");
          }
          throw new Error("Failed to load template data.");
        }

        const data = await res.json();
        if (isMounted && data.template) {
          initTemplate(data.template);
          fetchAvailableTokens(data.template.id);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || "An unexpected error occurred.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadTemplate();

    return () => {
      isMounted = false;
    };
  }, [templateId, initTemplate, fetchAvailableTokens]);

  if (loading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-100">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        <h2 className="mt-4 text-sm font-semibold text-slate-700">
          Loading Template Studio...
        </h2>
        <p className="text-xs text-slate-400">Loading pages, components, and bindings</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <div className="rounded-full bg-red-100 p-4 text-red-600 text-3xl">⚠️</div>
        <h2 className="mt-4 text-lg font-bold text-slate-800">Unable to Load Template</h2>
        <p className="mt-1 text-sm text-slate-500 max-w-md">{error}</p>
        <button
          onClick={() => router.push("/admin/templates")}
          className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          ← Return to Templates
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100 font-sans">
      {/* Top Studio Header */}
      <EditorHeader />

      {/* Main Studio Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Elements & Data Palette */}
        <EditorSidebar />

        {/* Center Konva A4 Canvas */}
        <CanvasContainer />

        {/* Right Properties & Binding Inspector */}
        <PropertiesPanel />
      </div>

      {/* Modals */}
      <AssetLibraryModal />
      <PreviewModal />
      <SaveComponentModal />
      <PlaceholdersModal />
      <RichTextEditorModal />
    </div>
  );
}
