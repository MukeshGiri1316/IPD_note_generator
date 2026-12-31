"use client";

import React, { useMemo, useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import TokenPicker from "./TokenPicker";
import { TableCell, TemplateComponentData } from "@/types/template-builder";
import TableEditorModal from "./TableEditorModal";
import { useAvailableFonts } from "@/lib/fonts/useAvailableFonts";
import {
  FiChevronLeft,
  FiChevronRight,
  FiEdit3,
  FiCopy,
  FiTrash2,
  FiSave,
  FiInfo,
  FiAlertTriangle,
  FiType,
  FiGrid,
  FiImage,
  FiMinus,
  FiSquare,
  FiPenTool,
  FiLayers,
  FiArrowLeft,
  FiCheck,
  FiSliders,
  FiBox,
  FiArrowUp,
  FiArrowDown,
} from "react-icons/fi";

function normalizeCell(cell: any): TableCell {
  if (typeof cell === "string") {
    return { type: "text", content: cell, align: "left" };
  }
  if (cell && typeof cell === "object") {
    return {
      ...cell,
      type: cell.type || (cell.imageUrl ? "image" : "text"),
      content: cell.content || "",
      imageUrl: cell.imageUrl || "",
      assetId: cell.assetId,
      align: cell.align || "left",
      fontWeight: cell.fontWeight || "normal",
      fontSize: cell.fontSize,
      color: cell.color,
      backgroundColor: cell.backgroundColor,
    };
  }
  return { type: "text", content: "", align: "left" };
}

export default function PropertiesPanel() {
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [selectedCellPos, setSelectedCellPos] = useState<{ row: number; col: number } | null>(null);
  const [isRightCollapsed, setIsRightCollapsed] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const { systematicFonts, handwritingFonts } = useAvailableFonts();

  const {
    pages,
    currentPageIndex,
    selectedComponentId,
    selectedComponentIds,
    editingGroupChildId,
    selectComponent,
    toggleSelectComponent,
    setEditingGroupChildId,
    updateComponent,
    updateGroupChild,
    deleteComponent,
    deleteSelectedComponents,
    duplicateComponent,
    groupSelectedComponents,
    ungroupComponent,
    alignSelectedComponents,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    openAssetPicker,
    setTemplateMeta,
    name,
    category,
    description,
    placeholders,
    availableTokens,
    isInspectorOpen,
    setIsInspectorOpen,
    setIsPlaceholderModalOpen,
    setIsSaveComponentModalOpen,
    setIsCardBoxModalOpen,
  } = useTemplateBuilderStore();

  const currentPage = pages[currentPageIndex];
  const topSelectedComp = currentPage?.components.find((c: TemplateComponentData) => c.id === selectedComponentId);
  const isEditingGroupChild = topSelectedComp?.type === "group" && Boolean(editingGroupChildId);
  const activeGroupChild = isEditingGroupChild
    ? (topSelectedComp?.properties?.children || []).find((c: TemplateComponentData) => c.id === editingGroupChildId)
    : undefined;
  const selectedComp = activeGroupChild || topSelectedComp;
  const selectedDataBinding = selectedComp?.dataBinding;

  const calcCapacity = useMemo(() => {
    if (!selectedComp) return 50;
    const w = selectedComp.dimensions.width;
    const h = selectedComp.dimensions.height;
    const fontSize = selectedComp.properties?.fontSize || 10;
    return Math.max(10, Math.round(((w * h) / 70) * (10 / fontSize)));
  }, [selectedComp]);

  const isWordLimitTooHigh = useMemo(() => {
    if (!selectedDataBinding?.maxWords) return false;
    return selectedDataBinding.maxWords > calcCapacity * 1.3;
  }, [selectedDataBinding?.maxWords, calcCapacity]);

  if (isRightCollapsed) {
    return (
      <aside className="w-12 border-l border-slate-200 bg-white flex flex-col items-center py-4 h-full select-none">
        <button
          type="button"
          onClick={() => setIsRightCollapsed(false)}
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors"
          title="Expand Properties & Components Panel"
        >
          <FiChevronLeft className="w-4 h-4" />
        </button>
        <div className="mt-8 flex items-center justify-center [writing-mode:vertical-lr] text-xs font-semibold text-slate-400 tracking-wider uppercase rotate-180">
          Inspector & Layers ({currentPage?.components.length || 0})
        </div>
      </aside>
    );
  }

  // Shared Page Components List (clicking row selects on canvas without opening editing; Edit icon opens Properties)
  const sortedPageComponents = [...(currentPage?.components || [])].sort(
    (a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0) // Top layer first
  );

  const typeIcons: Record<string, React.ReactNode> = {
    text: <FiType className="w-3.5 h-3.5 text-blue-600" />,
    table: <FiGrid className="w-3.5 h-3.5 text-purple-600" />,
    image: <FiImage className="w-3.5 h-3.5 text-pink-600" />,
    line: <FiMinus className="w-3.5 h-3.5 text-slate-600" />,
    shape: <FiSquare className="w-3.5 h-3.5 text-amber-600" />,
    rectangle: <FiSquare className="w-3.5 h-3.5 text-amber-600" />,
    circle: <FiSquare className="w-3.5 h-3.5 text-emerald-600" />,
    signature: <FiPenTool className="w-3.5 h-3.5 text-slate-700" />,
    group: <FiLayers className="w-3.5 h-3.5 text-indigo-600" />,
    card: <FiBox className="w-3.5 h-3.5 text-blue-700" />,
    composite: <FiLayers className="w-3.5 h-3.5 text-teal-600" />,
  };

  const renderPageComponentsList = () => (
    <div className="pt-4 border-t border-slate-100">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-bold text-slate-700">
          Page Components ({sortedPageComponents.length})
        </h3>
        <span className="text-[10px] text-slate-400">Click row to select · Pencil to edit</span>
      </div>

      {sortedPageComponents.length === 0 ? (
        <p className="text-[11px] text-slate-400 italic py-2">
          No components on this page yet. Insert elements from the left panel.
        </p>
      ) : (
        <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
          {sortedPageComponents.map((comp: TemplateComponentData, idx: number) => {
            const icon = typeIcons[comp.type] || <FiType className="w-3.5 h-3.5 text-slate-500" />;
            const isPrimarySelected = selectedComponentId === comp.id;
            const isCheckedInList = selectedComponentIds.includes(comp.id);

            return (
              <div
                key={comp.id || idx}
                onClick={() => selectComponent(comp.id, false)}
                className={`group flex items-center justify-between p-2 rounded-lg border transition-all text-xs cursor-pointer ${
                  isPrimarySelected
                    ? "border-primary bg-primary-light/60 ring-1 ring-primary/30"
                    : isCheckedInList
                    ? "border-indigo-400 bg-indigo-50/70"
                    : "border-slate-200 bg-slate-50 hover:border-blue-300"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isCheckedInList}
                  onChange={() => toggleSelectComponent(comp.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="mr-2 rounded text-indigo-600 h-3.5 w-3.5 shrink-0 cursor-pointer"
                  title="Multi-select to Group or Align"
                />
                <div className="flex-1 min-w-0 pr-1">
                  <div className="flex items-center gap-1.5">
                    <span className="shrink-0">{icon}</span>
                    <span className="font-medium text-slate-700 truncate block">
                      {comp.name || `${comp.type} #${idx + 1}`}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                    <span>{Math.round(comp.position.x)}, {Math.round(comp.position.y)} mm</span>
                    <span>•</span>
                    <span>{Math.round(comp.dimensions.width)}×{Math.round(comp.dimensions.height)} mm</span>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      bringForward(comp.id);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-white disabled:opacity-25"
                    title="Move Layer Up"
                  >
                    <FiArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedPageComponents.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      sendBackward(comp.id);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-white disabled:opacity-25"
                    title="Move Layer Down"
                  >
                    <FiArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectComponent(comp.id, true);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-white transition-colors"
                    title="Edit Properties"
                  >
                    <FiEdit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      duplicateComponent(comp.id);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-white transition-colors"
                    title="Duplicate"
                  >
                    <FiCopy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteComponent(comp.id);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-white transition-colors"
                    title="Delete"
                  >
                    <FiTrash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // Multi-selection view (when 2+ components are selected)
  if (selectedComponentIds.length >= 2) {
    const selectedItems = (currentPage?.components || []).filter((c: TemplateComponentData) =>
      selectedComponentIds.includes(c.id)
    );

    return (
      <aside className="w-80 border-l border-slate-200 bg-white p-4 h-full overflow-y-auto select-none space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <button
            type="button"
            onClick={() => selectComponent(null)}
            className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium py-1 px-1.5 rounded hover:bg-blue-50 transition-colors"
          >
            <FiArrowLeft className="w-3.5 h-3.5" />
            <span>Clear Selection</span>
          </button>
          <button
            type="button"
            onClick={() => setIsRightCollapsed(true)}
            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <FiChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FiLayers className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-bold text-indigo-950">
                {selectedItems.length} Elements Selected
              </h3>
            </div>
            <span className="text-[10px] font-semibold bg-indigo-600 text-white px-2 py-0.5 rounded-full">
              Multi-Select
            </span>
          </div>

          <input
            type="text"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="Group name (optional)..."
            className="w-full rounded-md border border-indigo-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
          />

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => {
                groupSelectedComponents(newGroupName);
                setNewGroupName("");
              }}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
            >
              <FiLayers className="w-3.5 h-3.5" />
              <span>Group Elements (Ctrl+G)</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSaveComponentModalOpen(true)}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
            >
              <FiSave className="w-3.5 h-3.5" />
              <span>Save Selection to Library</span>
            </button>
          </div>
        </div>

        {/* Align Multi-Selected Items */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Align Selected Elements
          </h4>
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            {[
              { id: "left", label: "Align Left" },
              { id: "center", label: "Center H" },
              { id: "right", label: "Align Right" },
              { id: "top", label: "Align Top" },
              { id: "middle", label: "Middle V" },
              { id: "bottom", label: "Align Bottom" },
            ].map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => alignSelectedComponents(a.id as any)}
                className="rounded border border-slate-300 bg-white py-1 text-[10px] font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-300"
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        {renderPageComponentsList()}

        <button
          type="button"
          onClick={deleteSelectedComponents}
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors"
        >
          <FiTrash2 className="w-3.5 h-3.5" />
          <span>Delete Selected ({selectedItems.length})</span>
        </button>
      </aside>
    );
  }

  // Default Sidebar View: Template Info + Page Components List (stays open even when clicking row to select!)
  if (!selectedComp || !isInspectorOpen) {
    return (
      <aside className="w-80 border-l border-slate-200 bg-white p-4 h-full overflow-y-auto select-none space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Template &amp; Layers
          </h2>
          <button
            type="button"
            onClick={() => setIsRightCollapsed(true)}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            title="Collapse sidebar"
          >
            <FiChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Template Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setTemplateMeta({ name: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setTemplateMeta({ category: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none bg-white"
            >
              <option value="GENERAL">General IPD</option>
              <option value="SURGERY">Surgery / OT</option>
              <option value="ICU">ICU / Critical Care</option>
              <option value="DISCHARGE">Discharge Summary</option>
              <option value="CONSULTANT">Consultant Assessment</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setTemplateMeta({ description: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              placeholder="Template description..."
            />
          </div>

          {renderPageComponentsList()}

          {selectedComp && (
            <button
              type="button"
              onClick={() => setIsInspectorOpen(true)}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white hover:bg-primary-hover shadow-xs transition-colors"
            >
              <FiEdit3 className="w-3.5 h-3.5" />
              <span>Edit Selected ({selectedComp.name || selectedComp.type})</span>
            </button>
          )}
        </div>
      </aside>
    );
  }

  // Component Inspector (opened by clicking Edit icon OR clicking component directly on canvas)
  const { type, position, dimensions, properties = {} } = selectedComp;
  const dataBinding = selectedComp.dataBinding || { isDynamic: false, field: "", fallback: "" };

  const applyUpdate = (updates: Partial<TemplateComponentData>) => {
    if (isEditingGroupChild && topSelectedComp && editingGroupChildId) {
      updateGroupChild(topSelectedComp.id, editingGroupChildId, updates);
    } else {
      updateComponent(selectedComp.id, updates);
    }
  };

  const handlePropChange = (key: string, val: any) => {
    applyUpdate({
      properties: { ...properties, [key]: val },
    });
  };

  const handleBindingChange = (key: string, val: any) => {
    applyUpdate({
      dataBinding: { ...dataBinding, [key]: val },
    });
  };

  return (
    <aside className="w-80 border-l border-slate-200 bg-white p-4 h-full overflow-y-auto select-none space-y-5">
      {/* Top back button and collapse button */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        {isEditingGroupChild && topSelectedComp ? (
          <button
            type="button"
            onClick={() => setEditingGroupChildId(null)}
            className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-semibold py-1 px-1.5 rounded hover:bg-indigo-50 transition-colors"
          >
            <FiArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Group ({topSelectedComp.name || "Group"})</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsInspectorOpen(false)}
            className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium py-1 px-1.5 rounded hover:bg-blue-50 transition-colors"
            title="Return to Page Components list"
          >
            <FiArrowLeft className="w-3.5 h-3.5" />
            <span>All Page Components</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsRightCollapsed(true)}
          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          title="Collapse sidebar"
        >
          <FiChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Header & Quick Actions */}
      <div className="space-y-2 border-b border-slate-100 pb-3">
        <div className="flex items-center justify-between">
          <span className="inline-block rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
            {isEditingGroupChild ? `Child: ${type}` : type}
          </span>

          {!isEditingGroupChild && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsSaveComponentModalOpen(true)}
                className="flex items-center gap-1.5 rounded bg-indigo-50 border border-indigo-200 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                title="Save component to reusable library"
              >
                <FiSave className="w-3 h-3" />
                <span>Save to Library</span>
              </button>
              <button
                onClick={() => duplicateComponent(selectedComp.id)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 transition-colors"
                title="Duplicate"
              >
                <FiCopy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => deleteComponent(selectedComp.id)}
                className="rounded p-1 text-red-500 hover:bg-red-50 transition-colors"
                title="Delete"
              >
                <FiTrash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <input
          type="text"
          value={selectedComp.name || ""}
          onChange={(e) => applyUpdate({ name: e.target.value })}
          placeholder={`${type} component name...`}
          className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
        />
      </div>

      {/* Card Box Designer Launch & Parent Typography */}
      {type === "card" && !isEditingGroupChild && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <FiBox className="w-3.5 h-3.5 text-primary" />
              <span>Card Box ({Array.isArray(properties.children) ? properties.children.length : 0} items)</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsCardBoxModalOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white hover:bg-primary-hover shadow-2xs transition-colors"
          >
            <FiEdit3 className="w-3.5 h-3.5" />
            <span>Open Card Box Designer</span>
          </button>
          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div>
              <label className="text-[10px] text-slate-600 block mb-0.5">Default Text Color</label>
              <input
                type="color"
                value={properties.defaultColor || "#0f172a"}
                onChange={(e) => handlePropChange("defaultColor", e.target.value)}
                className="h-6 w-full rounded border border-slate-300 bg-white cursor-pointer"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-600 block mb-0.5">Default Size (px)</label>
              <input
                type="number"
                min={6}
                max={36}
                value={properties.defaultFontSize || 10}
                onChange={(e) => handlePropChange("defaultFontSize", parseInt(e.target.value, 10) || 10)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-0.5 text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* Group Management Box */}
      {type === "group" && !isEditingGroupChild && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
              <FiLayers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Grouped Component ({(properties.children || []).length} items)</span>
            </span>
            <button
              type="button"
              onClick={() => ungroupComponent(selectedComp.id)}
              className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-100 transition-colors"
              title="Break group back into separate canvas items (Ctrl+Shift+G)"
            >
              Ungroup
            </button>
          </div>

          <div className="space-y-1 max-h-44 overflow-y-auto">
            {(properties.children || []).map((child: TemplateComponentData, cIdx: number) => (
              <div
                key={child.id || cIdx}
                className="flex items-center justify-between rounded border border-indigo-200/80 bg-white px-2.5 py-1.5 text-xs"
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="font-semibold text-slate-800 truncate">
                    {child.name || `${child.type} #${cIdx + 1}`}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {child.type} • {Math.round(child.dimensions?.width || 0)}×{Math.round(child.dimensions?.height || 0)} mm
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingGroupChildId(child.id)}
                  className="rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100 shrink-0"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1. Geometry (Position & Dimensions in mm) */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          {isEditingGroupChild ? "Relative Position & Size (mm)" : "Position & Size (mm)"}
        </h3>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="text-slate-500 block mb-0.5">X Position</label>
            <div className="flex items-center rounded border border-slate-300 px-2 py-1">
              <input
                type="number"
                step="0.5"
                value={Math.round(position.x * 10) / 10}
                onChange={(e) =>
                  applyUpdate({
                    position: { ...position, x: parseFloat(e.target.value) || 0 },
                  })
                }
                className="w-full focus:outline-none"
              />
              <span className="text-slate-400 text-[10px]">mm</span>
            </div>
          </div>
          <div>
            <label className="text-slate-500 block mb-0.5">Y Position</label>
            <div className="flex items-center rounded border border-slate-300 px-2 py-1">
              <input
                type="number"
                step="0.5"
                value={Math.round(position.y * 10) / 10}
                onChange={(e) =>
                  applyUpdate({
                    position: { ...position, y: parseFloat(e.target.value) || 0 },
                  })
                }
                className="w-full focus:outline-none"
              />
              <span className="text-slate-400 text-[10px]">mm</span>
            </div>
          </div>
          <div>
            <label className="text-slate-500 block mb-0.5">Width</label>
            <div className="flex items-center rounded border border-slate-300 px-2 py-1">
              <input
                type="number"
                step="0.5"
                value={Math.round(dimensions.width * 10) / 10}
                onChange={(e) =>
                  applyUpdate({
                    dimensions: { ...dimensions, width: Math.max(1, parseFloat(e.target.value) || 10) },
                  })
                }
                className="w-full focus:outline-none"
              />
              <span className="text-slate-400 text-[10px]">mm</span>
            </div>
          </div>
          <div>
            <label className="text-slate-500 block mb-0.5">Height</label>
            <div className="flex items-center rounded border border-slate-300 px-2 py-1">
              <input
                type="number"
                step="0.5"
                value={Math.round(dimensions.height * 10) / 10}
                onChange={(e) =>
                  applyUpdate({
                    dimensions: { ...dimensions, height: Math.max(1, parseFloat(e.target.value) || 10) },
                  })
                }
                className="w-full focus:outline-none"
              />
              <span className="text-slate-400 text-[10px]">mm</span>
            </div>
          </div>
        </div>

        {/* Quick Size Presets */}
        <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-100">
          <span className="text-[10px] font-semibold text-slate-400">Width:</span>
          {[
            { label: "Full (190mm)", w: 190 },
            { label: "1/2 (92mm)", w: 92 },
            { label: "1/3 (60mm)", w: 60 },
            { label: "1/4 (45mm)", w: 45 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() =>
                applyUpdate({
                  dimensions: { ...dimensions, width: preset.w },
                })
              }
              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-blue-100 hover:text-blue-700 transition-colors"
            >
              {preset.label.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Layer & Order + Background Fill + 4-Side Padding */}
      <div className="space-y-3">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Layer Order
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => bringForward(selectedComp.id)}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Bring Forward
            </button>
            <button
              type="button"
              onClick={() => sendBackward(selectedComp.id)}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Send Backward
            </button>
            <button
              type="button"
              onClick={() => bringToFront(selectedComp.id)}
              className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Bring to Front
            </button>
            <button
              type="button"
              onClick={() => sendToBack(selectedComp.id)}
              className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Send to Back
            </button>
          </div>
        </div>

        {/* Element Background Fill (Default Transparent) */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-slate-700 text-[11px]">
              Element Background
            </span>
            <button
              type="button"
              onClick={() => handlePropChange("backgroundColor", "transparent")}
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                !properties.backgroundColor || properties.backgroundColor === "transparent"
                  ? "bg-primary text-white"
                  : "text-primary hover:bg-blue-50"
              }`}
            >
              Transparent
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={
                properties.backgroundColor && properties.backgroundColor !== "transparent"
                  ? properties.backgroundColor
                  : "#ffffff"
              }
              onChange={(e) => handlePropChange("backgroundColor", e.target.value)}
              className="h-6 w-8 rounded border border-slate-300 cursor-pointer bg-white"
            />
            <span className="text-[11px] font-mono text-slate-600">
              {properties.backgroundColor && properties.backgroundColor !== "transparent"
                ? properties.backgroundColor
                : "transparent"}
            </span>
          </div>
        </div>

        {/* 4-Side Padding for ANY element EXCEPT text box and line */}
        {type !== "text" && type !== "line" && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 text-[11px]">
                Element Padding (mm)
              </span>
              <span className="text-[10px] text-slate-400">All 4 sides</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { key: "paddingTop", label: "Top" },
                  { key: "paddingRight", label: "Right" },
                  { key: "paddingBottom", label: "Bottom" },
                  { key: "paddingLeft", label: "Left" },
                ] as const
              ).map((side) => (
                <div key={side.key}>
                  <span className="block text-[9px] text-slate-500 mb-0.5">{side.label}</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={properties[side.key] ?? ""}
                    placeholder="0"
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      handlePropChange(side.key, raw === "" ? undefined : Math.max(0, parseFloat(raw) || 0));
                    }}
                    className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Global Font & Text Formatting Note */}
        {/* Global Formatting applies typography & character colors/sizes cleanly from top bar */}
      </div>

      {/* 3. Dynamic Data Binding (Crucial Feature) */}
      <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={dataBinding.isDynamic || false}
              onChange={(e) => handleBindingChange("isDynamic", e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
            />
            <span className="text-xs font-bold text-blue-900">Dynamic Patient Data</span>
          </label>
          {dataBinding.isDynamic && (
            <span className="text-[10px] font-semibold bg-blue-600 text-white px-1.5 py-0.5 rounded">
              BOUND
            </span>
          )}
        </div>

        {dataBinding.isDynamic && (
          <div className="space-y-2.5 pt-1">
            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                Data Field Token
              </label>
              <TokenPicker
                mode="bind"
                value={dataBinding.field || ""}
                showManageButton
                onSelect={(key, token) =>
                  applyUpdate({
                    dataBinding: {
                      ...dataBinding,
                      field: key,
                      maxWords: dataBinding.maxWords || token?.wordLimit || undefined,
                    },
                  })
                }
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-slate-500">
                  Available tokens: {availableTokens.length || placeholders.length}
                </span>
                <button
                  type="button"
                  onClick={() => setIsPlaceholderModalOpen(true)}
                  className="text-[10px] font-bold text-blue-600 hover:text-blue-800 hover:underline"
                >
                  + Manage Dynamic Tokens
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                Fallback Value (if data missing)
              </label>
              <input
                type="text"
                value={dataBinding.fallback || ""}
                onChange={(e) => handleBindingChange("fallback", e.target.value)}
                placeholder="e.g. N/A or default text"
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
              >
              </input>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                Conditional Visibility (Optional)
              </label>
              <input
                type="text"
                value={dataBinding.condition || ""}
                onChange={(e) => handleBindingChange("condition", e.target.value)}
                placeholder="e.g. hasSecondaryDiagnosis"
                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* AI Word Limit with Warning & Restriction */}
            <div className="pt-2 border-t border-blue-200/60">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-700">
                  Max Words (AI Dynamic Limit)
                </label>
                <span className="text-[10px] text-slate-500 font-mono">
                  Capacity: ~{calcCapacity}w
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={dataBinding.maxWords || ""}
                  onChange={(e) => {
                    const rawVal = parseInt(e.target.value);
                    if (isNaN(rawVal)) {
                      handleBindingChange("maxWords", undefined);
                      return;
                    }
                    // Restrict limit to maximum 1000 words
                    const clamped = Math.min(1000, Math.max(1, rawVal));
                    handleBindingChange("maxWords", clamped);
                  }}
                  placeholder={`Recommended: ~${calcCapacity}`}
                  className="w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
                />
                <span className="text-slate-400 text-[10px] shrink-0">words</span>
              </div>

              {/* Warning Sign if Word Limit Exceeds Capacity */}
              {isWordLimitTooHigh && (
                <div className="mt-2 rounded bg-amber-50 border border-amber-300 p-2 text-[10.5px] text-amber-900 flex items-start gap-2 animate-in fade-in duration-150">
                  <FiAlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-semibold block">Word limit is high!</strong>
                    <span>
                      {dataBinding.maxWords} words may overflow this {Math.round(dimensions.width)}×{Math.round(dimensions.height)} mm element on print! Recommended capacity: ~{calcCapacity} words.
                    </span>
                  </div>
                </div>
              )}

              {/* Restriction notice if max reached */}
              {dataBinding.maxWords && dataBinding.maxWords >= 1000 && (
                <div className="mt-1 text-[10px] text-red-600 font-medium flex items-center gap-1">
                  <FiAlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  <span>Hard restriction: Maximum 1,000 words allowed to protect A4 layout.</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Universal Border Controls (For Non-Table Elements) */}
      {type !== "table" && (
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={
                properties.showBorder !== false &&
                properties.borderStyle !== "none" &&
                (properties.borderWidth ?? (type === "rectangle" ? 1 : 0)) > 0
              }
              onChange={(e) => {
                const show = e.target.checked;
                if (show) {
                  applyUpdate({
                    properties: {
                      ...properties,
                      showBorder: true,
                      borderStyle:
                        properties.borderStyle && properties.borderStyle !== "none"
                          ? properties.borderStyle
                          : "solid",
                      borderWidth:
                        properties.borderWidth && properties.borderWidth > 0
                          ? properties.borderWidth
                          : 0.5,
                      borderColor: properties.borderColor || "#cbd5e1",
                    },
                  });
                } else {
                  applyUpdate({
                    properties: {
                      ...properties,
                      showBorder: false,
                      borderStyle: "none",
                      borderWidth: 0,
                    },
                  });
                }
              }}
              className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
            />
            <span className="text-xs font-bold text-slate-800">Show Border</span>
          </label>

          <span className="text-[10px] font-semibold text-slate-500 uppercase">
            {properties.showBorder !== false &&
            properties.borderStyle !== "none" &&
            (properties.borderWidth ?? (type === "rectangle" ? 1 : 0)) > 0
              ? "Visible"
              : "No Border"}
          </span>
        </div>

        {properties.showBorder !== false &&
          properties.borderStyle !== "none" &&
          (properties.borderWidth ?? (type === "rectangle" ? 1 : 0)) > 0 && (
            <div className="space-y-2 pt-1 border-t border-slate-200/60">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Style</label>
                  <select
                    value={properties.borderStyle || "solid"}
                    onChange={(e) => handlePropChange("borderStyle", e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="solid">Solid ──</option>
                    <option value="dashed">Dashed ╌╌</option>
                    <option value="dotted">Dotted ····</option>
                    <option value="double">Double ══</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Thickness (mm)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="10"
                    value={properties.borderWidth ?? 0.5}
                    onChange={(e) =>
                      handlePropChange("borderWidth", parseFloat(e.target.value) || 0.5)
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Border Color</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={properties.borderColor || "#cbd5e1"}
                      onChange={(e) => handlePropChange("borderColor", e.target.value)}
                      className="h-6 w-6 rounded border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={properties.borderColor || "#cbd5e1"}
                      onChange={(e) => handlePropChange("borderColor", e.target.value)}
                      className="w-full rounded border border-slate-300 px-1 py-0.5 text-[11px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Radius (mm)</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={properties.borderRadius ?? 0}
                    onChange={(e) =>
                      handlePropChange("borderRadius", parseFloat(e.target.value) || 0)
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
              </div>
            </div>
          )}
      </div>
      )}

      {/* 4. Type-Specific Style Inspector */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Styling & Content
        </h3>

        {/* TEXT SPECIFIC */}
        {type === "text" && (
          <div className="space-y-3 text-xs">
            {!dataBinding.isDynamic && Array.isArray(properties.richRuns) && properties.richRuns.length > 0 && (
              <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary-light/40 px-2.5 py-1.5 text-[11px]">
                <span className="font-semibold text-primary-dark">
                  Rich Text Runs ({properties.richRuns.length})
                </span>
                <button
                  type="button"
                  onClick={() => handlePropChange("richRuns", undefined)}
                  className="font-semibold text-red-600 hover:underline"
                >
                  Clear Runs
                </button>
              </div>
            )}

            {!dataBinding.isDynamic && (
              <div>
                <label className="text-slate-500 block mb-1">Plain Text Content</label>
                <textarea
                  rows={3}
                  value={properties.content || ""}
                  onChange={(e) => {
                    applyUpdate({
                      properties: {
                        ...properties,
                        content: e.target.value,
                        richRuns: undefined,
                      },
                    });
                  }}
                  className="w-full rounded border border-slate-300 p-2 focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}

            {/* Token Inserter into static text */}
            {!dataBinding.isDynamic && (
              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-1">
                  Embed Dynamic Token in Text
                </label>
                <TokenPicker
                  mode="insert"
                  compact
                  buttonLabel="+ Search & Embed Token"
                  showManageButton
                  onSelect={(key) => {
                    const cur = properties.content || "";
                    handlePropChange("content", cur ? `${cur} {{ ${key} }}` : `{{ ${key} }}`);
                  }}
                />
              </div>
            )}

            <div>
              <label className="text-slate-500 block mb-1">Font Family</label>
              <select
                value={properties.fontFamily || "Inter, sans-serif"}
                onChange={(e) => handlePropChange("fontFamily", e.target.value)}
                className="w-full rounded border border-slate-300 px-2 py-1 bg-white focus:outline-none"
              >
                <optgroup label="Systematic (Print)">
                  {systematicFonts.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Handwriting (Blue Pen)">
                  {handwritingFonts.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Font Size (px)</label>
                <input
                  type="number"
                  value={properties.fontSize || 14}
                  onChange={(e) => handlePropChange("fontSize", parseInt(e.target.value) || 12)}
                  className="w-full rounded border border-slate-300 px-2 py-1 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Weight</label>
                <select
                  value={properties.fontWeight || "normal"}
                  onChange={(e) => handlePropChange("fontWeight", e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 bg-white focus:outline-none"
                >
                  <option value="normal">Regular</option>
                  <option value="bold">Bold</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Text Color</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={properties.color || "#1e293b"}
                    onChange={(e) => handlePropChange("color", e.target.value)}
                    className="h-7 w-7 rounded border border-slate-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={properties.color || "#1e293b"}
                    onChange={(e) => handlePropChange("color", e.target.value)}
                    className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Alignment</label>
                <select
                  value={properties.align || "left"}
                  onChange={(e) => handlePropChange("align", e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 bg-white focus:outline-none"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!properties.hasDottedLine}
                  onChange={(e) => handlePropChange("hasDottedLine", e.target.checked)}
                  className="rounded text-blue-600 h-4 w-4"
                />
                <span className="text-xs text-slate-700 font-medium">
                  Dotted Underline Fill (e.g. Pt. Name: ............)
                </span>
              </label>
            </div>
          </div>
        )}

        {/* CHECKBOX SPECIFIC */}
        {type === "checkbox" && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-500 block mb-1">Option Label</label>
              <input
                type="text"
                value={properties.label || ""}
                onChange={(e) => handlePropChange("label", e.target.value)}
                placeholder="e.g. Pallor, Obese, Drug Allergy"
                className="w-full rounded border border-slate-300 p-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Box Style</label>
                <select
                  value={properties.boxStyle || "square"}
                  onChange={(e) => handlePropChange("boxStyle", e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 bg-white focus:outline-none"
                >
                  <option value="square">Square [ ]</option>
                  <option value="circle">Circle ( )</option>
                </select>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">State</label>
                <label className="flex items-center gap-2 mt-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!properties.checked}
                    onChange={(e) => handlePropChange("checked", e.target.checked)}
                    className="rounded text-blue-600 h-4 w-4"
                  />
                  <span className="text-xs text-slate-700 font-medium">Checked</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Font Size (px)</label>
                <input
                  type="number"
                  value={properties.fontSize || 12}
                  onChange={(e) => handlePropChange("fontSize", parseInt(e.target.value) || 12)}
                  className="w-full rounded border border-slate-300 px-2 py-1 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Color</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={properties.color || "#0f172a"}
                    onChange={(e) => handlePropChange("color", e.target.value)}
                    className="h-7 w-7 rounded border border-slate-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={properties.color || "#0f172a"}
                    onChange={(e) => handlePropChange("color", e.target.value)}
                    className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* RULED LINES SPECIFIC */}
        {type === "ruled-lines" && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-500 block mb-1">Section Title</label>
              <input
                type="text"
                value={properties.title || ""}
                onChange={(e) => handlePropChange("title", e.target.value)}
                placeholder="e.g. CHIEF COMPLAINTS: or HOPI:"
                className="w-full rounded border border-slate-300 p-2 font-semibold focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Line Count</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={properties.lineCount || 4}
                  onChange={(e) => handlePropChange("lineCount", Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full rounded border border-slate-300 px-2 py-1"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Spacing (mm)</label>
                <input
                  type="number"
                  min={3}
                  max={30}
                  value={properties.lineSpacing || 6}
                  onChange={(e) => handlePropChange("lineSpacing", Math.max(3, parseInt(e.target.value) || 6))}
                  className="w-full rounded border border-slate-300 px-2 py-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Line Style</label>
                <select
                  value={properties.lineStyle || "dotted"}
                  onChange={(e) => handlePropChange("lineStyle", e.target.value)}
                  className="w-full rounded border border-slate-300 px-1.5 py-1 bg-white"
                >
                  <option value="dotted">Dotted</option>
                  <option value="dashed">Dashed</option>
                  <option value="solid">Solid</option>
                </select>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Color</label>
                <input
                  type="color"
                  value={properties.lineColor || "#64748b"}
                  onChange={(e) => handlePropChange("lineColor", e.target.value)}
                  className="h-7 w-full rounded border border-slate-300 cursor-pointer"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Thickness</label>
                <input
                  type="number"
                  step="0.1"
                  value={properties.lineWidth || 1}
                  onChange={(e) => handlePropChange("lineWidth", parseFloat(e.target.value) || 1)}
                  className="w-full rounded border border-slate-300 px-1.5 py-1"
                />
              </div>
            </div>
          </div>
        )}

        {/* IMAGE / SIGNATURE SPECIFIC */}
        {(type === "image" || type === "signature") && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-500 block mb-1">Asset Image</label>
              <button
                type="button"
                onClick={() =>
                  openAssetPicker((asset) => {
                    const img = new window.Image();
                    img.onload = () => {
                      const isUntouchedSquare =
                        Math.abs(dimensions.width - 50) < 0.2 &&
                        Math.abs(dimensions.height - 50) < 0.2;
                      if (isUntouchedSquare && img.naturalWidth > 0 && img.naturalHeight > 0) {
                        const fittedHeight = Math.max(
                          6,
                          Math.round(dimensions.width * (img.naturalHeight / img.naturalWidth) * 10) / 10
                        );
                        applyUpdate({
                          assetId: asset.id,
                          asset: {
                            id: asset.id,
                            name: asset.name,
                            secureUrl: asset.secureUrl,
                          },
                          dimensions: {
                            width: dimensions.width,
                            height: fittedHeight,
                          },
                          properties: {
                            ...properties,
                            url: asset.secureUrl,
                          },
                        });
                      }
                    };
                    img.src = asset.secureUrl;

                    applyUpdate({
                      assetId: asset.id,
                      asset: {
                        id: asset.id,
                        name: asset.name,
                        secureUrl: asset.secureUrl,
                      },
                      properties: {
                        ...properties,
                        url: asset.secureUrl,
                      },
                    });
                  })
                }
                className="w-full flex items-center justify-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <FiImage className="w-3.5 h-3.5" />
                <span>Choose from Asset Library</span>
              </button>
            </div>

            <div>
              <label className="text-slate-500 block mb-1">Image Fit Mode</label>
              <select
                value={properties.fit || "contain"}
                onChange={(e) => handlePropChange("fit", e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs focus:outline-none"
              >
                <option value="contain">Contain (Keep Aspect Ratio)</option>
                <option value="fill">Fill (Stretch to Box)</option>
                <option value="cover">Cover (Crop to Fill)</option>
              </select>
            </div>

            {(selectedComp.asset?.secureUrl || properties.url) && (
              <button
                type="button"
                onClick={() => {
                  const src = selectedComp.asset?.secureUrl || properties.url;
                  if (!src) return;
                  const img = new window.Image();
                  img.onload = () => {
                    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                      const nextH = Math.max(
                        4,
                        Math.round(dimensions.width * (img.naturalHeight / img.naturalWidth) * 10) / 10
                      );
                      applyUpdate({
                        dimensions: {
                          width: dimensions.width,
                          height: nextH,
                        },
                      });
                    }
                  };
                  img.src = src;
                }}
                className="w-full rounded border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Snap Box Height to Image Aspect Ratio
              </button>
            )}

            {selectedComp.asset && (
              <div className="flex items-center gap-2 p-2 bg-slate-50 rounded border border-slate-200">
                <img
                  src={selectedComp.asset.secureUrl}
                  alt={selectedComp.asset.name}
                  className="h-10 w-10 object-contain rounded border bg-white"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-slate-800 truncate">
                    {selectedComp.asset.name}
                  </div>
                  <div className="text-[10px] text-slate-500">ID: {selectedComp.asset.id}</div>
                </div>
              </div>
            )}

            {type === "signature" && (
              <div>
                <label className="text-slate-500 block mb-1">Signature Label</label>
                <input
                  type="text"
                  value={properties.label || "Doctor Signature"}
                  onChange={(e) => handlePropChange("label", e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        {/* RECTANGLE / CIRCLE / GROUP / CARD SPECIFIC FILL */}
        {(type === "rectangle" || type === "circle" || type === "group" || type === "card") && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-500">Fill Color</label>
                  <button
                    type="button"
                    onClick={() => handlePropChange("backgroundColor", "transparent")}
                    className="text-[10px] text-blue-600 hover:underline"
                  >
                    Transparent
                  </button>
                </div>
                <input
                  type="color"
                  value={
                    properties.backgroundColor && properties.backgroundColor !== "transparent"
                      ? properties.backgroundColor
                      : "#ffffff"
                  }
                  onChange={(e) => handlePropChange("backgroundColor", e.target.value)}
                  className="h-7 w-full rounded border border-slate-300 cursor-pointer"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Border Color</label>
                <input
                  type="color"
                  value={properties.borderColor || "#cbd5e1"}
                  onChange={(e) => handlePropChange("borderColor", e.target.value)}
                  className="h-7 w-full rounded border border-slate-300 cursor-pointer"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Border Width (mm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={properties.borderWidth ?? 0.5}
                  onChange={(e) => handlePropChange("borderWidth", parseFloat(e.target.value) || 0)}
                  className="w-full rounded border border-slate-300 px-2 py-1"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Radius (mm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={properties.borderRadius ?? 0}
                  onChange={(e) => handlePropChange("borderRadius", parseFloat(e.target.value) || 0)}
                  className="w-full rounded border border-slate-300 px-2 py-1"
                />
              </div>
            </div>
          </div>
        )}

        {/* LINE SPECIFIC */}
        {type === "line" && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-500 block mb-1">Line Color</label>
              <input
                type="color"
                value={properties.strokeColor || "#94a3b8"}
                onChange={(e) => handlePropChange("strokeColor", e.target.value)}
                className="h-7 w-full rounded border border-slate-300 cursor-pointer"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Line Thickness (mm)</label>
                <input
                  type="number"
                  step="0.2"
                  min="0.2"
                  value={properties.strokeWidth || 0.5}
                  onChange={(e) => handlePropChange("strokeWidth", parseFloat(e.target.value) || 0.5)}
                  className="w-full rounded border border-slate-300 px-2 py-1"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Style</label>
                <select
                  value={properties.strokeStyle || "solid"}
                  onChange={(e) => handlePropChange("strokeStyle", e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 bg-white"
                >
                  <option value="solid">Solid</option>
                  <option value="dashed">Dashed</option>
                  <option value="dotted">Dotted</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* TABLE SPECIFIC */}
        {type === "table" && (() => {
          const rawHeaders = properties.headers || ["Col 1", "Col 2", "Col 3"];
          const rawRows: any[] = properties.rows || [
            ["Cell 1", "Cell 2", "Cell 3"],
            ["Cell 4", "Cell 5", "Cell 6"],
          ];
          const normalizedRows: TableCell[][] = rawRows.map((r: any) =>
            Array.isArray(r) ? r.map(normalizeCell) : Object.values(r || {}).map(normalizeCell)
          );
          const colCount = Math.max(rawHeaders.length, normalizedRows[0]?.length || 1);
          const rowCount = normalizedRows.length;

          const activeCell =
            selectedCellPos &&
            normalizedRows[selectedCellPos.row] &&
            normalizedRows[selectedCellPos.row][selectedCellPos.col]
              ? normalizedRows[selectedCellPos.row][selectedCellPos.col]
              : null;

          const updateCellInTable = (rIdx: number, cIdx: number, updates: Partial<TableCell>) => {
            const nextRows = normalizedRows.map((r, rI) =>
              r.map((c, cI) => (rI === rIdx && cI === cIdx ? { ...c, ...updates } : c))
            );
            handlePropChange("rows", nextRows);
          };

          const handleAddRow = () => {
            const newRow: TableCell[] = Array.from({ length: colCount }).map(() => ({
              type: "text",
              content: "",
              align: "left",
            }));
            handlePropChange("rows", [...normalizedRows, newRow]);
          };

          const handleRemoveRow = () => {
            if (rowCount <= 1) return;
            handlePropChange("rows", normalizedRows.slice(0, -1));
            setSelectedCellPos(null);
          };

          const handleAddCol = () => {
            handlePropChange("headers", [...rawHeaders, `Col ${rawHeaders.length + 1}`]);
            const nextRows = normalizedRows.map((r) => [
              ...r,
              { type: "text" as const, content: "", align: "left" as const },
            ]);
            handlePropChange("rows", nextRows);
          };

          const handleRemoveCol = () => {
            if (colCount <= 1) return;
            handlePropChange("headers", rawHeaders.slice(0, -1));
            const nextRows = normalizedRows.map((r) => r.slice(0, -1));
            handlePropChange("rows", nextRows);
            setSelectedCellPos(null);
          };

          return (
            <div className="space-y-4 text-xs">
              {/* Full Editor Modal Button */}
              <button
                type="button"
                onClick={() => setIsTableModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
              >
                <FiGrid className="w-4 h-4" />
                <span>Open Full Table Editor & Grid</span>
              </button>

              {/* Quick Row / Col Counts */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Rows ({rowCount})</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleRemoveRow}
                      disabled={rowCount <= 1}
                      className="h-6 w-6 rounded border border-slate-300 bg-white font-bold hover:bg-slate-100 disabled:opacity-40"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={handleAddRow}
                      className="h-6 w-6 rounded border border-slate-300 bg-white font-bold hover:bg-slate-100"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Columns ({colCount})</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleRemoveCol}
                      disabled={colCount <= 1}
                      className="h-6 w-6 rounded border border-slate-300 bg-white font-bold hover:bg-slate-100 disabled:opacity-40"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={handleAddCol}
                      className="h-6 w-6 rounded border border-slate-300 bg-white font-bold hover:bg-slate-100"
                    >
                      +
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={properties.showHeader !== false}
                    onChange={(e) => handlePropChange("showHeader", e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span className="text-slate-700 font-medium">Show Header Row</span>
                </label>

                <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-200">
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-0.5">Table Font Size (px)</label>
                    <input
                      type="number"
                      min={6}
                      max={36}
                      value={properties.fontSize ?? 10}
                      onChange={(e) =>
                        handlePropChange("fontSize", Math.max(6, Math.min(36, parseInt(e.target.value, 10) || 10)))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block mb-0.5">Header Size (px)</label>
                    <input
                      type="number"
                      min={6}
                      max={36}
                      value={properties.headerFontSize ?? properties.fontSize ?? 11}
                      onChange={(e) =>
                        handlePropChange("headerFontSize", Math.max(6, Math.min(36, parseInt(e.target.value, 10) || 11)))
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Table Outer Border & Separate Inner Grid Lines */}
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Main Outer Table Border
                  </h4>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-500 block mb-0.5 text-[10px]">Outer Style</label>
                      <select
                        value={properties.borderStyle || "solid"}
                        onChange={(e) => handlePropChange("borderStyle", e.target.value)}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                      >
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                        <option value="double">Double</option>
                        <option value="none">None</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-500 block mb-0.5 text-[10px]">Width (mm)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={properties.borderWidth ?? 0.5}
                        onChange={(e) => handlePropChange("borderWidth", parseFloat(e.target.value) || 0)}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-500 block mb-0.5 text-[10px]">Outer Border Color</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="color"
                          value={properties.borderColor || "#94a3b8"}
                          onChange={(e) => handlePropChange("borderColor", e.target.value)}
                          className="h-6 w-6 rounded border border-slate-300 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={properties.borderColor || "#94a3b8"}
                          onChange={(e) => handlePropChange("borderColor", e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-[10px]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-500 block mb-0.5 text-[10px]">Radius (mm)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={properties.borderRadius ?? 2}
                        onChange={(e) => handlePropChange("borderRadius", parseFloat(e.target.value) || 0)}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                      />
                    </div>
                  </div>

                  {/* Independent Outer Sides + Side Color */}
                  <div className="pt-1 border-t border-slate-200">
                    <label className="text-[10px] font-semibold text-slate-500 block mb-1">
                      Visible Outer Sides &amp; Per-Side Color
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { key: "borderTop", colorKey: "borderTopColor", label: "Top" },
                        { key: "borderRight", colorKey: "borderRightColor", label: "Right" },
                        { key: "borderBottom", colorKey: "borderBottomColor", label: "Bottom" },
                        { key: "borderLeft", colorKey: "borderLeftColor", label: "Left" },
                      ].map((side) => {
                        const isOn = properties[side.key] !== false;
                        return (
                          <div
                            key={side.key}
                            className="flex items-center justify-between rounded border border-slate-200 bg-white px-1.5 py-1"
                          >
                            <label className="flex items-center gap-1 cursor-pointer text-[11px] font-medium text-slate-700">
                              <input
                                type="checkbox"
                                checked={isOn}
                                onChange={(e) => handlePropChange(side.key, e.target.checked)}
                                className="rounded text-blue-600 h-3 w-3"
                              />
                              <span>{side.label}</span>
                            </label>
                            {isOn && (
                              <input
                                type="color"
                                value={properties[side.colorKey] || properties.borderColor || "#94a3b8"}
                                onChange={(e) => handlePropChange(side.colorKey, e.target.value)}
                                className="h-4 w-4 rounded border border-slate-300 cursor-pointer"
                                title={`${side.label} outer border color`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Separate Inner Grid Lines Styling */}
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2.5 space-y-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                    Inner Grid Lines (Independent)
                  </h4>

                  <div className="flex items-center gap-3 text-[11px]">
                    <label className="flex items-center gap-1 cursor-pointer font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={properties.cellBorderHorizontal !== false}
                        onChange={(e) => handlePropChange("cellBorderHorizontal", e.target.checked)}
                        className="rounded text-emerald-600 h-3.5 w-3.5"
                      />
                      <span>Horizontal</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={properties.cellBorderVertical !== false}
                        onChange={(e) => handlePropChange("cellBorderVertical", e.target.checked)}
                        className="rounded text-emerald-600 h-3.5 w-3.5"
                      />
                      <span>Vertical</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-500 block mb-0.5 text-[10px]">Grid Color</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="color"
                          value={properties.gridColor || properties.borderColor || "#cbd5e1"}
                          onChange={(e) => handlePropChange("gridColor", e.target.value)}
                          className="h-6 w-6 rounded border border-slate-300 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={properties.gridColor || properties.borderColor || "#cbd5e1"}
                          onChange={(e) => handlePropChange("gridColor", e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-[10px]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-500 block mb-0.5 text-[10px]">Grid Style</label>
                      <select
                        value={properties.gridStyle || properties.borderStyle || "solid"}
                        onChange={(e) => handlePropChange("gridStyle", e.target.value)}
                        className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                      >
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                        <option value="none">None</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Cell Inspector */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-blue-900">
                    Cell Inspector
                  </h4>
                  <span className="text-[10px] text-blue-600 font-medium">
                    {selectedCellPos ? `Row ${selectedCellPos.row + 1}, Col ${selectedCellPos.col + 1}` : "Click cell below"}
                  </span>
                </div>

                {/* Mini Clickable Matrix */}
                <div className="overflow-x-auto bg-white p-2 rounded border border-blue-200">
                  <div className="text-[10px] text-slate-400 mb-1">Click a cell to edit:</div>
                  <div
                    className="grid gap-1"
                    style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
                  >
                    {normalizedRows.map((r, rIdx) =>
                      r.map((c, cIdx) => {
                        const isSelected =
                          selectedCellPos?.row === rIdx && selectedCellPos?.col === cIdx;
                        return (
                          <button
                            key={`m-${rIdx}-${cIdx}`}
                            type="button"
                            onClick={() => setSelectedCellPos({ row: rIdx, col: cIdx })}
                            className={`h-7 truncate rounded text-[10px] px-1 border transition-all ${
                              isSelected
                                ? "bg-blue-600 text-white font-bold border-blue-700 shadow-xs"
                                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                            }`}
                            title={`Row ${rIdx + 1}, Col ${cIdx + 1}: ${c.content || (c.type === "image" ? "[Image]" : "")}`}
                          >
                            {c.type === "image" ? (
                              <FiImage className="w-3 h-3 mx-auto" />
                            ) : c.content ? (
                              c.content.slice(0, 5)
                            ) : (
                              "—"
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Selected Cell Content Editor */}
                {selectedCellPos && activeCell && (
                  <div className="space-y-2.5 pt-1">
                    {/* Switch: Text vs Image */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                            type: "text",
                          })
                        }
                        className={`rounded py-1 text-xs font-semibold border ${
                          activeCell.type !== "image"
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        Text
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                            type: "image",
                          })
                        }
                        className={`rounded py-1 text-xs font-semibold border ${
                          activeCell.type === "image"
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        Image
                      </button>
                    </div>

                    {activeCell.type !== "image" ? (
                      <div className="space-y-2">
                        <div>
                          <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                            Cell Text
                          </label>
                          <textarea
                            rows={2}
                            value={activeCell.content || ""}
                            onChange={(e) =>
                              updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                content: e.target.value,
                              })
                            }
                            placeholder="Enter text..."
                            className="w-full rounded border border-slate-300 p-1.5 text-xs bg-white focus:outline-none focus:border-blue-500"
                          />
                        </div>

                        {/* Token inserter */}
                        <div>
                          <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                            Insert Patient / Dynamic Token
                          </label>
                          <TokenPicker
                            mode="insert"
                            compact
                            buttonLabel="+ Search & Insert Token"
                            showManageButton
                            onSelect={(key) => {
                              const cur = activeCell.content || "";
                              updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                content: cur ? `${cur} {{ ${key} }}` : `{{ ${key} }}`,
                              });
                            }}
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <div>
                            <label className="text-[10px] text-slate-500 block mb-0.5">Align</label>
                            <select
                              value={activeCell.align || "left"}
                              onChange={(e) =>
                                updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                  align: e.target.value as any,
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-1 py-1 text-xs"
                            >
                              <option value="left">Left</option>
                              <option value="center">Center</option>
                              <option value="right">Right</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 block mb-0.5">Weight</label>
                            <select
                              value={activeCell.fontWeight || "normal"}
                              onChange={(e) =>
                                updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                  fontWeight: e.target.value as any,
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-1 py-1 text-xs"
                            >
                              <option value="normal">Normal</option>
                              <option value="bold">Bold</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-500 block mb-0.5">Font (px)</label>
                            <input
                              type="number"
                              min={6}
                              max={36}
                              value={activeCell.fontSize ?? ""}
                              placeholder={String(properties.fontSize ?? 10)}
                              onChange={(e) => {
                                const raw = e.target.value.trim();
                                updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                  fontSize: raw ? Math.max(6, Math.min(36, parseInt(raw, 10) || 10)) : undefined,
                                });
                              }}
                              className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Image cell */
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            openAssetPicker((asset) => {
                              updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                imageUrl: asset.secureUrl,
                                assetId: asset.id,
                              });
                            })
                          }
                          className="w-full flex items-center justify-center gap-1.5 rounded bg-blue-50 border border-blue-200 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                        >
                          <FiImage className="w-3.5 h-3.5" />
                          <span>Pick Image from Library</span>
                        </button>

                        {activeCell.imageUrl && (
                          <div className="flex flex-col items-center p-2 bg-white rounded border border-slate-200">
                            <img
                              src={activeCell.imageUrl}
                              alt="Cell img"
                              className="h-12 object-contain"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                  imageUrl: "",
                                  assetId: undefined,
                                })
                              }
                              className="text-[10px] text-red-600 hover:underline mt-1"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      <div>
                        <label className="block text-slate-500 text-[10px] mb-1">Or Direct Image URL</label>
                        <input
                          type="text"
                          value={activeCell.imageUrl || ""}
                          onChange={(e) =>
                            updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                              type: "image",
                              imageUrl: e.target.value,
                            })
                          }
                          placeholder="https://..."
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {/* 4-Side Cell Padding */}
                  <div className="pt-2 border-t border-slate-200 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-600 block">
                      Cell Padding (mm) — Any Side
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { key: "paddingTop", label: "Top" },
                          { key: "paddingRight", label: "Right" },
                          { key: "paddingBottom", label: "Bottom" },
                          { key: "paddingLeft", label: "Left" },
                        ] as const
                      ).map((side) => (
                        <div key={side.key}>
                          <span className="block text-[9px] text-slate-400">{side.label}</span>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={activeCell[side.key] ?? ""}
                            placeholder={String(properties.cellPadding ?? 1.5)}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                [side.key]: raw === "" ? undefined : Math.max(0, parseFloat(raw) || 0),
                              });
                            }}
                            className="w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

        {/* Interactive Table Editor Modal */}
        {type === "table" && (
          <TableEditorModal
            isOpen={isTableModalOpen}
            onClose={() => setIsTableModalOpen(false)}
            properties={properties}
            onSave={(updatedProps) =>
              applyUpdate({
                properties: { ...properties, ...updatedProps },
              })
            }
          />
        )}
    </aside>
  );
}
