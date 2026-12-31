"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { SAMPLE_PREVIEW_DATA } from "@/lib/template-builder/data-resolver";
import FontModeBar from "@/components/preview/FontModeBar";
import type { PreviewFontOverride } from "@/lib/fonts/handwriting-style";
import { Loader } from "@/components/ui/Loader";
import { useFeedback } from "@/components/ui/StatusFeedbackProvider";
import { FiDownload, FiX } from "react-icons/fi";

export default function PreviewModal() {
  const feedback = useFeedback();
  const { isPreviewOpen, setIsPreviewOpen, templateId, name, pages } = useTemplateBuilderStore();

  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [selectedCase, setSelectedCase] = useState<string>("standard");
  const [previewZoom, setPreviewZoom] = useState<number>(0.85);
  const [fontOverride, setFontOverride] = useState<PreviewFontOverride>({ mode: "default" });

  const paperMetrics = useMemo(() => {
    const first = pages[0];
    const widthMm = Math.max(...pages.map((p) => p.width || 210), 100);
    const totalHeightMm =
      pages.reduce((sum, p) => sum + (p.height || 297), 0) +
      Math.max(0, pages.length - 1) * 5;
    const paperLabel = ((first?.metadata as any)?.paperSize as string) || "A4";
    const orientation =
      (first?.width || 210) > (first?.height || 297) ? "Landscape" : "Portrait";
    return {
      widthMm,
      totalHeightMm,
      singleWidthMm: first?.width || 210,
      singleHeightMm: first?.height || 297,
      paperLabel,
      orientation,
    };
  }, [pages]);

  const getPatientDataForCase = () => {
    if (selectedCase === "icu") {
      return {
        ...SAMPLE_PREVIEW_DATA,
        "patient.name": "Smt. Kamala Devi",
        "patient.age": "68",
        "patient.gender": "Female",
        "admission.ipdNumber": "ICU-2024-0089",
        "admission.ward": "ICU / Bed 04",
        "clinical.primaryDiagnosis": "Severe Acute Sepsis with ARDS",
      };
    }
    return SAMPLE_PREVIEW_DATA;
  };

  const fetchPreview = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/templates/${templateId}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: "html",
          patientData: getPatientDataForCase(),
          draft: { name, pages },
          fontOverride,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to generate preview");
      }

      const html = await res.text();
      setPreviewHtml(html);
    } catch (err: any) {
      console.error("Preview generation error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isPreviewOpen) {
      fetchPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPreviewOpen, selectedCase, pages, fontOverride]);

  const handleDownloadPdf = async () => {
    try {
      setDownloadingPdf(true);
      const res = await fetch(`/api/admin/templates/${templateId}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: "pdf",
          patientData: getPatientDataForCase(),
          draft: { name, pages },
          fontOverride,
        }),
      });

      if (!res.ok) throw new Error("PDF generation failed");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name.replace(/\s+/g, "_")}_Preview.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      feedback.success("Preview PDF downloaded");
    } catch (err: any) {
      feedback.error(`Error downloading PDF: ${err.message}`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (!isPreviewOpen) return null;

  const unscaledHeightPx = paperMetrics.totalHeightMm * 3.7795275591;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-4">
      <div className="flex h-[94vh] w-full max-w-6xl flex-col rounded-2xl bg-surface shadow-2xl border border-border overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white px-5 py-3">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-text-main">
              Document Preview
            </h2>
            <span className="rounded-full bg-primary-light border border-primary/20 px-2.5 py-0.5 text-[11px] font-semibold text-primary-dark">
              {paperMetrics.paperLabel} ({paperMetrics.singleWidthMm}×{paperMetrics.singleHeightMm} mm ·{" "}
              {paperMetrics.orientation} · {pages.length}p)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Zoom Controls */}
            <div className="flex items-center gap-0.5 rounded-lg border border-border bg-surface-muted/60 p-0.5 text-xs">
              {[0.5, 0.75, 0.85, 1, 1.25].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setPreviewZoom(z)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    previewZoom === z
                      ? "bg-primary text-white shadow-2xs"
                      : "text-text-body hover:bg-white"
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
            </div>

            <FontModeBar
              value={fontOverride}
              onChange={setFontOverride}
              showDefaultOption={true}
            />

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-text-muted hidden sm:inline">Sample:</span>
              <select
                value={selectedCase}
                onChange={(e) => setSelectedCase(e.target.value)}
                className="rounded-lg border border-border-strong bg-white px-2 py-1 text-xs text-text-main"
              >
                <option value="standard">General Medicine Patient</option>
                <option value="icu">Critical Care / ICU Patient</option>
              </select>
            </div>

            <button
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <FiDownload className="w-3.5 h-3.5" />
              <span>{downloadingPdf ? "Generating PDF..." : "Download PDF"}</span>
            </button>

            <button
              onClick={() => setIsPreviewOpen(false)}
              className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted hover:text-text-main transition-colors"
              title="Close Preview"
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Exact Paper-Sized Scaled Preview Viewport */}
        <div className="flex-1 overflow-auto bg-surface-subtle p-6">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader size="md" label="Rendering preview with patient data..." />
            </div>
          ) : (
            <div className="min-w-full w-fit flex justify-center">
              <div
                className="shrink-0"
                style={{
                  width: `${paperMetrics.widthMm}mm`,
                  height: `${paperMetrics.totalHeightMm}mm`,
                  transform: `scale(${previewZoom})`,
                  transformOrigin: "top center",
                  marginBottom:
                    previewZoom < 1
                      ? `-${Math.max(0, Math.round((1 - previewZoom) * unscaledHeightPx))}px`
                      : `${Math.round((previewZoom - 1) * unscaledHeightPx) + 24}px`,
                }}
              >
                <iframe
                  srcDoc={previewHtml}
                  title="Template Document Preview"
                  className="w-full h-full bg-white shadow-2xl border-0 ring-1 ring-slate-300 block"
                  style={{
                    width: `${paperMetrics.widthMm}mm`,
                    height: `${paperMetrics.totalHeightMm}mm`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
