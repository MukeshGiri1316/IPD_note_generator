"use client";

import React, { useEffect, useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { PAPER_SIZE_PRESETS, PaperSizeId, PageMetadata } from "@/types/template-builder";
import {
  FiCheck,
  FiX,
  FiFile,
  FiGrid,
  FiDroplet,
  FiMaximize,
  FiSquare,
} from "react-icons/fi";

const PAGE_COLOR_SWATCHES = [
  { label: "Pure White", hex: "#ffffff" },
  { label: "Warm Ivory", hex: "#fefdf7" },
  { label: "Cool Slate", hex: "#f8fafc" },
  { label: "Medical Mint", hex: "#f0fdf4" },
  { label: "Clinical Blue", hex: "#eff6ff" },
  { label: "Cream Paper", hex: "#fefce8" },
];

export default function PageSettingsModal() {
  const {
    isPageSettingsOpen,
    setIsPageSettingsOpen,
    pages,
    currentPageIndex,
    updateCurrentPageSettings,
    gridSizeMm,
    setGridSizeMm,
  } = useTemplateBuilderStore();

  const currentPage = pages[currentPageIndex];
  const meta = (currentPage?.metadata || {}) as PageMetadata;

  const [paperSize, setPaperSize] = useState<PaperSizeId>("A4");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [width, setWidth] = useState<number>(210);
  const [height, setHeight] = useState<number>(297);
  const [background, setBackground] = useState<string>("#ffffff");
  const [showMarginGuides, setShowMarginGuides] = useState<boolean>(true);
  const [marginMm, setMarginMm] = useState<number>(10);
  const [localGridSize, setLocalGridSize] = useState<number>(5);
  const [borderEnabled, setBorderEnabled] = useState<boolean>(false);
  const [borderColor, setBorderColor] = useState<string>("#334155");
  const [borderWidth, setBorderWidth] = useState<number>(0.5);
  const [borderStyle, setBorderStyle] = useState<"solid" | "dashed" | "double">("solid");
  const [borderInset, setBorderInset] = useState<number>(6);
  const [applyAll, setApplyAll] = useState<boolean>(true);

  useEffect(() => {
    if (!isPageSettingsOpen || !currentPage) return;
    const w = currentPage.width || 210;
    const h = currentPage.height || 297;
    const detectedOrientation = w > h ? "landscape" : "portrait";
    const inferredPreset =
      meta.paperSize ||
      PAPER_SIZE_PRESETS.find(
        (p) =>
          (p.width === w && p.height === h) ||
          (p.height === w && p.width === h)
      )?.id ||
      "CUSTOM";

    setPaperSize(inferredPreset);
    setOrientation(meta.orientation || detectedOrientation);
    setWidth(w);
    setHeight(h);
    setBackground(currentPage.background || "#ffffff");
    setShowMarginGuides(meta.showMarginGuides !== false);
    setMarginMm(typeof meta.marginTop === "number" ? meta.marginTop : 10);
    setLocalGridSize(gridSizeMm || 5);
    setBorderEnabled(Boolean(meta.pageBorder?.enabled));
    setBorderColor(meta.pageBorder?.color || "#334155");
    setBorderWidth(meta.pageBorder?.width ?? 0.5);
    setBorderStyle((meta.pageBorder?.style as any) || "solid");
    setBorderInset(meta.pageBorder?.inset ?? 6);
  }, [isPageSettingsOpen, currentPageIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isPageSettingsOpen || !currentPage) return null;

  const handleSelectPreset = (presetId: PaperSizeId) => {
    setPaperSize(presetId);
    if (presetId === "CUSTOM") return;
    const found = PAPER_SIZE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    if (orientation === "landscape") {
      setWidth(found.height);
      setHeight(found.width);
    } else {
      setWidth(found.width);
      setHeight(found.height);
    }
  };

  const handleOrientationChange = (nextOrient: "portrait" | "landscape") => {
    if (nextOrient === orientation) return;
    setOrientation(nextOrient);
    setWidth(height);
    setHeight(width);
  };

  const handleApply = () => {
    updateCurrentPageSettings(
      {
        width: Math.max(50, Math.min(600, Number(width) || 210)),
        height: Math.max(50, Math.min(800, Number(height) || 297)),
        background: background || "#ffffff",
        metadata: {
          paperSize,
          orientation,
          showMarginGuides,
          marginTop: marginMm,
          marginRight: marginMm,
          marginBottom: marginMm,
          marginLeft: marginMm,
          pageBorder: {
            enabled: borderEnabled,
            color: borderColor,
            width: borderWidth,
            style: borderStyle,
            inset: borderInset,
          },
        },
      },
      applyAll
    );
    setGridSizeMm(localGridSize);
    setIsPageSettingsOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between bg-brand px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/25 border border-primary/40 flex items-center justify-center text-blue-300">
              <FiFile className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Page Settings &amp; Paper Layout</h2>
              <p className="text-xs text-slate-300">
                Configure paper size (A4, A3, A5, Letter, Custom), orientation, color, margins, and border.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsPageSettingsOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* 1. Standard Paper Size */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="font-bold uppercase tracking-wider text-slate-600 text-[11px] flex items-center gap-1.5">
                <FiMaximize className="w-3.5 h-3.5 text-primary" />
                <span>Standard Paper Size</span>
              </label>
              <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
                {(["portrait", "landscape"] as const).map((orient) => (
                  <button
                    key={orient}
                    type="button"
                    onClick={() => handleOrientationChange(orient)}
                    className={`px-3 py-1 rounded-md text-[11px] font-semibold capitalize transition-all ${
                      orientation === orient
                        ? "bg-white text-primary shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {orient}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PAPER_SIZE_PRESETS.map((preset) => {
                const isSelected = paperSize === preset.id;
                const w = orientation === "landscape" ? preset.height : preset.width;
                const h = orientation === "landscape" ? preset.width : preset.height;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`rounded-xl border p-2.5 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary-light ring-1 ring-primary"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-xs">{preset.label}</span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {w}×{h}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {preset.description}
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleSelectPreset("CUSTOM")}
                className={`rounded-xl border p-2.5 text-left transition-all ${
                  paperSize === "CUSTOM"
                    ? "border-primary bg-primary-light ring-1 ring-primary"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="font-bold text-slate-900 text-xs">Custom Size</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Any width / height</div>
              </button>
            </div>

            {/* Exact Width & Height */}
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Page Width (mm)
                </label>
                <input
                  type="number"
                  min={50}
                  max={600}
                  value={width}
                  onChange={(e) => {
                    setPaperSize("CUSTOM");
                    setWidth(parseFloat(e.target.value) || 210);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Page Height (mm)
                </label>
                <input
                  type="number"
                  min={50}
                  max={800}
                  value={height}
                  onChange={(e) => {
                    setPaperSize("CUSTOM");
                    setHeight(parseFloat(e.target.value) || 297);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-primary focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 2. Page Background Color */}
          <div className="pt-4 border-t border-slate-200">
            <label className="font-bold uppercase tracking-wider text-slate-600 text-[11px] flex items-center gap-1.5 mb-2.5">
              <FiDroplet className="w-3.5 h-3.5 text-primary" />
              <span>Page Background Color</span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {PAGE_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => setBackground(sw.hex)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                    background.toLowerCase() === sw.hex.toLowerCase()
                      ? "border-primary ring-1 ring-primary bg-primary-light/40"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded border border-slate-300 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span className="text-slate-700">{sw.label}</span>
                </button>
              ))}

              <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2 py-1 ml-auto">
                <input
                  type="color"
                  value={background}
                  onChange={(e) => setBackground(e.target.value)}
                  className="h-5 w-6 rounded cursor-pointer"
                />
                <input
                  type="text"
                  value={background}
                  onChange={(e) => setBackground(e.target.value)}
                  className="w-16 text-[11px] font-mono text-slate-700 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 3. Margin Guides & Grid */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <FiGrid className="w-3.5 h-3.5 text-primary" />
                  <span>Print Margin Guides</span>
                </span>
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={showMarginGuides}
                    onChange={(e) => setShowMarginGuides(e.target.checked)}
                    className="rounded text-primary h-3.5 w-3.5"
                  />
                  <span>Show on Canvas</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Safe Margin (mm)</label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={marginMm}
                    onChange={(e) => setMarginMm(parseInt(e.target.value, 10) || 0)}
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Grid Snap (mm)</label>
                  <select
                    value={localGridSize}
                    onChange={(e) => setLocalGridSize(parseInt(e.target.value, 10) || 5)}
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value={2}>Fine (2 mm)</option>
                    <option value={5}>Standard (5 mm)</option>
                    <option value={10}>Wide (10 mm)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 4. Printable Page Outer Frame Border */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <FiSquare className="w-3.5 h-3.5 text-primary" />
                  <span>Printable Page Frame</span>
                </span>
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={borderEnabled}
                    onChange={(e) => setBorderEnabled(e.target.checked)}
                    className="rounded text-primary h-3.5 w-3.5"
                  />
                  <span>Enable</span>
                </label>
              </div>

              {borderEnabled ? (
                <div className="grid grid-cols-4 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Color</label>
                    <input
                      type="color"
                      value={borderColor}
                      onChange={(e) => setBorderColor(e.target.value)}
                      className="h-6 w-full rounded border border-slate-300 cursor-pointer bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Width</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={borderWidth}
                      onChange={(e) => setBorderWidth(parseFloat(e.target.value) || 0.5)}
                      className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Inset</label>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={borderInset}
                      onChange={(e) => setBorderInset(parseFloat(e.target.value) || 0)}
                      className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Style</label>
                    <select
                      value={borderStyle}
                      onChange={(e) => setBorderStyle(e.target.value as any)}
                      className="w-full rounded border border-slate-300 bg-white px-1 py-0.5 text-[11px]"
                    >
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                      <option value="double">Double</option>
                    </select>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Optional decorative frame printed on PDF exports (e.g. cover sheets).
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200 text-xs">
          {pages.length > 1 ? (
            <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
              <input
                type="checkbox"
                checked={applyAll}
                onChange={(e) => setApplyAll(e.target.checked)}
                className="rounded text-primary h-4 w-4"
              />
              <span>Apply to all {pages.length} pages in template</span>
            </label>
          ) : (
            <span className="text-slate-500">
              Output: {width} × {height} mm ({orientation})
            </span>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setIsPageSettingsOpen(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2 font-bold text-white hover:bg-primary-hover shadow-xs"
            >
              <FiCheck className="w-4 h-4" />
              <span>Apply Page Settings</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
