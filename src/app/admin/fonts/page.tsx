"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import { useAvailableFonts } from "@/lib/fonts/useAvailableFonts";
import { QUERY_KEYS, useAdminFontsQuery } from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import {
  HANDWRITING_INK_COLOR,
  BLUE_PEN_TEXT_SHADOW,
  getWordJitter,
} from "@/lib/fonts/handwriting-style";
import type { CustomFontDTO } from "@/lib/fonts/font-service";
import {
  FiUploadCloud,
  FiTrash2,
  FiCheckCircle,
  FiAlertTriangle,
  FiLink,
  FiEdit3,
  FiEye,
  FiToggleLeft,
  FiToggleRight,
} from "react-icons/fi";

function BluePenSamplePreview({
  text,
  fontFamily,
  isHandwriting,
}: {
  text: string;
  fontFamily: string;
  isHandwriting: boolean;
}) {
  if (!isHandwriting) {
    return (
      <div
        className="text-sm text-slate-900 leading-relaxed"
        style={{ fontFamily }}
      >
        {text}
      </div>
    );
  }

  const parts = text.split(/(\s+)/);
  let wIdx = 0;

  return (
    <div
      className="text-base leading-relaxed"
      style={{
        fontFamily,
        color: HANDWRITING_INK_COLOR,
        letterSpacing: "0.015em",
        textShadow: BLUE_PEN_TEXT_SHADOW,
        filter: "url(#admin-blue-pen-rough) contrast(112%) brightness(97%)",
      }}
    >
      {parts.map((part, idx) => {
        if (/^\s+$/.test(part)) return <React.Fragment key={idx}>{part}</React.Fragment>;
        const j = getWordJitter(wIdx, part);
        wIdx += 1;
        return (
          <span
            key={idx}
            style={{
              display: "inline-block",
              transform: `rotate(${j.rotateDeg}deg) translateY(${j.translateY}px)`,
              opacity: j.opacity,
            }}
          >
            {part}
          </span>
        );
      })}
    </div>
  );
}

