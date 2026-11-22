"use client";

import React from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";

interface ComponentPaletteItem {
  type: string;
  label: string;
  icon: string;
  desc: string;
  initialProps?: Record<string, any>;
}

const PALETTE_ITEMS: ComponentPaletteItem[] = [
  {
    type: "text",
    label: "Text Block",
    icon: "🔤",
    desc: "Single or multi-line text",
  },
  {
    type: "image",
    label: "Image / Logo",
    icon: "🖼️",
    desc: "Hospital or NABH logo",
  },
  {
    type: "signature",
    label: "Signature",
    icon: "✍️",
    desc: "Doctor signature placeholder",
  },
  {
    type: "table",
    label: "Data Table",
    icon: "📋",
    desc: "Medicines, vitals, or findings",
  },
  {
    type: "line",
    label: "Divider Line",
    icon: "➖",
    desc: "Horizontal dividing line",
  },
  {
    type: "rectangle",
    label: "Box / Border",
    icon: "🔲",
    desc: "Section border or box",
  },
  {
    type: "circle",
    label: "Circle Badge",
    icon: "⚪",
    desc: "Bullet or badge shape",
  },
];

const QUICK_DYNAMIC_FIELDS = [
  { label: "Patient Name", field: "patient.name", fallback: "Mr./Ms. Patient Name" },
  { label: "IPD Number", field: "admission.ipdNumber", fallback: "IPD-XXXXX" },
  { label: "Age / Gender", field: "patient.ageGender", fallback: "35 Y / Male" },
  { label: "Admission Date", field: "admission.admissionDate", fallback: "DD/MM/YYYY" },
  { label: "Primary Diagnosis", field: "clinical.primaryDiagnosis", fallback: "Acute Bronchitis" },
  { label: "Consultant Name", field: "consultant.name", fallback: "Dr. Consultant, MD" },
];

export default function EditorSidebar() {
  const { addComponent } = useTemplateBuilderStore();

  const handleAddQuickField = (field: string, fallback: string) => {
    addComponent("text", {
      name: `Field: ${field}`,
      properties: {
        fontSize: 13,
        fontWeight: "normal",
        color: "#1e293b",
        content: `{{ ${field} }}`,
      },
      dataBinding: {
        isDynamic: true,
        field,
        fallback,
      },
    });
  };

  return (
    <aside className="w-64 border-r border-slate-200 bg-white flex flex-col h-[calc(100vh-64px)] select-none">
      <div className="p-4 border-b border-slate-100">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Component Library
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">Click to add to active canvas page</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {PALETTE_ITEMS.map((item) => (
          <button
            key={item.type}
            onClick={() => addComponent(item.type, item.initialProps)}
            className="w-full flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition-all text-left group"
          >
            <span className="text-xl flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 group-hover:bg-blue-100 transition-colors">
              {item.icon}
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-slate-800 group-hover:text-blue-700">
                {item.label}
              </div>
              <div className="text-xs text-slate-500 truncate">{item.desc}</div>
            </div>
            <span className="text-slate-400 group-hover:text-blue-600 font-bold">+</span>
          </button>
        ))}

        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1 mb-2">
            Quick Patient Tokens
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {QUICK_DYNAMIC_FIELDS.map((q) => (
              <button
                key={q.field}
                onClick={() => handleAddQuickField(q.field, q.fallback)}
                className="rounded border border-slate-200 bg-slate-50 p-2 text-left hover:bg-blue-50 hover:border-blue-300 transition-colors"
                title={`Add dynamic ${q.field}`}
              >
                <div className="text-xs font-medium text-slate-700 truncate">{q.label}</div>
                <div className="text-[10px] text-blue-600 font-mono truncate">{q.field}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
