"use client";

import React, { useState, useEffect } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import {
  FiType,
  FiUnderline,
  FiCheckSquare,
  FiAlignLeft,
  FiGrid,
  FiImage,
  FiPenTool,
  FiSquare,
  FiCircle,
  FiMinus,
  FiLayers,
  FiBox,
  FiPlus,
  FiChevronDown,
  FiChevronRight,
  FiChevronLeft,
  FiX,
} from "react-icons/fi";

interface ComponentPaletteItem {
  type: string;
  label: string;
  icon: React.ReactNode;
  desc: string;
  initialProps?: Record<string, any>;
}

const PRIMARY_ELEMENTS: ComponentPaletteItem[] = [
  {
    type: "text",
    label: "Text Block",
    icon: <FiType className="w-4 h-4 text-blue-600" />,
    desc: "Single or multi-line text",
  },
  {
    type: "text",
    label: "Dotted Fill Field",
    icon: <FiUnderline className="w-4 h-4 text-indigo-600" />,
    desc: "Label with dotted line (e.g. Pt Name: .....)",
    initialProps: {
      name: "Dotted Field",
      dimensions: { width: 85, height: 8 },
      properties: {
        content: "Pt. Name:",
        hasDottedLine: true,
        fontSize: 9.5,
        fontWeight: "bold",
        color: "#0f172a",
        showBorder: false,
        borderStyle: "none",
        borderWidth: 0,
      },
      dataBinding: { isDynamic: true, field: "patient.name", fallback: "" },
    },
  },
  {
    type: "checkbox",
    label: "Checkbox / Option",
    icon: <FiCheckSquare className="w-4 h-4 text-emerald-600" />,
    desc: "Interactive checkbox or radio pill",
    initialProps: {
      name: "Checkbox Option",
      dimensions: { width: 45, height: 7 },
      properties: {
        label: "Blood Transfusion",
        checked: false,
        boxStyle: "square",
        fontSize: 8.5,
        color: "#0f172a",
        showBorder: false,
        borderStyle: "none",
        borderWidth: 0,
      },
    },
  },
  {
    type: "ruled-lines",
    label: "Ruled Writing Lines",
    icon: <FiAlignLeft className="w-4 h-4 text-amber-600" />,
    desc: "Section title with dotted ruled notebook lines",
    initialProps: {
      name: "Ruled Writing Section",
      dimensions: { width: 190, height: 28 },
      properties: {
        title: "Chief Complaints:",
        lineCount: 4,
        lineSpacing: 6,
        lineStyle: "dotted",
        lineColor: "#64748b",
        lineWidth: 0.4,
        titleFontSize: 9.5,
        showBorder: false,
        borderStyle: "none",
        borderWidth: 0,
      },
    },
  },
  {
    type: "table",
    label: "Data Table / Grid",
    icon: <FiGrid className="w-4 h-4 text-purple-600" />,
    desc: "Editable table with custom cells & borders",
    initialProps: {
      properties: {
        showBorder: true,
        borderStyle: "solid",
        borderWidth: 0.4,
        borderColor: "#cbd5e1",
      },
    },
  },
  {
    type: "image",
    label: "Image / Logo",
    icon: <FiImage className="w-4 h-4 text-pink-600" />,
    desc: "Hospital or NABH accreditation logo",
    initialProps: {
      properties: {
        showBorder: false,
        borderStyle: "none",
        borderWidth: 0,
      },
    },
  },
  {
    type: "signature",
    label: "Doctor Signature",
    icon: <FiPenTool className="w-4 h-4 text-slate-700" />,
    desc: "Consultant / Doctor signature box",
    initialProps: {
      properties: {
        showBorder: false,
        borderStyle: "none",
        borderWidth: 0,
      },
    },
  },
];

