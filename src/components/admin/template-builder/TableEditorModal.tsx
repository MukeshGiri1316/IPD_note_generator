"use client";

import React, { useState, useEffect } from "react";
import { TableProperties, TableCell } from "@/types/template-builder";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";

interface TableEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  properties: TableProperties;
  onSave: (props: Partial<TableProperties>) => void;
}

function normalizeCell(cell: any): TableCell {
  if (typeof cell === "string") {
    return { type: "text", content: cell, align: "left" };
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
      color: cell.color,
      backgroundColor: cell.backgroundColor,
    };
  }
  return { type: "text", content: "", align: "left" };
}

export default function TableEditorModal({
  isOpen,
  onClose,
  properties,
  onSave,
}: TableEditorModalProps) {
  const { openAssetPicker } = useTemplateBuilderStore();

  const [showHeader, setShowHeader] = useState<boolean>(properties.showHeader !== false);
  const [headers, setHeaders] = useState<string[]>(properties.headers || ["Col 1", "Col 2", "Col 3"]);
  const [rows, setRows] = useState<TableCell[][]>(() => {
    const rawRows = properties.rows || [
      ["Cell 1", "Cell 2", "Cell 3"],
      ["Cell 4", "Cell 5", "Cell 6"],
    ];
    return rawRows.map((r: any) =>
      Array.isArray(r)
        ? r.map(normalizeCell)
        : Object.values(r || {}).map(normalizeCell)
    );
  });

  // Table styles
  const [borderColor, setBorderColor] = useState<string>(properties.borderColor || "#94a3b8");
  const [borderWidth, setBorderWidth] = useState<number>(properties.borderWidth ?? 0.5);
  const [borderStyle, setBorderStyle] = useState<string>(properties.borderStyle || "solid");
  const [borderRadius, setBorderRadius] = useState<number>(properties.borderRadius ?? 2);
  const [cellPadding, setCellPadding] = useState<number>(properties.cellPadding ?? 2);
  const [headerBg, setHeaderBg] = useState<string>(properties.headerBg || "#f1f5f9");
  const [headerColor, setHeaderColor] = useState<string>(properties.headerColor || "#0f172a");

  // Selected cell for detailed editing in modal
  const [selectedCellPos, setSelectedCellPos] = useState<{ row: number; col: number } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setShowHeader(properties.showHeader !== false);
      setHeaders(properties.headers && properties.headers.length > 0 ? [...properties.headers] : ["Col 1", "Col 2", "Col 3"]);
      const rawRows = properties.rows || [
        ["Cell 1", "Cell 2", "Cell 3"],
        ["Cell 4", "Cell 5", "Cell 6"],
      ];
      setRows(
        rawRows.map((r: any) =>
          Array.isArray(r)
            ? r.map(normalizeCell)
            : Object.values(r || {}).map(normalizeCell)
        )
      );
      setBorderColor(properties.borderColor || "#94a3b8");
      setBorderWidth(properties.borderWidth ?? 0.5);
      setBorderStyle(properties.borderStyle || "solid");
      setBorderRadius(properties.borderRadius ?? 2);
      setCellPadding(properties.cellPadding ?? 2);
      setHeaderBg(properties.headerBg || "#f1f5f9");
      setHeaderColor(properties.headerColor || "#0f172a");
      setSelectedCellPos(null);
    }
  }, [isOpen, properties]);

  if (!isOpen) return null;

  const colCount = Math.max(headers.length, rows[0]?.length || 1);

  // Column operations
  const handleAddColumn = () => {
    setHeaders((prev) => [...prev, `Col ${prev.length + 1}`]);
    setRows((prev) =>
      prev.map((r) => [...r, { type: "text", content: "", align: "left" }])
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
      const next = [...prev];
      const row = [...next[rowIdx]];
      row[colIdx] = { ...row[colIdx], ...updates };
      next[rowIdx] = row;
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

  const handleSaveAndApply = () => {
    onSave({
      showHeader,
      headers,
      rows,
      borderColor,
      borderWidth,
      borderStyle: borderStyle as any,
      borderRadius,
      cellPadding,
      headerBg,
      headerColor,
    });
    onClose();
  };

  const activeCell =
    selectedCellPos &&
    rows[selectedCellPos.row] &&
    rows[selectedCellPos.row][selectedCellPos.col]
      ? rows[selectedCellPos.row][selectedCellPos.col]
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Interactive Table Designer & Editor
            </h2>
            <p className="text-xs text-slate-500">
              Add rows, columns, adjust borders, and easily set text or images per cell
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleSaveAndApply}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-700 transition-colors"
            >
              Apply to Canvas ✓
            </button>
            <button
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Global Table Style Controls Bar */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 bg-slate-50 border-b border-slate-200 px-6 py-3 text-xs">
          <div>
            <label className="block text-slate-600 font-medium mb-1">Border Style</label>
            <select
              value={borderStyle}
              onChange={(e) => setBorderStyle(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-slate-800 focus:outline-none"
            >
              <option value="solid">Solid</option>
              <option value="dashed">Dashed</option>
              <option value="dotted">Dotted</option>
              <option value="double">Double</option>
              <option value="none">None</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-600 font-medium mb-1">Border Color</label>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={borderColor}
                onChange={(e) => setBorderColor(e.target.value)}
                className="h-7 w-7 rounded border border-slate-300 cursor-pointer"
              />
              <input
                type="text"
                value={borderColor}
                onChange={(e) => setBorderColor(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-600 font-medium mb-1">Border Width (mm)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={borderWidth}
              onChange={(e) => setBorderWidth(parseFloat(e.target.value) || 0)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            />
          </div>

          <div>
            <label className="block text-slate-600 font-medium mb-1">Corner Radius (mm)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={borderRadius}
              onChange={(e) => setBorderRadius(parseFloat(e.target.value) || 0)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            />
          </div>

          <div>
            <label className="block text-slate-600 font-medium mb-1">Cell Padding (mm)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={cellPadding}
              onChange={(e) => setCellPadding(parseFloat(e.target.value) || 0)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1"
            />
          </div>

          <div>
            <label className="block text-slate-600 font-medium mb-1">Header Background</label>
            <div className="flex items-center gap-1.5">
              <input
                type="color"
                value={headerBg}
                onChange={(e) => setHeaderBg(e.target.value)}
                className="h-7 w-7 rounded border border-slate-300 cursor-pointer"
              />
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showHeader}
                  onChange={(e) => setShowHeader(e.target.checked)}
                  className="rounded text-blue-600 h-3.5 w-3.5"
                />
                <span className="text-[11px] text-slate-700">Show</span>
              </label>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left / Center: Interactive Spreadsheet Grid */}
          <div className="flex-1 overflow-auto p-6 bg-slate-100 flex flex-col items-start">
            {/* Quick Structure Controls */}
            <div className="flex items-center gap-3 mb-4">
              <button
                onClick={handleAddRow}
                className="flex items-center gap-1 rounded-md bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
              >
                <span>➕</span>
                <span>Add Row ({rows.length})</span>
              </button>

              <button
                onClick={handleAddColumn}
                className="flex items-center gap-1 rounded-md bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
              >
                <span>➕</span>
                <span>Add Column ({colCount})</span>
              </button>

              <span className="text-xs text-slate-500">
                💡 Click any cell to customize its text or convert it into an image!
              </span>
            </div>

            {/* Table Grid View */}
            <div
              className="inline-block bg-white shadow-md overflow-hidden transition-all"
              style={{
                borderRadius: `${borderRadius * 3.78}px`,
                border: `${borderWidth * 3.78}px ${borderStyle} ${borderColor}`,
              }}
            >
              <table className="border-collapse">
                {/* Header Row */}
                {showHeader && (
                  <thead>
                    <tr style={{ backgroundColor: headerBg }}>
                      <th className="w-10 p-2 text-center text-[10px] text-slate-400 border border-slate-200">
                        #
                      </th>
                      {headers.map((h, colIdx) => (
                        <th
                          key={`head-${colIdx}`}
                          className="p-2 border border-slate-200 text-left min-w-[130px]"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <input
                              type="text"
                              value={h}
                              onChange={(e) => handleHeaderChange(colIdx, e.target.value)}
                              className="w-full bg-transparent font-bold text-xs focus:bg-white focus:outline-none px-1 rounded"
                              style={{ color: headerColor }}
                            />
                            {headers.length > 1 && (
                              <button
                                onClick={() => handleRemoveColumn(colIdx)}
                                className="text-red-400 hover:text-red-600 text-[10px] px-1"
                                title="Delete Column"
                              >
                                ✕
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
                  {rows.map((row, rowIdx) => (
                    <tr key={`row-${rowIdx}`}>
                      {/* Row Header / Action */}
                      <td className="w-10 p-2 text-center text-[10px] text-slate-400 border border-slate-200 bg-slate-50">
                        <div className="flex items-center justify-center gap-1">
                          <span>{rowIdx + 1}</span>
                          {rows.length > 1 && (
                            <button
                              onClick={() => handleRemoveRow(rowIdx)}
                              className="text-red-400 hover:text-red-600 text-[10px]"
                              title="Delete Row"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Cell Columns */}
                      {row.map((cell, colIdx) => {
                        const isSelected =
                          selectedCellPos?.row === rowIdx && selectedCellPos?.col === colIdx;

                        return (
                          <td
                            key={`cell-${rowIdx}-${colIdx}`}
                            onClick={() => setSelectedCellPos({ row: rowIdx, col: colIdx })}
                            className={`min-w-[130px] p-2 border border-slate-200 cursor-pointer transition-all ${
                              isSelected
                                ? "ring-2 ring-blue-500 ring-inset bg-blue-50/50"
                                : "hover:bg-slate-50"
                            }`}
                            style={{
                              backgroundColor: cell.backgroundColor || undefined,
                              textAlign: cell.align || "left",
                            }}
                          >
                            {cell.type === "image" ? (
                              <div className="flex flex-col items-center justify-center p-1 min-h-[40px]">
                                {cell.imageUrl ? (
                                  <img
                                    src={cell.imageUrl}
                                    alt="Cell Image"
                                    className="max-h-10 max-w-full object-contain rounded"
                                  />
                                ) : (
                                  <span className="text-xs text-blue-600 font-medium">
                                    🖼️ [Pick Image]
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div
                                className={`text-xs whitespace-pre-wrap ${
                                  cell.fontWeight === "bold" ? "font-bold" : "font-normal"
                                }`}
                                style={{
                                  color: cell.color || "#1e293b",
                                  fontSize: cell.fontSize ? `${cell.fontSize}pt` : "9pt",
                                }}
                              >
                                {cell.content || (
                                  <span className="text-slate-300 italic">Empty</span>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Active Cell Inspector */}
          <div className="w-80 border-l border-slate-200 bg-white p-5 flex flex-col justify-between overflow-y-auto">
            {selectedCellPos && activeCell ? (
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    Cell Inspector
                  </div>
                  <h3 className="text-sm font-bold text-slate-800 mt-0.5">
                    Row {selectedCellPos.row + 1}, Column {selectedCellPos.col + 1}
                  </h3>
                </div>

                {/* Cell Type (Text vs Image) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Cell Content Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                          type: "text",
                        })
                      }
                      className={`rounded-md py-1.5 text-xs font-semibold border transition-all ${
                        activeCell.type !== "image"
                          ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      🔤 Text
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                          type: "image",
                        })
                      }
                      className={`rounded-md py-1.5 text-xs font-semibold border transition-all ${
                        activeCell.type === "image"
                          ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      🖼️ Image
                    </button>
                  </div>
                </div>

                {/* If Text Cell */}
                {activeCell.type !== "image" ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Cell Text Content
                      </label>
                      <textarea
                        rows={3}
                        value={activeCell.content || ""}
                        onChange={(e) =>
                          handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                            content: e.target.value,
                          })
                        }
                        placeholder="Type text or enter dynamic field..."
                        className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    {/* Quick Dynamic Token Dropdown */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Insert Patient Data Token
                      </label>
                      <select
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const current = activeCell.content || "";
                          handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                            content: current ? `${current} {{ ${e.target.value} }}` : `{{ ${e.target.value} }}`,
                          });
                          e.target.value = "";
                        }}
                        className="w-full rounded border border-blue-200 bg-blue-50/50 px-2 py-1 text-xs text-blue-900 focus:outline-none"
                      >
                        <option value="">-- Add Token --</option>
                        <option value="patient.name">Patient Name</option>
                        <option value="admission.ipdNumber">IPD Number</option>
                        <option value="patient.age">Age</option>
                        <option value="patient.gender">Gender</option>
                        <option value="admission.admissionDate">Admission Date</option>
                        <option value="clinical.primaryDiagnosis">Primary Diagnosis</option>
                        <option value="consultant.name">Consultant Name</option>
                        <option value="vitals.bp">Blood Pressure</option>
                        <option value="vitals.pulse">Pulse</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-slate-500 text-[11px] mb-1">Alignment</label>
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
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-slate-500 text-[11px] mb-1">Text Color</label>
                        <input
                          type="color"
                          value={activeCell.color || "#1e293b"}
                          onChange={(e) =>
                            handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                              color: e.target.value,
                            })
                          }
                          className="h-7 w-full rounded border border-slate-300 cursor-pointer"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-500 text-[11px] mb-1">Cell Background</label>
                        <input
                          type="color"
                          value={activeCell.backgroundColor || "#ffffff"}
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
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Cell Image
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          openAssetPicker((asset) => {
                            handleUpdateCell(selectedCellPos.row, selectedCellPos.col, {
                              imageUrl: asset.secureUrl,
                              assetId: asset.id,
                            });
                          })
                        }
                        className="w-full rounded-md bg-blue-50 border border-blue-200 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <span>🖼️</span>
                        <span>Select from Asset Library</span>
                      </button>
                    </div>

                    {activeCell.imageUrl && (
                      <div className="flex flex-col items-center justify-center p-3 bg-slate-50 rounded-lg border border-slate-200">
                        <img
                          src={activeCell.imageUrl}
                          alt="Cell image preview"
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
                            imageUrl: e.target.value,
                          })
                        }
                        placeholder="https://..."
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-500 text-[11px] mb-1">Alignment</label>
                      <select
                        value={activeCell.align || "center"}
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
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center text-slate-400 p-4">
                <span className="text-3xl mb-2">👆</span>
                <p className="text-xs font-semibold text-slate-600">Select any cell</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Click on a table cell to edit its text, change formatting, or make it an image.
                </p>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAndApply}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow hover:bg-blue-700"
              >
                Apply Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
