"use client";

import React, { useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";

export default function SaveComponentModal() {
  const {
    isSaveComponentModalOpen,
    setIsSaveComponentModalOpen,
    pages,
    currentPageIndex,
    selectedComponentId,
  } = useTemplateBuilderStore();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("headers");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isSaveComponentModalOpen) return null;

  const currentPage = pages[currentPageIndex];
  const selectedComp = currentPage?.components.find((c) => c.id === selectedComponentId);

  if (!selectedComp) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
          <h3 className="text-base font-bold text-slate-800">No Component Selected</h3>
          <p className="mt-2 text-xs text-slate-500">
            Please select a component on the canvas before saving it to the library.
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

      // Clean component data to make it a reusable template blueprint
      const componentToSave = {
        type: selectedComp.type,
        name: name.trim(),
        position: selectedComp.position,
        dimensions: selectedComp.dimensions,
        properties: selectedComp.properties || {},
        dataBinding: selectedComp.dataBinding,
        assetId: selectedComp.assetId,
        asset: selectedComp.asset,
      };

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

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setIsSaveComponentModalOpen(false);
        setName("");
        setDescription("");
      }, 1200);
    } catch (err: any) {
      setError(err.message || "Failed to save component");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
          <div className="flex items-center gap-2">
            <span className="text-xl">💾</span>
            <div>
              <h2 className="text-sm font-bold text-slate-800">Save Component to Library</h2>
              <p className="text-[11px] text-slate-500">
                Save this {selectedComp.type} component to reuse it across any template.
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsSaveComponentModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 text-lg leading-none"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg bg-green-50 p-3 text-xs text-green-700 border border-green-200 font-semibold">
              ✓ Component successfully saved to your reusable library!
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
                <option value="headers">Headers & Hospital Logo</option>
                <option value="patient_info">Demographics / Patient Info</option>
                <option value="vitals">Vitals & Physical Exam</option>
                <option value="checklists">Checklists & Matrices</option>
                <option value="lined_sections">Ruled Lines & History</option>
                <option value="footers">Footers & Accreditation</option>
                <option value="tables">Tables & Grids</option>
                <option value="custom">Custom Component</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Component Type
              </label>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 font-medium">
                {selectedComp.type.toUpperCase()} ({Math.round(selectedComp.dimensions.width)} × {Math.round(selectedComp.dimensions.height)} mm)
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
            <strong>Tip:</strong> Once saved, this block will appear under the <strong>&quot;Hospital Blocks &amp; Saved&quot;</strong> tab in the left sidebar for instant 1-click addition to any form.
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
