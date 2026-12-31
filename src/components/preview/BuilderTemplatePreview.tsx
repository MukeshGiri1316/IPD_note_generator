"use client";

import React, { useEffect, useState } from "react";
import { FiDownload, FiRefreshCw } from "react-icons/fi";
import FontModeBar from "./FontModeBar";
import type { PreviewFontOverride } from "@/lib/fonts/handwriting-style";
import { Loader } from "@/components/ui/Loader";
import { StatusBar } from "@/components/ui/StatusFeedbackProvider";

interface PageMetaInfo {
  width: number;
  height: number;
  paperSize?: string;
}

interface BuilderTemplatePreviewProps {
  templateId: string;
  admissionId: string;
  values: Record<string, unknown>;
  fontOverride?: PreviewFontOverride;
  onFontOverrideChange?: (next: PreviewFontOverride) => void;
  onDownloadPdf?: () => void;
  isDownloadingPdf?: boolean;
}

export default function BuilderTemplatePreview({
  templateId,
  admissionId,
  values,
  fontOverride: controlledOverride,
  onFontOverrideChange,
  onDownloadPdf,
  isDownloadingPdf = false,
}: BuilderTemplatePreviewProps) {
  const [html, setHtml] = useState<string>("");
  const [pagesMeta, setPagesMeta] = useState<PageMetaInfo[]>([
    { width: 210, height: 297, paperSize: "A4" },
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scale, setScale] = useState(0.85);
  const [localOverride, setLocalOverride] = useState<PreviewFontOverride>({
    mode: "default",
  });

  const activeOverride = controlledOverride || localOverride;
  const handleOverrideChange = (next: PreviewFontOverride) => {
    setLocalOverride(next);
    if (onFontOverrideChange) {
      onFontOverrideChange(next);
    }
  };

  const serializedValues = JSON.stringify(values || {});
  const serializedOverride = JSON.stringify(activeOverride);

  const fetchPreview = async () => {
    if (!templateId || !admissionId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/documents/preview-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId,
          admissionId,
          values: JSON.parse(serializedValues),
          fontOverride: activeOverride,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to render preview");
      }
      setHtml(data.html || "");
      if (Array.isArray(data.pagesMeta) && data.pagesMeta.length > 0) {
        setPagesMeta(data.pagesMeta);
      }
    } catch (err: any) {
      setError(err.message || "Preview error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPreview();
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId, admissionId, serializedValues, serializedOverride]);

  const firstPage = pagesMeta[0] || { width: 210, height: 297, paperSize: "A4" };
  const widthMm = Math.max(...pagesMeta.map((p) => p.width || 210), 100);
  const totalHeightMm =
    pagesMeta.reduce((sum, p) => sum + (p.height || 297), 0) +
    Math.max(0, pagesMeta.length - 1) * 5;
  const unscaledHeightPx = totalHeightMm * 3.7795275591;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold">
            {firstPage.paperSize || "A4"} ({firstPage.width}×{firstPage.height} mm
            {pagesMeta.length > 1 ? ` · ${pagesMeta.length}p` : ""})
          </span>
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded px-1.5 py-0.5">
            {[0.65, 0.85, 1].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setScale(z)}
                className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${
                  scale === z ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {Math.round(z * 100)}%
              </button>
            ))}
          </div>

          {/* Font Switcher: Template Default / Handwriting / Systematic */}
          <FontModeBar
            value={activeOverride}
            onChange={handleOverrideChange}
            showDefaultOption={true}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchPreview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            {loading ? (
              <Loader variant="inline" size="xs" label="Refreshing..." />
            ) : (
              <>
                <FiRefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </>
            )}
          </button>

          {onDownloadPdf && (
            <button
              type="button"
              onClick={onDownloadPdf}
              disabled={isDownloadingPdf}
              className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {isDownloadingPdf ? (
                <Loader variant="inline" size="xs" color="white" label="Generating PDF..." />
              ) : (
                <>
                  <FiDownload className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Preview Surface */}
      {error ? (
        <StatusBar
          variant="error"
          critical
          title="Preview Error"
          message={error}
          onDismiss={() => setError(null)}
        />
      ) : loading && !html ? (
        <div className="rounded-lg border border-slate-200 bg-slate-100 h-[620px] flex items-center justify-center">
          <Loader size="md" label="Rendering document preview..." />
        </div>
      ) : (
        <div className="rounded-xl border border-slate-300 bg-slate-200/80 overflow-auto p-4 max-h-[820px]">
          <div className="min-w-full w-fit flex justify-center">
            <div
              className="shrink-0"
              style={{
                width: `${widthMm}mm`,
                height: `${totalHeightMm}mm`,
                transform: `scale(${scale})`,
                transformOrigin: "top center",
                marginBottom:
                  scale < 1
                    ? `-${Math.max(0, Math.round((1 - scale) * unscaledHeightPx))}px`
                    : "16px",
              }}
            >
              <iframe
                title="Builder Note Document Preview"
                srcDoc={html}
                className="w-full h-full bg-white rounded shadow-lg border-0 block"
                style={{
                  width: `${widthMm}mm`,
                  height: `${totalHeightMm}mm`,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