export default function AdminFontsPage() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const { handwritingFonts, systematicFonts, refreshFonts } = useAvailableFonts();
  const {
    data: adminFontsData,
    isLoading: loading,
    error: queryError,
  } = useAdminFontsQuery();

  const adminFonts: CustomFontDTO[] = adminFontsData?.customFonts || [];
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add font form state
  const [sourceMode, setSourceMode] = useState<"file" | "url">("file");
  const [fontName, setFontName] = useState("");
  const [fontFamily, setFontFamily] = useState("");
  const [category, setCategory] = useState<"HANDWRITING" | "SYSTEMATIC">("HANDWRITING");
  const [fontUrl, setFontUrl] = useState("");
  const [fontFile, setFontFile] = useState<File | null>(null);
  const [sampleText, setSampleText] = useState(
    "Chief Complaints: High-grade fever x 3 days, mild cough & headache. Vitals: BP 120/80 mmHg, Pulse 82/min."
  );

  const loadAdminFonts = () =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminFonts });

  const handleAddFont = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!fontName.trim()) {
      setErrorMsg("Please enter a Font Display Name.");
      return;
    }

    try {
      setSaving(true);
      let res: Response;

      if (sourceMode === "file") {
        if (!fontFile) {
          throw new Error("Please select a .woff2, .ttf, .woff, or .otf font file.");
        }
        const formData = new FormData();
        formData.append("name", fontName.trim());
        formData.append("fontFamily", (fontFamily || fontName).trim());
        formData.append("category", category);
        formData.append("file", fontFile);
        res = await fetch("/api/admin/fonts", {
          method: "POST",
          body: formData,
        });
      } else {
        if (!fontUrl.trim()) {
          throw new Error("Please enter a Google Fonts CSS URL or direct font file URL.");
        }
        res = await fetch("/api/admin/fonts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: fontName.trim(),
            fontFamily: (fontFamily || fontName).trim(),
            category,
            fontUrl: fontUrl.trim(),
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to upload font");
      }

      const addedMsg = `Font "${data.font.name}" added and synced across Studio & Document Previews!`;
      setSuccessMsg(addedMsg);
      feedback.success(addedMsg);
      setFontName("");
      setFontFamily("");
      setFontUrl("");
      setFontFile(null);
      await loadAdminFonts();
      await refreshFonts();
    } catch (err: any) {
      const msg = err.message || "Error adding font";
      setErrorMsg(msg);
      feedback.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (font: CustomFontDTO) => {
    try {
      const res = await fetch(`/api/admin/fonts/${font.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !font.isActive }),
      });
      if (!res.ok) throw new Error("Failed to toggle font");
      await loadAdminFonts();
      await refreshFonts();
      feedback.success(
        `Font "${font.name}" ${font.isActive ? "disabled" : "activated"}`
      );
    } catch (err: any) {
      setErrorMsg(err.message);
      feedback.error(err.message);
    }
  };

  const handleDeleteFont = async (font: CustomFontDTO) => {
    const ok = await feedback.confirm({
      title: "Delete Custom Font",
      message: `Delete custom font "${font.name}"? Templates using it will fall back to default fonts.`,
      confirmText: "Delete Font",
      variant: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/admin/fonts/${font.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete font");
      await loadAdminFonts();
      await refreshFonts();
      feedback.success(`Font "${font.name}" deleted`);
    } catch (err: any) {
      setErrorMsg(err.message);
      feedback.error(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Shared SVG filter for realistic blue-pen roughness preview */}
      <svg width="0" height="0" style={{ position: "absolute", width: 0, height: 0 }} aria-hidden="true">
        <defs>
          <filter id="admin-blue-pen-rough" x="-4%" y="-8%" width="108%" height="116%">
            <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" seed="11" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.58" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <Navbar />

      <main className="flex-1 min-w-0 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Fonts &amp; Blue-Pen Handwriting Manager
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Upload custom handwriting or systematic fonts to use across Template Studio, Document Previews, and Official PDFs.
            </p>
          </div>
        </div>

        {(errorMsg || queryError) && (
          <StatusBar
            variant="error"
            critical
            title="Font operation error"
            message={errorMsg || (queryError instanceof Error ? queryError.message : "Unable to load fonts")}
            onDismiss={() => setErrorMsg(null)}
          />
        )}

        {successMsg && (
          <StatusBar
            variant="success"
            message={successMsg}
            durationMs={4500}
            onDismiss={() => setSuccessMsg(null)}
          />
        )}

        {/* Upload Custom Font + Live Preview Sample */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddFont}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FiUploadCloud className="w-4 h-4 text-blue-600" />
                <span>Add New Font</span>
              </h2>

              <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSourceMode("file")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    sourceMode === "file"
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode("url")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    sourceMode === "url"
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Font URL
                </button>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Font Display Name *
                </label>
                <input
                  type="text"
                  required
                  value={fontName}
                  onChange={(e) => {
                    setFontName(e.target.value);
                    if (!fontFamily) {
                      // allow auto derive until user edits
                    }
                  }}
                  placeholder="e.g. Dr. Mehta Cursive Pen"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    CSS Family Name
                  </label>
                  <input
                    type="text"
                    value={fontFamily}
                    onChange={(e) => setFontFamily(e.target.value)}
                    placeholder={fontName ? fontName.replace(/[^a-zA-Z0-9\s_-]/g, "") : "Optional"}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Font Style Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="HANDWRITING">Handwriting (Blue Pen)</option>
                    <option value="SYSTEMATIC">Systematic (Print)</option>
                  </select>
                </div>
              </div>

              {sourceMode === "file" ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Font File (.woff2, .ttf, .woff, .otf — max 4MB) *
                  </label>
                  <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 cursor-pointer hover:border-blue-500 hover:bg-blue-50/40 transition-colors text-center">
                    <FiUploadCloud className="w-6 h-6 text-blue-600 mb-1.5" />
                    <span className="text-xs font-semibold text-slate-700">
                      {fontFile ? fontFile.name : "Click to choose font file"}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      Embedded directly so PDF &amp; Preview render identically
                    </span>
                    <input
                      type="file"
                      accept=".woff2,.woff,.ttf,.otf"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setFontFile(f);
                        if (f && !fontName) {
                          setFontName(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <FiLink className="w-3.5 h-3.5 text-slate-500" />
                    <span>Google Fonts CSS or Direct Font URL *</span>
                  </label>
                  <input
                    type="url"
                    value={fontUrl}
                    onChange={(e) => setFontUrl(e.target.value)}
                    placeholder="https://fonts.googleapis.com/css2?family=..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Match the CSS Family Name to the exact font name (e.g. &quot;Dancing Script&quot;).
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white shadow hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {saving ? "Uploading & Embedding Font..." : "Save Custom Font"}
              </button>
            </div>
          </form>

          {/* Handwriting Sample Tester & Built-In Handwriting Gallery */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FiEye className="w-4 h-4 text-blue-600" />
                <span>Refined Blue-Pen Handwriting Showcase</span>
              </h2>
              <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2.5 py-0.5">
                {handwritingFonts.length} Handwriting · {systematicFonts.length} Systematic
              </span>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1 flex items-center gap-1">
                <FiEdit3 className="w-3 h-3" />
                <span>Live Test Clinical Sentence</span>
              </label>
              <input
                type="text"
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {handwritingFonts.map((hf) => (
                <div
                  key={hf.value}
                  className="rounded-xl border border-blue-100 bg-gradient-to-b from-white to-blue-50/25 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700">{hf.label}</span>
                    <span className="text-[10px] font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                      Blue Pen Ink · Rough Grain
                    </span>
                  </div>
                  <div
                    className="pt-1 border-b border-dotted border-slate-300 pb-1"
                  >
                    <BluePenSamplePreview
                      text={sampleText}
                      fontFamily={hf.value}
                      isHandwriting={true}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Uploaded Custom Fonts List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Admin Custom Fonts ({adminFonts.length})
            </h2>
            <span className="text-xs text-slate-500">
              Active fonts appear automatically in Template Studio &amp; Document Previews
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <SkeletonCard lines={2} hasFooter />
              <SkeletonCard lines={2} hasFooter />
            </div>
          ) : adminFonts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center text-xs text-slate-500">
              No custom fonts uploaded yet. Upload a .ttf, .woff2, .woff, or .otf font above to add your own handwriting or hospital typeface.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {adminFonts.map((cf) => {
                const cssVal = `'${cf.fontFamily}', ${
                  cf.category === "HANDWRITING" ? "cursive, sans-serif" : "sans-serif"
                }`;
                return (
                  <div
                    key={cf.id}
                    className={`rounded-xl border p-4 space-y-2 transition-colors ${
                      cf.isActive
                        ? "border-slate-200 bg-white"
                        : "border-slate-200 bg-slate-50 opacity-65"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {cf.name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              cf.category === "HANDWRITING"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {cf.category === "HANDWRITING" ? "Handwriting" : "Systematic"}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 uppercase">
                            {cf.fileFormat}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                          font-family: &apos;{cf.fontFamily}&apos;
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(cf)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                            cf.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-300 bg-white text-slate-500"
                          }`}
                          title={cf.isActive ? "Active (click to disable)" : "Disabled (click to enable)"}
                        >
                          {cf.isActive ? (
                            <FiToggleRight className="w-3.5 h-3.5" />
                          ) : (
                            <FiToggleLeft className="w-3.5 h-3.5" />
                          )}
                          <span>{cf.isActive ? "Active" : "Off"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFont(cf)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                          title="Delete custom font"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
                      <BluePenSamplePreview
                        text="Patient Note: Afebrile, conscious & oriented. BP 120/80 mmHg."
                        fontFamily={cssVal}
                        isHandwriting={cf.category === "HANDWRITING"}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
