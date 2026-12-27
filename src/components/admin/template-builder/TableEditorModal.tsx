"use client";

import React, { useState, useEffect } from "react";
import { TableProperties, TableCell } from "@/types/template-builder";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import TokenPicker from "./TokenPicker";
import {
  FiCheck,
  FiX,
  FiPlus,
  FiInfo,
  FiImage,
  FiType,
  FiMousePointer,
  FiGrid,
  FiLayers,
  FiArrowRight,
  FiArrowDown,
  FiMaximize2,
  FiMinimize2,
  FiSliders,
} from "react-icons/fi";

interface TableEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  properties: TableProperties;
  onSave: (props: Partial<TableProperties>) => void;
}

function normalizeCell(cell: any): TableCell {
  if (typeof cell === "string") {
    return { type: "text", content: cell, align: "left", colSpan: 1, rowSpan: 1, isMerged: false };
  }
  if (cell && typeof cell === "object") {
    return {
      type: cell.type || (cell.imageUrl ? "image" : "text"),
      content: cell.content || "",
      imageUrl: cell.imageUrl || "",
      assetId: cell.assetId,
      align: cell.align || "left",
      fontWeight: cell.fontWeight || "normal",
      fontSize: cell.fontSize,
      fontStyle: cell.fontStyle,
      textDecoration: cell.textDecoration,
      fontFamily: cell.fontFamily,
      color: cell.color,
      backgroundColor: cell.backgroundColor,
      paddingTop: cell.paddingTop,
      paddingRight: cell.paddingRight,
      paddingBottom: cell.paddingBottom,
      paddingLeft: cell.paddingLeft,
      colSpan: cell.colSpan || 1,
      rowSpan: cell.rowSpan || 1,
      isMerged: !!cell.isMerged,
      borderTop: cell.borderTop,
      borderBottom: cell.borderBottom,
      borderLeft: cell.borderLeft,
      borderRight: cell.borderRight,
      borderColor: cell.borderColor,
      borderWidth: cell.borderWidth,
      borderStyle: cell.borderStyle,
    };
  }
  return { type: "text", content: "", align: "left", colSpan: 1, rowSpan: 1, isMerged: false };
}

