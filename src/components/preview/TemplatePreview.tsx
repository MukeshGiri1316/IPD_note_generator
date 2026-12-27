"use client";

import React, { useState } from "react";
import DischargeSummaryTemplate from "@/templates/discharge-summary/template";
import DoctorInitialAssessmentTemplate from "@/templates/doctor-initial-assessment/template";
import { TemplateProps } from "@/templates/registry";
import FontModeBar from "./FontModeBar";
import type { PreviewFontOverride } from "@/lib/fonts/handwriting-style";
import "@/styles/fonts.css";

interface TemplatePreviewProps {
  props: TemplateProps;
  templateSlug?: string;
  fontOverride?: PreviewFontOverride;
  onFontOverrideChange?: (next: PreviewFontOverride) => void;
  onDownloadPdf?: () => void;
  isDownloadingPdf?: boolean;
}

export default function TemplatePreview({
  props,
  templateSlug = "discharge-summary",
  fontOverride: controlledOverride,
  onFontOverrideChange,
  onDownloadPdf,
  isDownloadingPdf,
}: TemplatePreviewProps) {
  const isDoctorAssessment = templateSlug === "doctor-initial-assessment";
  const [localOverride, setLocalOverride] = useState<PreviewFontOverride>({
    mode: "handwriting",
    fontFamily: "'Kalam', cursive, sans-serif",
  });

  const activeOverride = controlledOverride || localOverride;
  const handleOverrideChange = (next: PreviewFontOverride) => {
    setLocalOverride(next);
    if (onFontOverrideChange) {
      onFontOverrideChange(next);
    }
  };

  return (
    <div className="flex flex-col items-center space-y-3">
      <div className="w-full max-w-[210mm] flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <FontModeBar
          value={activeOverride}
          onChange={handleOverrideChange}
          showDefaultOption={false}
        />

        {onDownloadPdf && (
          <button
            onClick={onDownloadPdf}
            disabled={isDownloadingPdf}
            className="inline-flex items-center gap-2 px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {isDownloadingPdf ? "Generating PDF..." : "Download Official PDF"}
          </button>
        )}
      </div>

      {/* A4 Container Preview */}
      <div className="border border-gray-300 shadow-md bg-white overflow-auto max-h-[85vh] w-full max-w-[215mm] p-2 rounded">
        <div className="mx-auto" style={{ width: "210mm" }}>
          {isDoctorAssessment ? (
            <DoctorInitialAssessmentTemplate
              patientData={props.patientData}
              generatedContent={props.generatedContent}
              fontOverride={activeOverride}
            />
          ) : (
            <DischargeSummaryTemplate
              patientData={props.patientData}
              generatedContent={props.generatedContent}
              fontOverride={activeOverride}
            />
          )}
        </div>
      </div>
    </div>
  );
}
