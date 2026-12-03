"use client";

import React, { useEffect, useState } from "react";
import { FiDownload, FiRefreshCw, FiMaximize2 } from "react-icons/fi";

interface BuilderTemplatePreviewProps {
  templateId: string;
  admissionId: string;
  values: Record<string, unknown>;
  onDownloadPdf?: () => void;
  isDownloadingPdf?: boolean;
}

export default function BuilderTemplatePreview({
  templateId,
  admissionId,
  values,
  onDownloadPdf,
  isDownloadingPdf = false,
}: BuilderTemplatePreviewProps) {
  const [html, setHtml] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scale, setScale] = useState(0.85);

  const serializedValues = JSON.stringify(values || {});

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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to render preview");
      }
      setHtml(data.html || "");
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
  }, [templateId, admissionId, serializedValues]);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold">A4 Document Preview</span>
          <div className="flex items-center gap-1 ml-2 bg-white border border-slate-200 rounded px-1.5 py-0.5">
            {[0.7, 0.85, 1].map((z) => (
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
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchPreview}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          {onDownloadPdf && (
            <button
              type="button"
              onClick={onDownloadPdf}
              disabled={isDownloadingPdf}
              className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <FiDownload className="w-3.5 h-3.5" />
              <span>{isDownloadingPdf ? "Generating PDF..." : "Download PDF"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Preview Surface */}
      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      ) : loading && !html ? (
        <div className="rounded-lg border border-slate-200 bg-slate-100 h-[620px] flex items-center justify-center text-xs text-slate-500">
          <FiMaximize2 className="w-4 h-4 mr-2 animate-pulse" /> Rendering A4 document preview...
        </div>
      ) : (
        <div className="rounded-xl border border-slate-300 bg-slate-200/80 overflow-auto p-4 flex justify-center max-h-[820px]">
          <div
            style={{
              width: "210mm",
              minHeight: "297mm",
              transform: `scale(${scale})`,
              transformOrigin: "top center",
              marginBottom: scale < 1 ? `-${Math.round((1 - scale) * 1122)}px` : "0px",
            }}
          >
            <iframe
              title="Builder Note A4 Preview"
              srcDoc={html}
              className="w-full h-[1180px] bg-white rounded shadow-lg border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
}
