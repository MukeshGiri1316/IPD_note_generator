"use client";

import React, { useMemo, useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { SUPPORTED_DATA_FIELDS, TableCell, TemplateComponentData } from "@/types/template-builder";
import TableEditorModal from "./TableEditorModal";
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
} from "react-icons/fi";

function normalizeCell(cell: any): TableCell {
  if (typeof cell === "string") {
    return { type: "text", content: cell, align: "left" };
  }
  if (cell && typeof cell === "object") {
    return {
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

  const {
    pages,
    currentPageIndex,
    selectedComponentId,
    selectComponent,
    updateComponent,
    deleteComponent,
    duplicateComponent,
    bringForward,
    sendBackward,
    openAssetPicker,
    setTemplateMeta,
    name,
    category,
    description,
    placeholders,
    setIsPlaceholderModalOpen,
    setIsSaveComponentModalOpen,
  } = useTemplateBuilderStore();

  const groupedFields = useMemo(() => {
    const acc = SUPPORTED_DATA_FIELDS.reduce((res, field) => {
      res[field.category] = res[field.category] || [];
      res[field.category].push(field);
      return res;
    }, {} as Record<string, { key: string; label: string; category: string }[]>);

    if (placeholders && placeholders.length > 0) {
      acc["Custom Dynamic Placeholders"] = placeholders.map((p) => ({
        key: p.key,
        label: p.label || p.key,
        category: "Custom Dynamic Placeholders",
      }));
    }
    return acc;
  }, [placeholders]);

  const currentPage = pages[currentPageIndex];
  const selectedComp = currentPage?.components.find((c: TemplateComponentData) => c.id === selectedComponentId);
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
      <aside className="w-12 border-l border-slate-200 bg-white flex flex-col items-center py-4 h-[calc(100vh-64px)] select-none">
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

  // If no component is selected, show Template & Page general settings + List of Page Components
  if (!selectedComp) {
    return (
      <aside className="w-80 border-l border-slate-200 bg-white p-4 h-[calc(100vh-64px)] overflow-y-auto select-none space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Template & Page Properties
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
              rows={3}
              value={description}
              onChange={(e) => setTemplateMeta({ description: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              placeholder="Template description..."
            />
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-700 mb-2">
              Page {currentPageIndex + 1} Settings
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 p-2 rounded border border-slate-200">
                <span className="text-slate-500 block">Page Size:</span>
                <span className="font-semibold text-slate-800">
                  A4 (210 × 297 mm)
                </span>
              </div>
              <div className="bg-slate-50 p-2 rounded border border-slate-200">
                <span className="text-slate-500 block">Components:</span>
                <span className="font-semibold text-slate-800">
                  {currentPage?.components.length || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Page Components list with edit and delete */}
          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-slate-700">
                Page Components ({currentPage?.components.length || 0})
              </h3>
              <span className="text-[10px] text-slate-400">Click to edit</span>
            </div>

            {(!currentPage?.components || currentPage.components.length === 0) ? (
              <p className="text-[11px] text-slate-400 italic py-2">
                No components on this page yet. Drag or insert elements from the left panel.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
                {currentPage.components.map((comp: TemplateComponentData, idx: number) => {
                  const typeIcons: Record<string, React.ReactNode> = {
                    text: <FiType className="w-3.5 h-3.5 text-blue-600" />,
                    table: <FiGrid className="w-3.5 h-3.5 text-purple-600" />,
                    image: <FiImage className="w-3.5 h-3.5 text-pink-600" />,
                    line: <FiMinus className="w-3.5 h-3.5 text-slate-600" />,
                    shape: <FiSquare className="w-3.5 h-3.5 text-amber-600" />,
                    rectangle: <FiSquare className="w-3.5 h-3.5 text-amber-600" />,
                    circle: <FiSquare className="w-3.5 h-3.5 text-emerald-600" />,
                    signature: <FiPenTool className="w-3.5 h-3.5 text-slate-700" />,
                    composite: <FiLayers className="w-3.5 h-3.5 text-teal-600" />,
                  };
                  const icon = typeIcons[comp.type] || <FiType className="w-3.5 h-3.5 text-slate-500" />;

                  return (
                    <div
                      key={comp.id || idx}
                      className="group flex items-center justify-between p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 transition-all text-xs"
                    >
                      <div
                        className="flex-1 min-w-0 cursor-pointer pr-2"
                        onClick={() => selectComponent(comp.id)}
                        title="Click to edit component"
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex-shrink-0">{icon}</span>
                          <span className="font-medium text-slate-700 group-hover:text-blue-700 truncate block">
                            {comp.name || `${comp.type} #${idx + 1}`}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                          <span>{Math.round(comp.position.x)}, {Math.round(comp.position.y)} mm</span>
                          <span>•</span>
                          <span>{Math.round(comp.dimensions.width)}×{Math.round(comp.dimensions.height)} mm</span>
                          {comp.dataBinding?.isDynamic && (
                            <span className="ml-1 text-[9px] bg-amber-100 text-amber-700 px-1 rounded font-semibold">
                              Dynamic
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => selectComponent(comp.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-blue-600 hover:bg-white transition-colors"
                          title="Edit Properties"
                        >
                          <FiEdit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateComponent(comp.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-indigo-600 hover:bg-white transition-colors"
                          title="Duplicate"
                        >
                          <FiCopy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteComponent(comp.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-white transition-colors"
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

          <div className="rounded-lg bg-blue-50 p-3 text-xs text-blue-700 border border-blue-200 flex items-start gap-2">
            <FiInfo className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>Select any component on the canvas or from the list above to inspect and edit its properties.</span>
          </div>
        </div>
      </aside>
    );
  }

  // Component is selected: show full inspector
  const { type, position, dimensions, properties = {} } = selectedComp;
  const dataBinding = selectedComp.dataBinding || { isDynamic: false, field: "", fallback: "" };

  const handlePropChange = (key: string, val: any) => {
    updateComponent(selectedComp.id, {
      properties: { ...properties, [key]: val },
    });
  };

  const handleBindingChange = (key: string, val: any) => {
    updateComponent(selectedComp.id, {
      dataBinding: { ...dataBinding, [key]: val },
    });
  };

  return (
    <aside className="w-80 border-l border-slate-200 bg-white p-4 h-[calc(100vh-64px)] overflow-y-auto select-none space-y-5">
      {/* Top back button and collapse button */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <button
          type="button"
          onClick={() => selectComponent(null)}
          className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium py-1 px-1.5 rounded hover:bg-blue-50 transition-colors"
          title="Return to Page Components list"
        >
          <FiArrowLeft className="w-3.5 h-3.5" />
          <span>All Page Components</span>
        </button>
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
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <span className="inline-block rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
            {type}
          </span>
          <h2 className="text-xs font-bold text-slate-800 mt-1">
            {selectedComp.name || `${type} component`}
          </h2>
        </div>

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
      </div>

      {/* 1. Geometry (Position & Dimensions in mm) */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Position & Size (mm)
        </h3>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="text-slate-500 block mb-0.5">X Position</label>
            <div className="flex items-center rounded border border-slate-300 px-2 py-1">
              <input
                type="number"
                step="1"
                value={Math.round(position.x)}
                onChange={(e) =>
                  updateComponent(selectedComp.id, {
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
                step="1"
                value={Math.round(position.y)}
                onChange={(e) =>
                  updateComponent(selectedComp.id, {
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
                step="1"
                value={Math.round(dimensions.width)}
                onChange={(e) =>
                  updateComponent(selectedComp.id, {
                    dimensions: { ...dimensions, width: parseFloat(e.target.value) || 10 },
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
                step="1"
                value={Math.round(dimensions.height)}
                onChange={(e) =>
                  updateComponent(selectedComp.id, {
                    dimensions: { ...dimensions, height: parseFloat(e.target.value) || 10 },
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
                updateComponent(selectedComp.id, {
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

      {/* 2. Layer & Order Controls */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Layer Order
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => bringForward(selectedComp.id)}
            className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Bring Forward
          </button>
          <button
            onClick={() => sendBackward(selectedComp.id)}
            className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Send Backward
          </button>
        </div>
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
              <select
                value={dataBinding.field || ""}
                onChange={(e) => handleBindingChange("field", e.target.value)}
                className="w-full rounded border border-blue-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="">-- Select Field --</option>
                {Object.entries(groupedFields).map(([cat, fields]) => (
                  <optgroup key={cat} label={cat}>
                    {fields.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label} ({f.key})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-slate-500">
                  Defined placeholders: {placeholders.length}
                </span>
                <button
                  type="button"
                  onClick={() => setIsPlaceholderModalOpen(true)}
                  className="text-[10px] font-bold text-blue-600 hover:text-blue-800 hover:underline"
                >
                  + Manage Dynamic Fields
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

      {/* Universal Border Controls (For All Elements) */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={
                properties.showBorder !== false &&
                properties.borderStyle !== "none" &&
                (properties.borderWidth ?? (type === "rectangle" || type === "table" ? 1 : 0)) > 0
              }
              onChange={(e) => {
                const show = e.target.checked;
                if (show) {
                  updateComponent(selectedComp.id, {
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
                  updateComponent(selectedComp.id, {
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
            (properties.borderWidth ?? (type === "rectangle" || type === "table" ? 1 : 0)) > 0
              ? "Visible"
              : "No Border"}
          </span>
        </div>

        {properties.showBorder !== false &&
          properties.borderStyle !== "none" &&
          (properties.borderWidth ?? (type === "rectangle" || type === "table" ? 1 : 0)) > 0 && (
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

      {/* 4. Type-Specific Style Inspector */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Styling & Content
        </h3>

        {/* TEXT SPECIFIC */}
        {type === "text" && (
          <div className="space-y-3 text-xs">
            {!dataBinding.isDynamic && (
              <div>
                <label className="text-slate-500 block mb-1">Static Text Content</label>
                <textarea
                  rows={3}
                  value={properties.content || ""}
                  onChange={(e) => handlePropChange("content", e.target.value)}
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
                <select
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const cur = properties.content || "";
                    handlePropChange("content", cur ? `${cur} {{ ${e.target.value} }}` : `{{ ${e.target.value} }}`);
                    e.target.value = "";
                  }}
                  className="w-full rounded border border-blue-200 bg-white px-2 py-1 text-[11px]"
                >
                  <option value="">-- Choose Token to Embed --</option>
                  {Object.entries(groupedFields).map(([cat, fields]) => (
                    <optgroup key={cat} label={cat}>
                      {fields.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label} ({f.key})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-slate-500 block mb-1">Font Family</label>
              <select
                value={properties.fontFamily || "Inter, sans-serif"}
                onChange={(e) => handlePropChange("fontFamily", e.target.value)}
                className="w-full rounded border border-slate-300 px-2 py-1 bg-white focus:outline-none"
              >
                <option value="Inter, sans-serif">Inter (Modern Clean Sans)</option>
                <option value="Arial, sans-serif">Arial (Standard Sans)</option>
                <option value="'Times New Roman', serif">Times New Roman (Formal Serif)</option>
                <option value="'Courier New', monospace">Courier New (Monospace)</option>
                <option value="Georgia, serif">Georgia (Editorial Serif)</option>
                <option value="'Kalam', cursive, sans-serif">Kalam (Real Handwriting / Pen)</option>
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
                    updateComponent(selectedComp.id, {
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

        {/* RECTANGLE SPECIFIC */}
        {type === "rectangle" && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-500 block mb-1">Fill Color</label>
                <input
                  type="color"
                  value={properties.backgroundColor || "#f8fafc"}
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
                <label className="text-slate-500 block mb-1">Border Width</label>
                <input
                  type="number"
                  value={properties.borderWidth ?? 1}
                  onChange={(e) => handlePropChange("borderWidth", parseInt(e.target.value) || 0)}
                  className="w-full rounded border border-slate-300 px-2 py-1"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Radius (px)</label>
                <input
                  type="number"
                  value={properties.borderRadius ?? 0}
                  onChange={(e) => handlePropChange("borderRadius", parseInt(e.target.value) || 0)}
                  className="w-full rounded border border-slate-300 px-2 py-1"
                />
              </div>
            </div>
            <div>
              <label className="text-slate-500 block mb-1">Border Style</label>
              <select
                value={properties.borderStyle || "solid"}
                onChange={(e) => handlePropChange("borderStyle", e.target.value)}
                className="w-full rounded border border-slate-300 px-2 py-1 bg-white"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="none">None</option>
              </select>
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
                <label className="text-slate-500 block mb-1">Line Thickness</label>
                <input
                  type="number"
                  value={properties.strokeWidth || 1}
                  onChange={(e) => handlePropChange("strokeWidth", parseInt(e.target.value) || 1)}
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
              </div>

              {/* Table Borders & Corners */}
              <div className="space-y-2.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Border & Styling
                </h4>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-500 block mb-0.5">Border Style</label>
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
                    <label className="text-slate-500 block mb-0.5">Width (mm)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={properties.borderWidth ?? 0.5}
                      onChange={(e) => handlePropChange("borderWidth", parseFloat(e.target.value) || 0)}
                      className="w-full rounded border border-slate-300 px-2 py-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-500 block mb-0.5">Border Color</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={properties.borderColor || "#94a3b8"}
                        onChange={(e) => handlePropChange("borderColor", e.target.value)}
                        className="h-7 w-7 rounded border border-slate-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={properties.borderColor || "#94a3b8"}
                        onChange={(e) => handlePropChange("borderColor", e.target.value)}
                        className="w-full rounded border border-slate-300 px-1 py-1 text-[11px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-500 block mb-0.5">Radius (mm)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={properties.borderRadius ?? 2}
                      onChange={(e) => handlePropChange("borderRadius", parseFloat(e.target.value) || 0)}
                      className="w-full rounded border border-slate-300 px-2 py-1"
                    />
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
                            {c.type === "image" ? "🖼️" : c.content ? c.content.slice(0, 5) : "—"}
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
                            Insert Patient Token
                          </label>
                          <select
                            onChange={(e) => {
                              if (!e.target.value) return;
                              const cur = activeCell.content || "";
                              updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                content: cur ? `${cur} {{ ${e.target.value} }}` : `{{ ${e.target.value} }}`,
                              });
                              e.target.value = "";
                            }}
                            className="w-full rounded border border-blue-200 bg-white px-2 py-1 text-[11px]"
                          >
                            <option value="">-- Choose Data Token --</option>
                            <option value="patient.name">Patient Name</option>
                            <option value="admission.ipdNumber">IPD Number</option>
                            <option value="patient.age">Age</option>
                            <option value="patient.gender">Gender</option>
                            <option value="admission.admissionDate">Admission Date</option>
                            <option value="clinical.primaryDiagnosis">Primary Diagnosis</option>
                            <option value="vitals.bp">Blood Pressure</option>
                            <option value="vitals.pulse">Pulse Rate</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-500 block mb-0.5">Align</label>
                            <select
                              value={activeCell.align || "left"}
                              onChange={(e) =>
                                updateCellInTable(selectedCellPos.row, selectedCellPos.col, {
                                  align: e.target.value as any,
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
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
                              className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                            >
                              <option value="normal">Normal</option>
                              <option value="bold">Bold</option>
                            </select>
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
                      </div>
                    )}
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
            updateComponent(selectedComp.id, {
              properties: { ...properties, ...updatedProps },
            })
          }
        />
      )}
    </aside>
  );
}