export default function TableEditorModal({
  isOpen,
  onClose,
  properties,
  onSave,
}: TableEditorModalProps) {
  const { openAssetPicker } = useTemplateBuilderStore();

  const [headers, setHeaders] = useState<string[]>([]);
  const [showHeader, setShowHeader] = useState<boolean>(true);
  const [rows, setRows] = useState<TableCell[][]>([]);
  const [borderColor, setBorderColor] = useState<string>("#94a3b8");
  const [borderWidth, setBorderWidth] = useState<number>(0.5);
  const [borderStyle, setBorderStyle] = useState<string>("solid");
  const [borderRadius, setBorderRadius] = useState<number>(2);
  // Outer table border individual sides & colors
  const [outerBorderTop, setOuterBorderTop] = useState<boolean>(true);
  const [outerBorderRight, setOuterBorderRight] = useState<boolean>(true);
  const [outerBorderBottom, setOuterBorderBottom] = useState<boolean>(true);
  const [outerBorderLeft, setOuterBorderLeft] = useState<boolean>(true);
  const [outerTopColor, setOuterTopColor] = useState<string>("");
  const [outerRightColor, setOuterRightColor] = useState<string>("");
  const [outerBottomColor, setOuterBottomColor] = useState<string>("");
  const [outerLeftColor, setOuterLeftColor] = useState<string>("");

  // Separate inner grid line color & style controls
  const [gridColor, setGridColor] = useState<string>("#cbd5e1");
  const [gridHorizontalColor, setGridHorizontalColor] = useState<string>("");
  const [gridVerticalColor, setGridVerticalColor] = useState<string>("");
  const [gridWidth, setGridWidth] = useState<number>(0.5);
  const [gridStyle, setGridStyle] = useState<string>("solid");

  const [cellPadding, setCellPadding] = useState<number>(2);
  const [headerBg, setHeaderBg] = useState<string>("#0f172a");
  const [headerColor, setHeaderColor] = useState<string>("#ffffff");
  const [tableFontSize, setTableFontSize] = useState<number>(10);
  const [headerFontSize, setHeaderFontSize] = useState<number>(11);
  const [cellBorderHorizontal, setCellBorderHorizontal] = useState<boolean>(true);
  const [cellBorderVertical, setCellBorderVertical] = useState<boolean>(true);
  const [stripedRows, setStripedRows] = useState<boolean>(false);

  const [selectedCellPos, setSelectedCellPos] = useState<{
    row: number;
    col: number;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setShowHeader(properties.showHeader !== false);
      setHeaders(properties.headers && properties.headers.length > 0 ? [...properties.headers] : ["Col 1", "Col 2", "Col 3"]);
      const raw = properties.rows && properties.rows.length > 0
        ? properties.rows
        : [
            ["Item 1", "Details 1", "Remark 1"],
            ["Item 2", "Details 2", "Remark 2"],
          ];
      setRows(
        raw.map((r: any) =>
          Array.isArray(r)
            ? r.map(normalizeCell)
            : Object.values(r || {}).map(normalizeCell)
        )
      );
      const initBorderColor = properties.borderColor || "#cbd5e1";
      const initBorderWidth = properties.borderWidth ?? 0.5;
      const initBorderStyle = properties.borderStyle || "solid";

      setBorderColor(initBorderColor);
      setBorderWidth(initBorderWidth);
      setBorderStyle(initBorderStyle);
      setBorderRadius(properties.borderRadius ?? 2);

      setOuterBorderTop(properties.borderTop !== false);
      setOuterBorderRight(properties.borderRight !== false);
      setOuterBorderBottom(properties.borderBottom !== false);
      setOuterBorderLeft(properties.borderLeft !== false);
      setOuterTopColor(properties.borderTopColor || "");
      setOuterRightColor(properties.borderRightColor || "");
      setOuterBottomColor(properties.borderBottomColor || "");
      setOuterLeftColor(properties.borderLeftColor || "");

      setGridColor(properties.gridColor || initBorderColor);
      setGridHorizontalColor(properties.gridHorizontalColor || "");
      setGridVerticalColor(properties.gridVerticalColor || "");
      setGridWidth(properties.gridWidth ?? initBorderWidth);
      setGridStyle(properties.gridStyle || initBorderStyle);

      setCellPadding(properties.cellPadding ?? 2);
      setHeaderBg(properties.headerBg || "#1e293b");
      setHeaderColor(properties.headerColor || "#ffffff");
      setTableFontSize(properties.fontSize || 10);
      setHeaderFontSize(properties.headerFontSize || properties.fontSize || 11);
      setCellBorderHorizontal(properties.cellBorderHorizontal !== false);
      setCellBorderVertical(properties.cellBorderVertical !== false);
      setStripedRows(!!properties.stripedRows);
      setSelectedCellPos(null);
    }
  }, [isOpen, properties]);

  if (!isOpen) return null;

  const colCount = Math.max(headers.length, rows[0]?.length || 1);

  // Column operations
  const handleAddColumn = () => {
    setHeaders((prev) => [...prev, `Col ${prev.length + 1}`]);
    setRows((prev) =>
      prev.map((r) => [...r, { type: "text", content: "", align: "left", colSpan: 1, rowSpan: 1, isMerged: false }])
    );
  };

  const handleRemoveColumn = (colIdx: number) => {
    if (colCount <= 1) return;
    setHeaders((prev) => prev.filter((_, idx) => idx !== colIdx));
    setRows((prev) => prev.map((r) => r.filter((_, idx) => idx !== colIdx)));
    if (selectedCellPos && selectedCellPos.col === colIdx) {
      setSelectedCellPos(null);
    }
  };

  // Row operations
  const handleAddRow = () => {
    const newRow: TableCell[] = Array.from({ length: colCount }).map(() => ({
      type: "text",
      content: "",
      align: "left",
      colSpan: 1,
      rowSpan: 1,
      isMerged: false,
    }));
    setRows((prev) => [...prev, newRow]);
  };

  const handleRemoveRow = (rowIdx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, idx) => idx !== rowIdx));
    if (selectedCellPos && selectedCellPos.row === rowIdx) {
      setSelectedCellPos(null);
    }
  };

  // Cell content updates
  const handleUpdateCell = (rowIdx: number, colIdx: number, updates: Partial<TableCell>) => {
    setRows((prev) => {
      const next = prev.map((r) => [...r]);
      next[rowIdx][colIdx] = { ...next[rowIdx][colIdx], ...updates };
      return next;
    });
  };

  const handleHeaderChange = (idx: number, val: string) => {
    setHeaders((prev) => {
      const next = [...prev];
      next[idx] = val;
      return next;
    });
  };

  // MERGE & SPLIT OPERATIONS
  const handleMergeRight = () => {
    if (!selectedCellPos) return;
    const { row, col } = selectedCellPos;
    const cell = rows[row][col];
    const currentSpan = cell.colSpan || 1;
    const targetCol = col + currentSpan;
    if (targetCol >= colCount) return;

    setRows((prev) => {
      const next = prev.map((r) => [...r]);
      const targetCell = next[row][targetCol];
      const mergedText = cell.content || targetCell.content;
      next[row][col] = {
        ...cell,
        content: mergedText,
        colSpan: currentSpan + 1,
      };
      next[row][targetCol] = {
        ...targetCell,
        isMerged: true,
      };
      return next;
    });
  };

  const handleMergeDown = () => {
    if (!selectedCellPos) return;
    const { row, col } = selectedCellPos;
    const cell = rows[row][col];
    const currentSpan = cell.rowSpan || 1;
    const targetRow = row + currentSpan;
    if (targetRow >= rows.length) return;

    setRows((prev) => {
      const next = prev.map((r) => [...r]);
      const targetCell = next[targetRow][col];
      const mergedText = cell.content || targetCell.content;
      next[row][col] = {
        ...cell,
        content: mergedText,
        rowSpan: currentSpan + 1,
      };
      next[targetRow][col] = {
        ...targetCell,
        isMerged: true,
      };
      return next;
    });
  };

  const handleUnmerge = () => {
    if (!selectedCellPos) return;
    const { row, col } = selectedCellPos;
    const cell = rows[row][col];
    const cSpan = cell.colSpan || 1;
    const rSpan = cell.rowSpan || 1;
    if (cSpan === 1 && rSpan === 1) return;

    setRows((prev) => {
      const next = prev.map((r) => [...r]);
      for (let r = row; r < row + rSpan && r < next.length; r++) {
        for (let c = col; c < col + cSpan && c < next[r].length; c++) {
          next[r][c] = {
            ...next[r][c],
            colSpan: 1,
            rowSpan: 1,
            isMerged: false,
          };
        }
      }
      return next;
    });
  };

  // BORDER PRESETS & SIDES
  const handleApplyBorderPreset = (preset: "all" | "none" | "bottom" | "topBottom" | "leftRight") => {
    if (!selectedCellPos) return;
    const { row, col } = selectedCellPos;
    const currentStyle = (activeCell?.borderStyle || borderStyle || "solid") as ("solid" | "dashed" | "dotted" | "double" | "none");
    const currentWidth = activeCell?.borderWidth !== undefined ? activeCell.borderWidth : borderWidth;
    const currentColor = activeCell?.borderColor || borderColor || "#cbd5e1";
    const rule = `${currentWidth}mm ${currentStyle} ${currentColor}`;

    let updates: Partial<TableCell> = {
      borderStyle: currentStyle,
      borderWidth: currentWidth,
      borderColor: currentColor,
    };

    if (preset === "all") {
      updates = {
        ...updates,
        borderTop: rule,
        borderBottom: rule,
        borderLeft: rule,
        borderRight: rule,
      };
    } else if (preset === "none") {
      updates = {
        borderStyle: "none",
        borderWidth: 0,
        borderColor: currentColor,
        borderTop: "none",
        borderBottom: "none",
        borderLeft: "none",
        borderRight: "none",
      };
    } else if (preset === "bottom") {
      updates = {
        ...updates,
        borderTop: "none",
        borderLeft: "none",
        borderRight: "none",
        borderBottom: rule,
      };
    } else if (preset === "topBottom") {
      updates = {
        ...updates,
        borderTop: rule,
        borderBottom: rule,
        borderLeft: "none",
        borderRight: "none",
      };
    } else if (preset === "leftRight") {
      updates = {
        ...updates,
        borderTop: "none",
        borderBottom: "none",
        borderLeft: rule,
        borderRight: rule,
      };
    }
    handleUpdateCell(row, col, updates);
  };

  const handleToggleCellBorderSide = (
    side: "borderTop" | "borderRight" | "borderBottom" | "borderLeft",
    enabled: boolean
  ) => {
    if (!selectedCellPos || !activeCell) return;
    const currentStyle =
      activeCell.borderStyle && activeCell.borderStyle !== "none"
        ? activeCell.borderStyle
        : borderStyle && borderStyle !== "none"
        ? (borderStyle as "solid" | "dashed" | "dotted" | "double")
        : "solid";
    const currentWidth =
      activeCell.borderWidth && activeCell.borderWidth > 0
        ? activeCell.borderWidth
        : borderWidth > 0
        ? borderWidth
        : 0.5;
    const currentColor = activeCell.borderColor || gridColor || borderColor || "#cbd5e1";
    const rule = `${currentWidth}mm ${currentStyle} ${currentColor}`;

    handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
      borderStyle: currentStyle,
      borderWidth: currentWidth,
      borderColor: currentColor,
      [side]: enabled ? rule : "none",
    });
  };

  const handleCellBorderStyleChange = (newStyle: "solid" | "dashed" | "dotted" | "double" | "none") => {
    if (!selectedCellPos || !activeCell) return;
    const currentWidth = activeCell.borderWidth !== undefined ? activeCell.borderWidth : borderWidth;
    const currentColor = activeCell.borderColor || borderColor || "#cbd5e1";
    const newRule = newStyle === "none" ? "none" : `${currentWidth}mm ${newStyle} ${currentColor}`;

    const updates: Partial<TableCell> = {
      borderStyle: newStyle,
    };
    if (activeCell.borderTop && activeCell.borderTop !== "none") updates.borderTop = newRule;
    if (activeCell.borderBottom && activeCell.borderBottom !== "none") updates.borderBottom = newRule;
    if (activeCell.borderLeft && activeCell.borderLeft !== "none") updates.borderLeft = newRule;
    if (activeCell.borderRight && activeCell.borderRight !== "none") updates.borderRight = newRule;
    if (!activeCell.borderTop && !activeCell.borderBottom && !activeCell.borderLeft && !activeCell.borderRight) {
      updates.borderTop = newRule;
      updates.borderBottom = newRule;
      updates.borderLeft = newRule;
      updates.borderRight = newRule;
    }

    handleUpdateCell(selectedCellPos.row, selectedCellPos.col, updates);
  };

  const handleCellBorderWidthChange = (newWidth: number) => {
    if (!selectedCellPos || !activeCell) return;
    const currentStyle = (activeCell.borderStyle || borderStyle || "solid") as ("solid" | "dashed" | "dotted" | "double" | "none");
    const currentColor = activeCell.borderColor || borderColor || "#cbd5e1";
    const newRule = currentStyle === "none" ? "none" : `${newWidth}mm ${currentStyle} ${currentColor}`;

    const updates: Partial<TableCell> = {
      borderWidth: newWidth,
    };
    if (activeCell.borderTop && activeCell.borderTop !== "none") updates.borderTop = newRule;
    if (activeCell.borderBottom && activeCell.borderBottom !== "none") updates.borderBottom = newRule;
    if (activeCell.borderLeft && activeCell.borderLeft !== "none") updates.borderLeft = newRule;
    if (activeCell.borderRight && activeCell.borderRight !== "none") updates.borderRight = newRule;
    if (!activeCell.borderTop && !activeCell.borderBottom && !activeCell.borderLeft && !activeCell.borderRight) {
      updates.borderTop = newRule;
      updates.borderBottom = newRule;
      updates.borderLeft = newRule;
      updates.borderRight = newRule;
    }

    handleUpdateCell(selectedCellPos.row, selectedCellPos.col, updates);
  };

  const handleCellBorderColorChange = (newColor: string) => {
    if (!selectedCellPos || !activeCell) return;
    const currentWidth = activeCell.borderWidth !== undefined ? activeCell.borderWidth : borderWidth;
    const currentStyle = (activeCell.borderStyle || borderStyle || "solid") as ("solid" | "dashed" | "dotted" | "double" | "none");
    const newRule = currentStyle === "none" ? "none" : `${currentWidth}mm ${currentStyle} ${newColor}`;

    const updates: Partial<TableCell> = {
      borderColor: newColor,
    };
    if (activeCell.borderTop && activeCell.borderTop !== "none") updates.borderTop = newRule;
    if (activeCell.borderBottom && activeCell.borderBottom !== "none") updates.borderBottom = newRule;
    if (activeCell.borderLeft && activeCell.borderLeft !== "none") updates.borderLeft = newRule;
    if (activeCell.borderRight && activeCell.borderRight !== "none") updates.borderRight = newRule;
    if (!activeCell.borderTop && !activeCell.borderBottom && !activeCell.borderLeft && !activeCell.borderRight) {
      updates.borderTop = newRule;
      updates.borderBottom = newRule;
      updates.borderLeft = newRule;
      updates.borderRight = newRule;
    }

    handleUpdateCell(selectedCellPos.row, selectedCellPos.col, updates);
  };

  const handleApplyToRow = () => {
    if (!selectedCellPos || !activeCell) return;
    const { row } = selectedCellPos;
    setRows((prev) => {
      const next = prev.map((r, rIdx) => {
        if (rIdx !== row) return r;
        return r.map((c) => ({
          ...c,
          borderStyle: activeCell.borderStyle,
          borderWidth: activeCell.borderWidth,
          borderColor: activeCell.borderColor,
          borderTop: activeCell.borderTop,
          borderBottom: activeCell.borderBottom,
          borderLeft: activeCell.borderLeft,
          borderRight: activeCell.borderRight,
          backgroundColor: activeCell.backgroundColor,
        }));
      });
      return next;
    });
  };

  const handleApplyToColumn = () => {
    if (!selectedCellPos || !activeCell) return;
    const { col } = selectedCellPos;
    setRows((prev) => {
      const next = prev.map((r) => {
        return r.map((c, cIdx) => {
          if (cIdx !== col) return c;
          return {
            ...c,
            borderStyle: activeCell.borderStyle,
            borderWidth: activeCell.borderWidth,
            borderColor: activeCell.borderColor,
            borderTop: activeCell.borderTop,
            borderBottom: activeCell.borderBottom,
            borderLeft: activeCell.borderLeft,
            borderRight: activeCell.borderRight,
            backgroundColor: activeCell.backgroundColor,
          };
        });
      });
      return next;
    });
  };

  const applyOuterBorderPreset = (preset: "all" | "none" | "topBottom" | "leftRight" | "topRight" | "bottomOnly" | "topOnly") => {
    if (preset === "all") {
      setOuterBorderTop(true);
      setOuterBorderRight(true);
      setOuterBorderBottom(true);
      setOuterBorderLeft(true);
      if (borderStyle === "none") setBorderStyle("solid");
    } else if (preset === "none") {
      setOuterBorderTop(false);
      setOuterBorderRight(false);
      setOuterBorderBottom(false);
      setOuterBorderLeft(false);
    } else if (preset === "topBottom") {
      setOuterBorderTop(true);
      setOuterBorderBottom(true);
      setOuterBorderLeft(false);
      setOuterBorderRight(false);
      if (borderStyle === "none") setBorderStyle("solid");
    } else if (preset === "leftRight") {
      setOuterBorderTop(false);
      setOuterBorderBottom(false);
      setOuterBorderLeft(true);
      setOuterBorderRight(true);
      if (borderStyle === "none") setBorderStyle("solid");
    } else if (preset === "topRight") {
      setOuterBorderTop(true);
      setOuterBorderRight(true);
      setOuterBorderBottom(false);
      setOuterBorderLeft(false);
      if (borderStyle === "none") setBorderStyle("solid");
    } else if (preset === "bottomOnly") {
      setOuterBorderTop(false);
      setOuterBorderRight(false);
      setOuterBorderBottom(true);
      setOuterBorderLeft(false);
      if (borderStyle === "none") setBorderStyle("solid");
    } else if (preset === "topOnly") {
      setOuterBorderTop(true);
      setOuterBorderRight(false);
      setOuterBorderBottom(false);
      setOuterBorderLeft(false);
      if (borderStyle === "none") setBorderStyle("solid");
    }
  };

  const handleSaveAndApply = () => {
    onSave({
      showHeader,
      headers,
      rows,
      borderColor,
      borderWidth,
      borderStyle: borderStyle as any,
      borderRadius,
      borderTop: outerBorderTop,
      borderRight: outerBorderRight,
      borderBottom: outerBorderBottom,
      borderLeft: outerBorderLeft,
      borderTopColor: outerTopColor || undefined,
      borderRightColor: outerRightColor || undefined,
      borderBottomColor: outerBottomColor || undefined,
      borderLeftColor: outerLeftColor || undefined,
      gridColor,
      gridHorizontalColor: gridHorizontalColor || undefined,
      gridVerticalColor: gridVerticalColor || undefined,
      gridWidth,
      gridStyle: gridStyle as any,
      cellPadding,
      headerBg,
      headerColor,
      fontSize: tableFontSize,
      headerFontSize,
      cellBorderHorizontal,
      cellBorderVertical,
      stripedRows,
    });
    onClose();
  };

  const effectiveOuterTopRule =
    borderStyle === "none" || borderWidth === 0 || !outerBorderTop
      ? "none"
      : `${borderWidth * 3.78}px ${borderStyle} ${outerTopColor || borderColor}`;
  const effectiveOuterRightRule =
    borderStyle === "none" || borderWidth === 0 || !outerBorderRight
      ? "none"
      : `${borderWidth * 3.78}px ${borderStyle} ${outerRightColor || borderColor}`;
  const effectiveOuterBottomRule =
    borderStyle === "none" || borderWidth === 0 || !outerBorderBottom
      ? "none"
      : `${borderWidth * 3.78}px ${borderStyle} ${outerBottomColor || borderColor}`;
  const effectiveOuterLeftRule =
    borderStyle === "none" || borderWidth === 0 || !outerBorderLeft
      ? "none"
      : `${borderWidth * 3.78}px ${borderStyle} ${outerLeftColor || borderColor}`;

  const effectiveGridHColor = gridHorizontalColor || gridColor || borderColor;
  const effectiveGridVColor = gridVerticalColor || gridColor || borderColor;
  const effectiveGridHRule =
    !cellBorderHorizontal || gridStyle === "none" || gridWidth === 0
      ? "none"
      : `${gridWidth * 3.78}px ${gridStyle} ${effectiveGridHColor}`;
  const effectiveGridVRule =
    !cellBorderVertical || gridStyle === "none" || gridWidth === 0
      ? "none"
      : `${gridWidth * 3.78}px ${gridStyle} ${effectiveGridVColor}`;

  const activeCell =
    selectedCellPos &&
    rows[selectedCellPos.row] &&
    rows[selectedCellPos.row][selectedCellPos.col]
      ? rows[selectedCellPos.row][selectedCellPos.col]
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <div className="flex h-[92vh] w-full max-w-6xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-700/30 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header with Dark Brand Accent */}
        <div className="flex items-center justify-between bg-slate-900 border-b border-slate-800 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-400">
              <FiGrid className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                Table Architecture & Grid Designer
              </h2>
              <p className="text-xs text-slate-300">
                Merge cells, customize individual borders, set row/column rules, and configure dynamic content
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveAndApply}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-500 transition-colors"
            >
              <FiCheck className="w-3.5 h-3.5" />
              <span>Apply to Canvas</span>
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Global Table Style Controls Bar (Outer Border vs Inner Grid Lines) */}
        <div className="bg-slate-800 border-b border-slate-700/80 px-6 py-3 text-xs text-slate-200 space-y-2.5">
          {/* Row 1: Main Outer Border & Table Header */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Outer Border Style</label>
              <select
                value={borderStyle}
                onChange={(e) => setBorderStyle(e.target.value)}
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="solid">Solid ──</option>
                <option value="dashed">Dashed ╌╌</option>
                <option value="dotted">Dotted ┄┄</option>
                <option value="double">Double ══</option>
                <option value="none">None (Borderless)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Outer Border Color</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={borderColor}
                  onChange={(e) => setBorderColor(e.target.value)}
                  className="h-7 w-7 rounded border border-slate-600 cursor-pointer bg-slate-900"
                />
                <input
                  type="text"
                  value={borderColor}
                  onChange={(e) => setBorderColor(e.target.value)}
                  className="w-full rounded border border-slate-600 bg-slate-900 px-1.5 py-1 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Outer Width (mm)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={borderWidth}
                onChange={(e) => setBorderWidth(parseFloat(e.target.value) || 0)}
                className="w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Radius (mm)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={borderRadius}
                onChange={(e) => setBorderRadius(parseFloat(e.target.value) || 0)}
                className="w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Cell Padding (mm)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={cellPadding}
                onChange={(e) => setCellPadding(parseFloat(e.target.value) || 0)}
                className="w-full rounded border border-slate-600 bg-slate-900 px-2 py-1 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Header Style</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={headerBg}
                  onChange={(e) => setHeaderBg(e.target.value)}
                  className="h-7 w-7 rounded border border-slate-600 cursor-pointer bg-slate-900"
                  title="Header Background"
                />
                <input
                  type="color"
                  value={headerColor}
                  onChange={(e) => setHeaderColor(e.target.value)}
                  className="h-7 w-7 rounded border border-slate-600 cursor-pointer bg-slate-900"
                  title="Header Text Color"
                />
                <label className="flex items-center gap-1 cursor-pointer ml-1">
                  <input
                    type="checkbox"
                    checked={showHeader}
                    onChange={(e) => setShowHeader(e.target.checked)}
                    className="rounded text-blue-500 h-3.5 w-3.5"
                  />
                  <span className="text-[11px] text-slate-300">Show</span>
                </label>
              </div>
            </div>
          </div>

          {/* Row 2: Outer Border Sides + Per-Side Colors AND Separate Grid Line Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-slate-700/70">
            {/* Outer Sides & Per-Side Color (Explicit Checkboxes for Any Pair) */}
            <div className="rounded-lg bg-slate-900/70 border border-slate-700 px-3 py-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-blue-300 shrink-0">Outer Borders:</span>
              {[
                { label: "Top", active: outerBorderTop, toggle: () => setOuterBorderTop(!outerBorderTop), color: outerTopColor, setColor: setOuterTopColor },
                { label: "Right", active: outerBorderRight, toggle: () => setOuterBorderRight(!outerBorderRight), color: outerRightColor, setColor: setOuterRightColor },
                { label: "Bottom", active: outerBorderBottom, toggle: () => setOuterBorderBottom(!outerBorderBottom), color: outerBottomColor, setColor: setOuterBottomColor },
                { label: "Left", active: outerBorderLeft, toggle: () => setOuterBorderLeft(!outerBorderLeft), color: outerLeftColor, setColor: setOuterLeftColor },
              ].map((side) => (
                <div key={side.label} className="flex items-center gap-1.5 bg-slate-800 rounded px-2 py-1 border border-slate-700">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-200 select-none">
                    <input
                      type="checkbox"
                      checked={side.active}
                      onChange={side.toggle}
                      className="rounded text-blue-500 h-3.5 w-3.5 cursor-pointer"
                    />
                    <span>{side.label}</span>
                  </label>
                  {side.active && (
                    <input
                      type="color"
                      value={side.color || borderColor}
                      onChange={(e) => side.setColor(e.target.value)}
                      className="w-4 h-4 rounded border border-slate-600 cursor-pointer bg-slate-900"
                      title={`${side.label} border color`}
                    />
                  )}
                </div>
              ))}

              <div className="flex items-center gap-1 ml-auto text-[10px]">
                {[
                  { id: "all", label: "All" },
                  { id: "topBottom", label: "T+B" },
                  { id: "leftRight", label: "L+R" },
                  { id: "topRight", label: "T+R" },
                  { id: "bottomOnly", label: "B" },
                  { id: "none", label: "None" },
                ].map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => applyOuterBorderPreset(pr.id as any)}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Inner Grid Lines (Independent Color, Width, Style) */}
            <div className="rounded-lg bg-slate-900/70 border border-slate-700 px-3 py-2 flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold text-emerald-300 shrink-0">Inner Grid Lines:</span>
              <label className="flex items-center gap-1 cursor-pointer text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={cellBorderHorizontal}
                  onChange={(e) => setCellBorderHorizontal(e.target.checked)}
                  className="rounded text-emerald-500 h-3.5 w-3.5"
                />
                <span>Horizontal</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={cellBorderVertical}
                  onChange={(e) => setCellBorderVertical(e.target.checked)}
                  className="rounded text-emerald-500 h-3.5 w-3.5"
                />
                <span>Vertical</span>
              </label>

              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400">Grid Color:</span>
                <input
                  type="color"
                  value={gridColor}
                  onChange={(e) => setGridColor(e.target.value)}
                  className="h-5 w-5 rounded border border-slate-600 cursor-pointer bg-slate-900"
                  title="Inner Grid Line Color"
                />
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[10px] text-slate-400" title="Horizontal Line Color Override">H:</span>
                <input
                  type="color"
                  value={gridHorizontalColor || gridColor}
                  onChange={(e) => setGridHorizontalColor(e.target.value)}
                  className="h-5 w-5 rounded border border-slate-600 cursor-pointer bg-slate-900"
                  title="Horizontal Grid Line Color"
                />
                <span className="text-[10px] text-slate-400 ml-0.5" title="Vertical Line Color Override">V:</span>
                <input
                  type="color"
                  value={gridVerticalColor || gridColor}
                  onChange={(e) => setGridVerticalColor(e.target.value)}
                  className="h-5 w-5 rounded border border-slate-600 cursor-pointer bg-slate-900"
                  title="Vertical Grid Line Color"
                />
              </div>

              <select
                value={gridStyle}
                onChange={(e) => setGridStyle(e.target.value)}
                className="rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[11px] text-white"
                title="Grid Line Style"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="dotted">Dotted</option>
                <option value="none">None</option>
              </select>

              <input
                type="number"
                step="0.1"
                min="0"
                value={gridWidth}
                onChange={(e) => setGridWidth(parseFloat(e.target.value) || 0)}
                className="w-12 rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[11px] text-white"
                title="Grid Line Width (mm)"
              />
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left / Center: Interactive Spreadsheet Grid on Drafting Desk */}
          <div className="flex-1 overflow-auto p-6 bg-slate-200/90 flex flex-col items-start">
            {/* Quick Structure Controls */}
            <div className="flex items-center gap-3 mb-4 flex-wrap">
              <button
                onClick={handleAddRow}
                className="flex items-center gap-1.5 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 transition-colors"
              >
                <FiPlus className="w-3.5 h-3.5 text-blue-600" />
                <span>Add Row ({rows.length})</span>
              </button>

              <button
                onClick={handleAddColumn}
                className="flex items-center gap-1.5 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 transition-colors"
              >
                <FiPlus className="w-3.5 h-3.5 text-blue-600" />
                <span>Add Column ({colCount})</span>
              </button>

              <label className="flex items-center gap-1.5 rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={stripedRows}
                  onChange={(e) => setStripedRows(e.target.checked)}
                  className="rounded text-blue-600 h-3.5 w-3.5"
                />
                <span>Zebra Striping</span>
              </label>

              <div className="flex items-center gap-2 rounded-lg bg-white border border-slate-300 px-3 py-1 text-xs shadow-xs">
                <span className="text-slate-600 font-medium">Body Font (px):</span>
                <input
                  type="number"
                  min={6}
                  max={36}
                  value={tableFontSize}
                  onChange={(e) => setTableFontSize(Math.max(6, Math.min(36, parseInt(e.target.value, 10) || 10)))}
                  className="w-12 rounded border border-slate-300 px-1.5 py-0.5 text-xs font-semibold text-slate-800"
                />
                <span className="text-slate-300">|</span>
                <span className="text-slate-600 font-medium">Header (px):</span>
                <input
                  type="number"
                  min={6}
                  max={36}
                  value={headerFontSize}
                  onChange={(e) => setHeaderFontSize(Math.max(6, Math.min(36, parseInt(e.target.value, 10) || 11)))}
                  className="w-12 rounded border border-slate-300 px-1.5 py-0.5 text-xs font-semibold text-slate-800"
                />
              </div>

              <span className="text-xs text-slate-600 flex items-center gap-1 ml-2">
                <FiInfo className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Click any cell to edit text, merge rows/cols, or set custom borders.</span>
              </span>
            </div>

            {/* Table Grid View */}
            <div
              className="inline-block bg-white shadow-xl overflow-hidden transition-all"
              style={{
                borderRadius: `${borderRadius * 3.78}px`,
                borderTop: effectiveOuterTopRule,
                borderRight: effectiveOuterRightRule,
                borderBottom: effectiveOuterBottomRule,
                borderLeft: effectiveOuterLeftRule,
              }}
            >
              <table className="border-collapse">
                {/* Header Row */}
                {showHeader && (
                  <thead>
                    <tr style={{ backgroundColor: headerBg, color: headerColor }}>
                      <th
                        className="w-10 p-2 text-center text-[10px] text-slate-400"
                        style={{
                          borderBottom: effectiveGridHRule,
                          borderRight: effectiveGridVRule,
                        }}
                      >
                        #
                      </th>
                      {headers.map((h, colIdx) => (
                        <th
                          key={`head-${colIdx}`}
                          className="p-2 text-left min-w-[130px]"
                          style={{
                            borderBottom: effectiveGridHRule,
                            borderRight: colIdx < headers.length - 1 ? effectiveGridVRule : "none",
                          }}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <input
                              type="text"
                              value={h}
                              onChange={(e) => handleHeaderChange(colIdx, e.target.value)}
                              className="w-full bg-transparent font-bold focus:outline-none focus:ring-1 focus:ring-blue-400 rounded px-1"
                              style={{ color: headerColor, fontSize: `${headerFontSize}px` }}
                            />
                            {headers.length > 1 && (
                              <button
                                onClick={() => handleRemoveColumn(colIdx)}
                                className="text-red-300 hover:text-red-100 p-0.5 rounded transition-colors"
                                title="Delete Column"
                              >
                                <FiX className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                )}

                {/* Data Rows */}
                <tbody>
                  {rows.map((row, rowIdx) => {
                    const isEvenRow = rowIdx % 2 === 1;
                    const defaultRowBg = stripedRows && isEvenRow ? "#f8fafc" : "#ffffff";

                    return (
                      <tr key={`row-${rowIdx}`} style={{ backgroundColor: defaultRowBg }}>
                        {/* Row Header / Action */}
                        <td className="w-10 p-2 text-center text-[10px] text-slate-400 border border-slate-300 bg-slate-100 font-mono">
                          <div className="flex items-center justify-center gap-1">
                            <span>{rowIdx + 1}</span>
                            {rows.length > 1 && (
                              <button
                                onClick={() => handleRemoveRow(rowIdx)}
                                className="text-red-400 hover:text-red-600 p-0.5 rounded transition-colors"
                                title="Delete Row"
                              >
                                <FiX className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Cell Columns */}
                        {row.map((cell, colIdx) => {
                          if (cell.isMerged) return null; // Consumed by colSpan / rowSpan

                          const isSelected =
                            selectedCellPos?.row === rowIdx && selectedCellPos?.col === colIdx;
                          const cSpan = cell.colSpan || 1;
                          const rSpan = cell.rowSpan || 1;
                          const hasMerge = cSpan > 1 || rSpan > 1;

                          // Compute cell border inline styles using strictly directional borders + separate grid colors
                          const hasSideBorders = Boolean(cell.borderTop || cell.borderBottom || cell.borderLeft || cell.borderRight);
                          const hasCustomCellBorder = Boolean(cell.borderStyle || cell.borderWidth !== undefined || cell.borderColor);

                          const isLastRow = rowIdx + rSpan >= rows.length;
                          const isLastCol = colIdx + cSpan >= colCount;

                          let cellBorderStyles: React.CSSProperties = {
                            borderTop: "none",
                            borderLeft: "none",
                            borderBottom: !isLastRow ? effectiveGridHRule : "none",
                            borderRight: !isLastCol ? effectiveGridVRule : "none",
                          };

                          if (hasSideBorders || hasCustomCellBorder) {
                            const defW = `${(cell.borderWidth !== undefined ? cell.borderWidth : gridWidth) * 3.78}px`;
                            const defS = cell.borderStyle || gridStyle || "solid";
                            const defC = cell.borderColor || gridColor || "#cbd5e1";
                            const fallbackSide = defS === "none" ? "none" : `${defW} ${defS} ${defC}`;

                            cellBorderStyles = {
                              borderTop: cell.borderTop !== undefined ? cell.borderTop : fallbackSide,
                              borderBottom: cell.borderBottom !== undefined ? cell.borderBottom : fallbackSide,
                              borderLeft: cell.borderLeft !== undefined ? cell.borderLeft : fallbackSide,
                              borderRight: cell.borderRight !== undefined ? cell.borderRight : fallbackSide,
                            };
                          }

                          const cellPadTop = (cell.paddingTop !== undefined ? cell.paddingTop : cellPadding) * 3.78;
                          const cellPadRight = (cell.paddingRight !== undefined ? cell.paddingRight : cellPadding) * 3.78;
                          const cellPadBottom = (cell.paddingBottom !== undefined ? cell.paddingBottom : cellPadding) * 3.78;
                          const cellPadLeft = (cell.paddingLeft !== undefined ? cell.paddingLeft : cellPadding) * 3.78;

                          return (
                            <td
                              key={`cell-${rowIdx}-${colIdx}`}
                              colSpan={cSpan}
                              rowSpan={rSpan}
                              onClick={() => setSelectedCellPos({ row: rowIdx, col: colIdx })}
                              className={`min-w-[130px] cursor-pointer transition-all relative ${
                                isSelected
                                  ? "ring-2 ring-blue-600 ring-inset bg-blue-50/70"
                                  : "hover:bg-slate-50"
                              }`}
                              style={{
                                backgroundColor: cell.backgroundColor && cell.backgroundColor !== "transparent" ? cell.backgroundColor : (stripedRows && isEvenRow ? "#f8fafc" : "transparent"),
                                textAlign: cell.align || "left",
                                paddingTop: `${cellPadTop}px`,
                                paddingRight: `${cellPadRight}px`,
                                paddingBottom: `${cellPadBottom}px`,
                                paddingLeft: `${cellPadLeft}px`,
                                ...cellBorderStyles,
                              }}
                            >
                              {hasMerge && (
                                <span className="absolute top-1 right-1 px-1 py-0.2 bg-blue-100 text-blue-700 text-[9px] font-bold rounded">
                                  {cSpan}×{rSpan}
                                </span>
                              )}

                              {cell.type === "image" ? (
                                <div className="flex flex-col items-center justify-center p-1 min-h-[40px]">
                                  {cell.imageUrl ? (
                                    <img
                                      src={cell.imageUrl}
                                      alt="Cell Image"
                                      className="max-h-12 max-w-full object-contain rounded"
                                    />
                                  ) : (
                                    <span className="flex items-center justify-center gap-1 text-xs text-blue-600 font-medium">
                                      <FiImage className="w-3.5 h-3.5" />
                                      <span>Pick Image</span>
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div
                                  className={`whitespace-pre-wrap ${
                                    cell.fontWeight === "bold" ? "font-bold" : "font-normal"
                                  }`}
                                  style={{
                                    color: cell.color || "#0f172a",
                                    fontSize: `${cell.fontSize || tableFontSize}px`,
                                  }}
                                >
                                  {cell.content || (
                                    <span className="text-slate-300 italic text-[11px]">
                                      (empty cell)
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Active Cell & Row/Col Architecture Inspector */}
          <div className="w-88 border-l border-slate-200 bg-slate-50/70 p-5 flex flex-col justify-between overflow-y-auto">
            {selectedCellPos && activeCell ? (
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold uppercase tracking-wider">
                      Cell Inspector
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">
                      Row {selectedCellPos.row + 1}, Column {selectedCellPos.col + 1}
                    </h3>
                  </div>
                  {(activeCell.colSpan! > 1 || activeCell.rowSpan! > 1) && (
                    <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
                      Merged ({activeCell.colSpan || 1}×{activeCell.rowSpan || 1})
                    </span>
                  )}
                </div>

                {/* 1. Merge & Span Options */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <FiLayers className="w-3.5 h-3.5 text-blue-600" />
                      <span>Merge & Cell Span</span>
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {activeCell.colSpan || 1} col × {activeCell.rowSpan || 1} row
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={handleMergeRight}
                      disabled={(selectedCellPos.col + (activeCell.colSpan || 1)) >= colCount}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 py-1.5 px-2 font-medium text-slate-700 disabled:opacity-40 transition-colors"
                      title="Merge with adjacent column to the right"
                    >
                      <FiArrowRight className="w-3.5 h-3.5 text-blue-600" />
                      <span>Merge Right</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleMergeDown}
                      disabled={(selectedCellPos.row + (activeCell.rowSpan || 1)) >= rows.length}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 py-1.5 px-2 font-medium text-slate-700 disabled:opacity-40 transition-colors"
                      title="Merge with row below"
                    >
                      <FiArrowDown className="w-3.5 h-3.5 text-blue-600" />
                      <span>Merge Down</span>
                    </button>
                  </div>

                  {(activeCell.colSpan! > 1 || activeCell.rowSpan! > 1) && (
                    <button
                      type="button"
                      onClick={handleUnmerge}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 py-1 text-xs font-semibold text-red-700 transition-colors"
                    >
                      <FiMinimize2 className="w-3.5 h-3.5" />
                      <span>Split / Reset Merge</span>
                    </button>
                  )}
                </div>

                {/* 2. Flexible Border Modification */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <FiSliders className="w-3.5 h-3.5 text-blue-600" />
                      <span>Border Customization</span>
                    </label>
                  </div>

                  {/* Cell Individual Side Checkboxes */}
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Show Cell Borders (Any Combination)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 text-xs mb-2.5">
                      {[
                        { key: "borderTop" as const, label: "Top Border" },
                        { key: "borderRight" as const, label: "Right Border" },
                        { key: "borderBottom" as const, label: "Bottom Border" },
                        { key: "borderLeft" as const, label: "Left Border" },
                      ].map((side) => {
                        const rawVal = activeCell[side.key];
                        const isSideChecked =
                          rawVal !== undefined
                            ? rawVal !== "none"
                            : activeCell.borderStyle !== "none";
                        return (
                          <label
                            key={side.key}
                            className="flex items-center gap-2 rounded border border-slate-200 bg-slate-50 px-2 py-1.5 cursor-pointer hover:bg-blue-50/50 select-none"
                          >
                            <input
                              type="checkbox"
                              checked={isSideChecked}
                              onChange={(e) =>
                                handleToggleCellBorderSide(side.key, e.target.checked)
                              }
                              className="rounded text-blue-600 h-3.5 w-3.5 cursor-pointer"
                            />
                            <span className="text-[11px] font-medium text-slate-700">
                              {side.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Border Quick Presets */}
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Border Presets
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => handleApplyBorderPreset("all")}
                        className="py-1 px-1.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-center font-medium"
                      >
                        All Borders
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyBorderPreset("none")}
                        className="py-1 px-1.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-center font-medium"
                      >
                        No Border
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyBorderPreset("bottom")}
                        className="py-1 px-1.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-center font-medium"
                      >
                        Bottom Only
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyBorderPreset("topBottom")}
                        className="py-1 px-1.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-center font-medium"
                      >
                        Top + Bottom
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyBorderPreset("leftRight")}
                        className="py-1 px-1.5 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-center font-medium"
                      >
                        Left + Right
                      </button>
                    </div>
                  </div>

                  {/* Custom Border Styling for this Cell */}
                  <div className="grid grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-100">
                    <div>
                      <label className="block text-slate-500 text-[10px] mb-1">Style</label>
                      <select
                        value={activeCell.borderStyle || borderStyle}
                        onChange={(e) =>
                          handleCellBorderStyleChange(e.target.value as any)
                        }
                        className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                      >
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                        <option value="double">Double</option>
                        <option value="none">None</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-500 text-[10px] mb-1">Width (mm)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={activeCell.borderWidth !== undefined ? activeCell.borderWidth : borderWidth}
                        onChange={(e) =>
                          handleCellBorderWidthChange(parseFloat(e.target.value) || 0)
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-500 text-[10px] mb-1">Color</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="color"
                          value={activeCell.borderColor || borderColor || "#cbd5e1"}
                          onChange={(e) => handleCellBorderColorChange(e.target.value)}
                          className="h-7 w-7 rounded border border-slate-300 p-0.5 cursor-pointer bg-white"
                        />
                        <span className="text-[9px] font-mono text-slate-500 uppercase truncate">
                          {activeCell.borderColor || borderColor}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Batch Tools for Row & Column */}
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <button
                      type="button"
                      onClick={handleApplyToRow}
                      className="w-full text-left px-2 py-1 rounded bg-slate-100 hover:bg-blue-50 text-[11px] font-medium text-slate-700 hover:text-blue-700 transition-colors"
                    >
                      ⚡ Apply cell border/bg to entire Row {selectedCellPos.row + 1}
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyToColumn}
                      className="w-full text-left px-2 py-1 rounded bg-slate-100 hover:bg-blue-50 text-[11px] font-medium text-slate-700 hover:text-blue-700 transition-colors"
                    >
                      ⚡ Apply cell border/bg to entire Column {selectedCellPos.col + 1}
                    </button>
                  </div>
                </div>

                {/* 3. Cell Content Type & Editor */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">
                      Cell Content
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                            type: "text",
                          })
                        }
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold border transition-all ${
                          activeCell.type !== "image"
                            ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <FiType className="w-3.5 h-3.5" />
                        <span>Text</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                            type: "image",
                          })
                        }
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold border transition-all ${
                          activeCell.type === "image"
                            ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <FiImage className="w-3.5 h-3.5" />
                        <span>Image</span>
                      </button>
                    </div>
                  </div>

                  {/* If Text Cell */}
                  {activeCell.type !== "image" ? (
                    <div className="space-y-3">
                      <div>
                        <textarea
                          rows={3}
                          value={activeCell.content || ""}
                          onChange={(e) =>
                            handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                              content: e.target.value,
                            })
                          }
                          placeholder="Type cell text..."
                          className="w-full rounded-lg border border-slate-300 p-2 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      {/* Searchable Dynamic Token Picker */}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Insert Dynamic Token
                        </label>
                        <TokenPicker
                          mode="insert"
                          compact
                          buttonLabel="+ Search & Insert Token"
                          showManageButton
                          onSelect={(key) => {
                            const current = activeCell.content || "";
                            handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                              content: current ? `${current} {{ ${key} }}` : `{{ ${key} }}`,
                            });
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-slate-500 text-[11px] mb-1">Align</label>
                          <select
                            value={activeCell.align || "left"}
                            onChange={(e) =>
                              handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                                align: e.target.value as any,
                              })
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-500 text-[11px] mb-1">Weight</label>
                          <select
                            value={activeCell.fontWeight || "normal"}
                            onChange={(e) =>
                              handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                                fontWeight: e.target.value as any,
                              })
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            <option value="normal">Normal</option>
                            <option value="bold">Bold</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-500 text-[11px] mb-1">Font (px)</label>
                          <input
                            type="number"
                            min={6}
                            max={48}
                            value={activeCell.fontSize ?? ""}
                            placeholder={String(tableFontSize)}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                                fontSize: raw ? Math.max(6, Math.min(48, parseInt(raw, 10) || tableFontSize)) : undefined,
                              });
                            }}
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-slate-500 text-[11px] mb-1">Text Color</label>
                          <input
                            type="color"
                            value={activeCell.color || "#0f172a"}
                            onChange={(e) =>
                              handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                                color: e.target.value,
                              })
                            }
                            className="h-7 w-full rounded border border-slate-300 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-slate-500 text-[11px]">Background</label>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                                  backgroundColor: "transparent",
                                })
                              }
                              className="text-[10px] text-blue-600 hover:underline"
                            >
                              Clear
                            </button>
                          </div>
                          <input
                            type="color"
                            value={activeCell.backgroundColor && activeCell.backgroundColor !== "transparent" ? activeCell.backgroundColor : "#ffffff"}
                            onChange={(e) =>
                              handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                                backgroundColor: e.target.value,
                              })
                            }
                            className="h-7 w-full rounded border border-slate-300 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* If Image Cell */
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() =>
                          openAssetPicker((asset) => {
                            handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                              type: "image",
                              imageUrl: asset.secureUrl,
                              assetId: asset.id,
                            });
                          })
                        }
                        className="w-full rounded-lg bg-blue-50 border border-blue-200 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <FiImage className="w-4 h-4" />
                        <span>Select from Asset Library</span>
                      </button>

                      {activeCell.imageUrl && (
                        <div className="flex flex-col items-center justify-center p-3 bg-slate-50 rounded-lg border border-slate-200">
                          <img
                            src={activeCell.imageUrl}
                            alt="Cell preview"
                            className="max-h-24 max-w-full object-contain rounded bg-white shadow-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                                imageUrl: "",
                                assetId: undefined,
                              })
                            }
                            className="text-[11px] text-red-600 hover:underline mt-2"
                          >
                            Remove Image
                          </button>
                        </div>
                      )}

                      <div>
                        <label className="block text-slate-500 text-[11px] mb-1">Or Direct Image URL</label>
                        <input
                          type="text"
                          value={activeCell.imageUrl || ""}
                          onChange={(e) =>
                            handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                              type: "image",
                              imageUrl: e.target.value,
                            })
                          }
                          placeholder="https://..."
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {/* 4-Side Cell Padding (Applies to Text & Image Cells) */}
                  <div className="pt-3 border-t border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Cell Padding (mm) — Any Side
                      </label>
                      <span className="text-[10px] text-slate-400">Default: {cellPadding}mm</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { key: "paddingTop", label: "Top" },
                          { key: "paddingRight", label: "Right" },
                          { key: "paddingBottom", label: "Bottom" },
                          { key: "paddingLeft", label: "Left" },
                        ] as const
                      ).map((side) => (
                        <div key={side.key}>
                          <span className="block text-[9px] text-slate-500 mb-0.5">{side.label}</span>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={activeCell[side.key] ?? ""}
                            placeholder={String(cellPadding)}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                                [side.key]: raw === "" ? undefined : Math.max(0, parseFloat(raw) || 0),
                              });
                            }}
                            className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center text-slate-400 p-6">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mb-3 text-slate-400">
                  <FiMousePointer className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-slate-700">Select any cell</p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
                  Click on a table cell to merge columns or rows, adjust borders, format text, or insert images.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
