"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { QUERY_KEYS } from "@/lib/queries/useAppQueries";
import { useFeedback } from "@/components/ui/StatusFeedbackProvider";
import { FiSave, FiX, FiLayers, FiCheck } from "react-icons/fi";

export default function SaveComponentModal() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const {
    isSaveComponentModalOpen,
    setIsSaveComponentModalOpen,
    pages,
    currentPageIndex,
    selectedComponentId,
    selectedComponentIds,
  } = useTemplateBuilderStore();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("headers");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isSaveComponentModalOpen) return null;

  const currentPage = pages[currentPageIndex];
  const selectedList = (currentPage?.components || []).filter((c) =>
    selectedComponentIds.includes(c.id)
  );
  const selectedComp =
    selectedList.length === 1
      ? selectedList[0]
      : currentPage?.components.find((c) => c.id === selectedComponentId);

  const isMultiSelectGroup = selectedList.length >= 2;

  if (!selectedComp && !isMultiSelectGroup) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
          <h3 className="text-base font-bold text-slate-800">No Component Selected</h3>
          <p className="mt-2 text-xs text-slate-500">
            Please select a component (or multi-select / group components) on the canvas before saving to the library.
          </p>
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => setIsSaveComponentModalOpen(false)}
              className="rounded-lg bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-300"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a name for the component.");
      return;
    }

    try {
      setIsSaving(true);
      setError(null);

      let componentToSave: any;

      if (isMultiSelectGroup) {
        const sorted = [...selectedList].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
        const minX = Math.min(...sorted.map((c) => c.position.x));
        const minY = Math.min(...sorted.map((c) => c.position.y));
        const maxX = Math.max(...sorted.map((c) => c.position.x + c.dimensions.width));
        const maxY = Math.max(...sorted.map((c) => c.position.y + c.dimensions.height));

        componentToSave = {
          type: "group",
          name: name.trim(),
          position: { x: minX, y: minY },
          dimensions: {
            width: Math.max(5, Math.round((maxX - minX) * 10) / 10),
            height: Math.max(5, Math.round((maxY - minY) * 10) / 10),
          },
          properties: {
            children: sorted.map((c, idx) => ({
              ...JSON.parse(JSON.stringify(c)),
              position: {
                x: Math.round((c.position.x - minX) * 10) / 10,
                y: Math.round((c.position.y - minY) * 10) / 10,
              },
              zIndex: idx,
            })),
            showBorder: false,
            borderStyle: "none",
            borderWidth: 0,
            backgroundColor: "transparent",
          },
        };
      } else if (selectedComp) {
        // Clean component data to make it a reusable template blueprint (works seamlessly for groups too!)
        componentToSave = {
          type: selectedComp.type,
          name: name.trim(),
          position: selectedComp.position,
          dimensions: selectedComp.dimensions,
          properties: JSON.parse(JSON.stringify(selectedComp.properties || {})),
          dataBinding: selectedComp.dataBinding,
          assetId: selectedComp.assetId,
          asset: selectedComp.asset,
        };
      }

      const res = await fetch("/api/admin/saved-components", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category,
          description: description.trim() || undefined,
          component: componentToSave,
          isGlobal: true,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save component to library");
      }

      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.savedComponents });
      feedback.success(`Saved component "${name.trim()}" to library`);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setIsSaveComponentModalOpen(false);
        setName("");
        setDescription("");
      }, 900);
    } catch (err: any) {
      setError(err.message || "Failed to save component");
    } finally {
      setIsSaving(false);
    }
  };

  const displayDim = isMultiSelectGroup
    ? (() => {
        const minX = Math.min(...selectedList.map((c) => c.position.x));
        const minY = Math.min(...selectedList.map((c) => c.position.y));
        const maxX = Math.max(...selectedList.map((c) => c.position.x + c.dimensions.width));
        const maxY = Math.max(...selectedList.map((c) => c.position.y + c.dimensions.height));
        return `GROUP (${selectedList.length} items • ${Math.round(maxX - minX)}×${Math.round(maxY - minY)} mm)`;
      })()
    : selectedComp?.type === "group"
    ? `GROUP (${selectedComp.properties?.children?.length || 0} items • ${Math.round(selectedComp.dimensions.width)}×${Math.round(selectedComp.dimensions.height)} mm)`
    : `${selectedComp?.type.toUpperCase()} (${Math.round(selectedComp?.dimensions.width || 0)} × ${Math.round(selectedComp?.dimensions.height || 0)} mm)`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
              {isMultiSelectGroup || selectedComp?.type === "group" ? (
                <FiLayers className="w-4 h-4" />
              ) : (
                <FiSave className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Save Component to Library</h2>
              <p className="text-[11px] text-slate-300">
                Save {isMultiSelectGroup ? `${selectedList.length} grouped elements` : `this ${selectedComp?.type} component`} to reuse across any template.
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsSaveComponentModalOpen(false)}
            className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg bg-green-50 p-3 text-xs text-green-700 border border-green-200 font-semibold flex items-center gap-1.5">
              <FiCheck className="w-4 h-4" />
              <span>Component successfully saved to your reusable library!</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Component Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Patient Demographics Strip, Vitals Matrix, Header Banner"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs bg-white focus:border-blue-500 focus:outline-none"
              >
                <option value="headers">Headers &amp; Hospital Logo</option>
                <option value="patient_info">Demographics / Patient Info</option>
                <option value="vitals">Vitals &amp; Physical Exam</option>
                <option value="checklists">Checklists &amp; Matrices</option>
                <option value="lined_sections">Ruled Lines &amp; History</option>
                <option value="footers">Footers &amp; Accreditation</option>
                <option value="tables">Tables &amp; Grids</option>
                <option value="custom">Custom Component</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Component Type
              </label>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 font-medium truncate" title={displayDim}>
                {displayDim}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief note on when to use this component..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="rounded-lg bg-blue-50 p-3 text-[11px] text-blue-700 border border-blue-200">
            <strong>Tip:</strong> Once saved, this block will appear under the <strong>&quot;Hospital Blocks&quot;</strong> tab in the left sidebar for instant 1-click addition to any form.
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsSaveComponentModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || success}
              className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save to Library"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
