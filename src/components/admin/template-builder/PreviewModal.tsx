"use client";

import React, { useEffect, useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { SAMPLE_PREVIEW_DATA } from "@/lib/template-builder/data-resolver";
import { FiDownload, FiX } from "react-icons/fi";

export default function PreviewModal() {
  const { isPreviewOpen, setIsPreviewOpen, templateId, name, pages } = useTemplateBuilderStore();

  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [selectedCase, setSelectedCase] = useState<string>("standard");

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
  }, [isPreviewOpen, selectedCase]);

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
    } catch (err: any) {
      alert(`Error downloading PDF: ${err.message}`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (!isPreviewOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="flex h-[92vh] w-full max-w-5xl flex-col rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3.5">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-slate-800">
              Template Document Preview
            </h2>
            <span className="text-xs text-slate-500 font-medium">
              (Live Data-Bound Simulation)
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Sample Patient:</span>
              <select
                value={selectedCase}
                onChange={(e) => setSelectedCase(e.target.value)}
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-700"
              >
                <option value="standard">General Medicine Patient</option>
                <option value="icu">Critical Care / ICU Patient</option>
              </select>
            </div>

            <button
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <FiDownload className="w-3.5 h-3.5" />
              <span>{downloadingPdf ? "Generating PDF..." : "Download Preview PDF"}</span>
            </button>

            <button
              onClick={() => setIsPreviewOpen(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview Frame */}
        <div className="flex-1 overflow-auto bg-slate-200 p-6">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm font-medium text-slate-500">
              Rendering preview with patient data...
            </div>
          ) : (
            <div className="mx-auto w-[calc(210mm+20px)]">
              <iframe
                srcDoc={previewHtml}
                title="Template Document Preview"
                className="w-[calc(210mm+20px)] min-h-[305mm] bg-white shadow-xl border border-slate-300 block"
                style={{
                  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.2)",
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