const SHAPE_ELEMENTS: ComponentPaletteItem[] = [
  {
    type: "rectangle",
    label: "Card / Section Box",
    icon: <FiSquare className="w-4 h-4 text-blue-600" />,
    desc: "A4 section container with border & fill",
    initialProps: {
      name: "Section Container",
      dimensions: { width: 190, height: 40 },
      properties: {
        backgroundColor: "transparent",
        showBorder: true,
        borderColor: "#cbd5e1",
        borderWidth: 0.5,
        borderStyle: "solid",
        borderRadius: 2,
      },
    },
  },
  {
    type: "rectangle",
    label: "Square Box",
    icon: <FiSquare className="w-4 h-4 text-slate-700" />,
    desc: "Square border block (1:1 aspect)",
    initialProps: {
      name: "Square Box",
      dimensions: { width: 35, height: 35 },
      properties: {
        backgroundColor: "transparent",
        showBorder: true,
        borderColor: "#0f172a",
        borderWidth: 0.5,
        borderStyle: "solid",
        borderRadius: 0,
      },
    },
  },
  {
    type: "circle",
    label: "Circle / Stamp Seal",
    icon: <FiCircle className="w-4 h-4 text-emerald-600" />,
    desc: "Circular seal, badge or NABH stamp",
    initialProps: {
      name: "Circular Badge",
      dimensions: { width: 28, height: 28 },
      properties: {
        backgroundColor: "transparent",
        showBorder: true,
        borderColor: "#0f172a",
        borderWidth: 0.5,
        borderStyle: "solid",
      },
    },
  },
  {
    type: "line",
    label: "Horizontal Divider",
    icon: <FiMinus className="w-4 h-4 text-slate-600" />,
    desc: "Clean solid dividing line",
    initialProps: {
      name: "Solid Divider",
      dimensions: { width: 190, height: 3 },
      properties: {
        strokeColor: "#94a3b8",
        strokeWidth: 0.5,
        strokeStyle: "solid",
      },
    },
  },
  {
    type: "line",
    label: "Dotted Separator Line",
    icon: <FiMinus className="w-4 h-4 text-amber-600 stroke-dasharray-2" />,
    desc: "Dotted divider line for form sections",
    initialProps: {
      name: "Dotted Line",
      dimensions: { width: 190, height: 3 },
      properties: {
        strokeColor: "#94a3b8",
        strokeWidth: 0.5,
        strokeStyle: "dotted",
      },
    },
  },
  {
    type: "line",
    label: "Dashed Divider Line",
    icon: <FiMinus className="w-4 h-4 text-indigo-600 stroke-dasharray-4" />,
    desc: "Dashed partition or cut-off line",
    initialProps: {
      name: "Dashed Divider",
      dimensions: { width: 190, height: 3 },
      properties: {
        strokeColor: "#94a3b8",
        strokeWidth: 0.5,
        strokeStyle: "dashed",
      },
    },
  },
];

const QUICK_DYNAMIC_FIELDS = [
  { label: "Patient Name", field: "patient.name", fallback: "Mr. Patient Name" },
  { label: "IPD Number", field: "admission.ipdNumber", fallback: "IPD-XXXXX" },
  { label: "Age / Gender", field: "patient.ageGender", fallback: "45 Y / Male" },
  { label: "Admission Date", field: "admission.admissionDate", fallback: "DD/MM/YYYY" },
  { label: "Consultant", field: "admission.consultant", fallback: "Dr. Consultant, MD" },
  { label: "Primary Diagnosis", field: "clinical.primaryDiagnosis", fallback: "Acute Diagnosis" },
];

