"use client";

import React from "react";
import { useAvailableFonts } from "@/lib/fonts/useAvailableFonts";
import type { PreviewFontOverride } from "@/lib/fonts/handwriting-style";
import { FiEdit3, FiType } from "react-icons/fi";

interface FontModeBarProps {
  value: PreviewFontOverride;
  onChange: (next: PreviewFontOverride) => void;
  showDefaultOption?: boolean;
}

export default function FontModeBar({
  value,
  onChange,
  showDefaultOption = true,
}: FontModeBarProps) {
  const { handwritingFonts, systematicFonts } = useAvailableFonts();

  const handleModeChange = (mode: "default" | "handwriting" | "systematic") => {
    if (mode === "default") {
      onChange({ mode: "default", fontFamily: undefined });
    } else if (mode === "handwriting") {
      onChange({
        mode: "handwriting",
        fontFamily:
          value.mode === "handwriting" && value.fontFamily
            ? value.fontFamily
            : handwritingFonts[0]?.value || "'Kalam', cursive, sans-serif",
      });
    } else {
      onChange({
        mode: "systematic",
        fontFamily:
          value.mode === "systematic" && value.fontFamily
            ? value.fontFamily
            : systematicFonts[0]?.value || "Inter, sans-serif",
      });
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 gap-0.5">
        {showDefaultOption && (
          <button
            type="button"
            onClick={() => handleModeChange("default")}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
              value.mode === "default"
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Default
          </button>
        )}
        <button
          type="button"
          onClick={() => handleModeChange("handwriting")}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
            value.mode === "handwriting"
              ? "bg-blue-700 text-white shadow-2xs"
              : "text-slate-600 hover:bg-blue-50 hover:text-blue-700"
          }`}
          title="Render document values in blue-pen handwriting"
        >
          <FiEdit3 className="w-3 h-3" />
          <span>Handwriting</span>
        </button>
        <button
          type="button"
          onClick={() => handleModeChange("systematic")}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
            value.mode === "systematic"
              ? "bg-slate-800 text-white shadow-2xs"
              : "text-slate-600 hover:bg-slate-100"
          }`}
          title="Render document in clean systematic print font"
        >
          <FiType className="w-3 h-3" />
          <span>Systematic</span>
        </button>
      </div>

      {value.mode === "handwriting" && (
        <select
          value={value.fontFamily || handwritingFonts[0]?.value || "'Kalam', cursive, sans-serif"}
          onChange={(e) =>
            onChange({ mode: "handwriting", fontFamily: e.target.value })
          }
          className="rounded-lg border border-blue-200 bg-blue-50/70 px-2 py-1 text-[11px] font-semibold text-blue-900 focus:border-blue-500 focus:outline-none max-w-[190px]"
          title="Select Handwriting Font"
        >
          {handwritingFonts.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      )}

      {value.mode === "systematic" && (
        <select
          value={value.fontFamily || systematicFonts[0]?.value || "Inter, sans-serif"}
          onChange={(e) =>
            onChange({ mode: "systematic", fontFamily: e.target.value })
          }
          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 focus:border-blue-500 focus:outline-none max-w-[180px]"
          title="Select Systematic Font"
        >
          {systematicFonts.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