export default function EditorSidebar() {
  const { addComponent, addCompositeComponent, isSaveComponentModalOpen } = useTemplateBuilderStore();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<"elements" | "hospital_blocks">("elements");
  const [isShapesOpen, setIsShapesOpen] = useState(true);
  const [savedBlocks, setSavedBlocks] = useState<any[]>([]);
  const [builtinBlocks, setBuiltinBlocks] = useState<any[]>([]);
  const [selectedBlockCat, setSelectedBlockCat] = useState<string>("all");
  const [loadingBlocks, setLoadingBlocks] = useState(false);

  const fetchBlocks = async () => {
    try {
      setLoadingBlocks(true);
      const res = await fetch("/api/admin/saved-components");
      if (res.ok) {
        const data = await res.json();
        setBuiltinBlocks(data.builtinComponents || []);
        setSavedBlocks(data.savedComponents || []);
      }
    } catch (err) {
      console.error("Failed to fetch saved components:", err);
    } finally {
      setLoadingBlocks(false);
    }
  };

  useEffect(() => {
    if (!isSaveComponentModalOpen) {
      fetchBlocks();
    }
  }, [activeTab, isSaveComponentModalOpen]);

  const normalizeCat = (cat: string) => {
    const c = (cat || "").toLowerCase().trim();
    if (c.includes("header") || c.includes("banner")) return "headers";
    if (c.includes("demographic") || c.includes("patient") || c.includes("pt") || c.includes("info")) return "patient_info";
    if (c.includes("vital") || c.includes("exam") || c.includes("finding")) return "vitals";
    if (c.includes("check") || c.includes("allergy") || c.includes("habitus") || c.includes("matrix") || c.includes("option")) return "checklists";
    if (c.includes("line") || c.includes("ruled") || c.includes("note") || c.includes("hopi") || c.includes("complaint") || c.includes("history")) return "lined_sections";
    if (c.includes("footer") || c.includes("accredit") || c.includes("rev")) return "footers";
    if (c.includes("table") || c.includes("grid")) return "tables";
    return "custom";
  };

  const handleAddQuickField = (field: string, fallback: string) => {
    addComponent("text", {
      name: `Field: ${field}`,
      dimensions: { width: 75, height: 8 },
      properties: {
        fontSize: 10,
        fontWeight: "normal",
        color: "#0f172a",
        content: `{{ ${field} }}`,
        hasDottedLine: true,
        showBorder: false,
        borderStyle: "none",
        borderWidth: 0,
      },
      dataBinding: {
        isDynamic: true,
        field,
        fallback,
      },
    });
  };

  const handleDeleteSavedBlock = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this saved component from your library?")) return;
    try {
      const res = await fetch(`/api/admin/saved-components/${id}`, { method: "DELETE" });
      if (res.ok) {
        setSavedBlocks((prev) => prev.filter((b) => b.id !== id));
      }
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const allBlocks = [...builtinBlocks, ...savedBlocks];
  const filteredBlocks = selectedBlockCat === "all"
    ? allBlocks
    : allBlocks.filter((b) => {
        if (selectedBlockCat === "custom") {
          return !b.isBuiltin || normalizeCat(b.category) === "custom";
        }
        return normalizeCat(b.category) === selectedBlockCat || b.category === selectedBlockCat;
      });

  // Collapsed Sidebar View
  if (isCollapsed) {
    return (
      <aside className="w-12 border-r border-slate-200 bg-white flex flex-col items-center py-3 h-[calc(100vh-64px)] select-none transition-all duration-200 z-10 shadow-xs">
        <button
          onClick={() => setIsCollapsed(false)}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors mb-4"
          title="Expand Sidebar"
        >
          <FiChevronRight className="w-4 h-4" />
        </button>

        <div className="flex flex-col gap-3">
          <button
            onClick={() => {
              setIsCollapsed(false);
              setActiveTab("elements");
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
            title="Primitives & Content Elements"
          >
            <FiBox className="w-4 h-4 text-blue-600" />
          </button>
          <button
            onClick={() => {
              setIsCollapsed(false);
              setActiveTab("elements");
              setIsShapesOpen(true);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
            title="Insert Shapes"
          >
            <FiSquare className="w-4 h-4 text-emerald-600" />
          </button>
          <button
            onClick={() => {
              setIsCollapsed(false);
              setActiveTab("hospital_blocks");
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
            title="Hospital Blocks"
          >
            <FiLayers className="w-4 h-4 text-purple-600" />
          </button>
        </div>
      </aside>
    );
  }

  // Expanded Full Sidebar View
  return (
    <aside className="w-72 border-r border-slate-200 bg-white flex flex-col h-[calc(100vh-64px)] select-none transition-all duration-200">
      {/* Top Bar with Tabs and Collapse Button */}
      <div className="flex items-center border-b border-slate-200 bg-slate-50 p-1.5 gap-1">
        <button
          onClick={() => setActiveTab("elements")}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "elements"
              ? "bg-white text-blue-700 shadow-xs border border-slate-200"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FiBox className="w-3.5 h-3.5" />
          <span>Elements</span>
        </button>

        <button
          onClick={() => setActiveTab("hospital_blocks")}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 ${
            activeTab === "hospital_blocks"
              ? "bg-white text-blue-700 shadow-xs border border-slate-200"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FiLayers className="w-3.5 h-3.5" />
          <span>Hospital Blocks</span>
        </button>

        <button
          onClick={() => setIsCollapsed(true)}
          className="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors text-xs"
          title="Collapse Sidebar"
        >
          <FiChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Tab 1: Elements (Primitives & Insert Shapes) */}
      {activeTab === "elements" ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Section A: Standard Content Primitives */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
              Form Content Elements
            </div>
            <div className="space-y-1.5">
              {PRIMARY_ELEMENTS.map((item) => (
                <button
                  key={`${item.type}-${item.label}`}
                  onClick={() => addComponent(item.type, item.initialProps)}
                  className="w-full flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition-all text-left group bg-white shadow-2xs"
                >
                  <span className="text-base flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 group-hover:bg-blue-100 transition-colors shrink-0">
                    {item.icon}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-slate-800 group-hover:text-blue-700 truncate">
                      {item.label}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{item.desc}</div>
                  </div>
                  <span className="text-slate-400 group-hover:text-blue-600 font-bold text-xs">+</span>
                </button>
              ))}
            </div>
          </div>

          {/* Section B: Insert Shapes (Dedicated Group) */}
          <div className="pt-2 border-t border-slate-100">
            <button
              onClick={() => setIsShapesOpen(!isShapesOpen)}
              className="w-full flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1 py-1 hover:text-slate-800"
            >
              <span className="flex items-center gap-1.5">
                <FiSquare className="w-3.5 h-3.5 text-slate-600" />
                <span>Insert Shapes & Dividers</span>
              </span>
              <span>{isShapesOpen ? <FiChevronDown className="w-3 h-3" /> : <FiChevronRight className="w-3 h-3" />}</span>
            </button>

            {isShapesOpen && (
              <div className="mt-1.5 space-y-1.5">
                {SHAPE_ELEMENTS.map((item) => (
                  <button
                    key={`${item.type}-${item.label}`}
                    onClick={() => addComponent(item.type, item.initialProps)}
                    className="w-full flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition-all text-left group bg-white shadow-2xs"
                  >
                    <span className="text-base flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 group-hover:bg-blue-100 transition-colors shrink-0">
                      {item.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-slate-800 group-hover:text-blue-700 truncate">
                        {item.label}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{item.desc}</div>
                    </div>
                    <span className="text-slate-400 group-hover:text-blue-600 font-bold text-xs">+</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Section C: Quick Dotted Patient Tokens */}
          <div className="pt-2 border-t border-slate-100">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-2">
              Quick Dotted Demographics
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_DYNAMIC_FIELDS.map((q) => (
                <button
                  key={q.field}
                  onClick={() => handleAddQuickField(q.field, q.fallback)}
                  className="rounded border border-slate-200 bg-slate-50 p-2 text-left hover:bg-blue-50 hover:border-blue-300 transition-colors"
                  title={`Add ${q.label} with dotted underline`}
                >
                  <div className="text-[11px] font-medium text-slate-700 truncate">{q.label}</div>
                  <div className="text-[9px] text-blue-600 font-mono truncate">{q.field}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Tab 2: Hospital Blocks & Saved Reusable Components */
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Category Filter Pills */}
          <div className="p-2 border-b border-slate-100 flex gap-1 overflow-x-auto text-[11px] bg-white scrollbar-none">
            {[
              { id: "all", label: "All" },
              { id: "headers", label: "Headers" },
              { id: "patient_info", label: "Demographics" },
              { id: "vitals", label: "Vitals" },
              { id: "checklists", label: "Checklists" },
              { id: "lined_sections", label: "Ruled Lines" },
              { id: "footers", label: "Footers" },
              { id: "custom", label: `My Saved (${savedBlocks.length})` },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedBlockCat(cat.id)}
                className={`rounded-full px-2.5 py-1 whitespace-nowrap text-[11px] font-medium transition-colors ${
                  selectedBlockCat === cat.id
                    ? "bg-blue-600 text-white font-semibold"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {loadingBlocks ? (
              <div className="flex items-center justify-center p-8 text-xs text-slate-400">
                Loading hospital components...
              </div>
            ) : filteredBlocks.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400">
                <FiBox className="w-10 h-10 mb-2 text-slate-300" />
                <p className="text-xs font-semibold text-slate-600">No components in this category</p>
                <p className="text-[10px] text-slate-400 mt-1 max-w-xs">
                  Select any component on the canvas and click &quot;Save to Library&quot; to save it here!
                </p>
              </div>
            ) : (
              filteredBlocks.map((block) => (
                <div
                  key={block.id}
                  onClick={() => addCompositeComponent(block.component)}
                  className="rounded-lg border border-slate-200 p-2.5 bg-white hover:border-blue-500 hover:shadow-xs transition-all cursor-pointer group relative"
                >
                  <div className="flex items-start justify-between gap-1">
                    <h4 className="text-xs font-bold text-slate-800 group-hover:text-blue-600 truncate">
                      {block.name}
                    </h4>
                    {block.isBuiltin ? (
                      <span className="rounded bg-blue-100 px-1.5 py-0.2 text-[9px] font-semibold text-blue-700 shrink-0">
                        Hospital Form
                      </span>
                    ) : (
                      <div className="flex items-center gap-1">
                        <span className="rounded bg-emerald-100 px-1.5 py-0.2 text-[9px] font-semibold text-emerald-700 shrink-0">
                          My Saved
                        </span>
                        <button
                          onClick={(e) => handleDeleteSavedBlock(block.id, e)}
                          className="text-slate-400 hover:text-red-600 p-0.5 text-xs"
                          title="Delete saved component"
                        >
                          <FiX className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-[10px] text-slate-500 mt-1 line-clamp-2">
                    {block.description || "Reusable template component"}
                  </p>

                  <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-slate-50">
                    <span className="capitalize font-mono">
                      {block.component?.type === "group"
                        ? `group (${block.component?.properties?.children?.length || 0})`
                        : block.component?.type || "block"}
                    </span>
                    <span className="font-semibold text-blue-600 group-hover:underline">
                      + Add to Canvas
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
