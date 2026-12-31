"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Stage, Layer, Rect, Text as KonvaText, Image as KonvaImage, Line as KonvaLine, Transformer, Group } from "react-konva";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { RichTextRun, TemplateComponentData } from "@/types/template-builder";
import {
  RunStyleState,
  applyStylePatchToEditorSelection,
  insertTokenIntoRichEditor,
  registerInlineRichBridge,
  rgbToHex,
  runsToEditableHtml,
  serializeDomToRuns,
} from "@/lib/template-builder/rich-text";

const MM_TO_PX = 3.7795275591;
const PX_TO_MM = 1 / MM_TO_PX;

let measureCtx: CanvasRenderingContext2D | null = null;
function measureTextWidth(
  text: string,
  fontSize: number,
  fontFamily: string,
  fontWeight: string,
  fontStyle: string
): number {
  if (typeof document === "undefined") return text.length * fontSize * 0.55;
  if (!measureCtx) {
    const canvas = document.createElement("canvas");
    measureCtx = canvas.getContext("2d");
  }
  if (!measureCtx) return text.length * fontSize * 0.55;
  measureCtx.font = `${fontStyle === "italic" ? "italic " : ""}${fontWeight === "bold" ? "bold " : ""}${fontSize}px ${fontFamily}`;
  return measureCtx.measureText(text).width;
}

interface PositionedRunToken {
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  fontFamily: string;
  fontStyleAttr: string;
  color: string;
  textDecoration?: string;
  backgroundColor?: string;
}

function RichTextKonva({
  runs,
  width,
  height,
  align,
  lineHeightMultiplier,
  defaults,
}: {
  runs: RichTextRun[];
  width: number;
  height: number;
  align: string;
  lineHeightMultiplier: number;
  defaults: {
    fontSize: number;
    fontFamily: string;
    fontWeight: string;
    fontStyle: string;
    color: string;
  };
}) {
  const positioned = useMemo(() => {
    interface RawSeg {
      text: string;
      width: number;
      fontSize: number;
      fontFamily: string;
      fontWeight: string;
      fontStyle: string;
      color: string;
      textDecoration?: string;
      backgroundColor?: string;
    }

    const lines: RawSeg[][] = [[]];

    const pushLine = () => lines.push([]);

    for (const run of runs) {
      const fontSize = run.fontSize || defaults.fontSize;
      const fontFamily = run.fontFamily || defaults.fontFamily;
      const fontWeight = run.fontWeight || defaults.fontWeight;
      const fontStyle = run.fontStyle || defaults.fontStyle;
      const color = run.color || defaults.color;

      const subLines = String(run.text || "").split("\n");
      subLines.forEach((lineStr, lineIdx) => {
        if (lineIdx > 0) pushLine();
        if (!lineStr) return;

        // Split into words and whitespace chunks preserving spacing
        const parts = lineStr.match(/(\S+|\s+)/g) || [];
        for (const part of parts) {
          const partW = measureTextWidth(part, fontSize, fontFamily, fontWeight, fontStyle);
          const curLine = lines[lines.length - 1];
          const curWidth = curLine.reduce((sum, s) => sum + s.width, 0);

          if (curWidth > 0 && curWidth + partW > width && part.trim().length > 0) {
            pushLine();
          }

          lines[lines.length - 1].push({
            text: part,
            width: partW,
            fontSize,
            fontFamily,
            fontWeight,
            fontStyle,
            color,
            textDecoration: run.textDecoration,
            backgroundColor: run.backgroundColor,
          });
        }
      });
    }

    const result: PositionedRunToken[] = [];
    let cursorY = 0;

    for (const lineSegs of lines) {
      const maxFs =
        lineSegs.length > 0
          ? Math.max(...lineSegs.map((s) => s.fontSize))
          : defaults.fontSize;
      const lineH = maxFs * (lineHeightMultiplier || 1.3);
      if (cursorY > height + 4) break;

      const totalW = lineSegs.reduce((sum, s) => sum + s.width, 0);
      let cursorX = 0;
      if (align === "center") cursorX = Math.max(0, (width - totalW) / 2);
      else if (align === "right") cursorX = Math.max(0, width - totalW);

      for (const seg of lineSegs) {
        const fontStyleAttr =
          seg.fontWeight === "bold" && seg.fontStyle === "italic"
            ? "bold italic"
            : seg.fontWeight === "bold"
            ? "bold"
            : seg.fontStyle === "italic"
            ? "italic"
            : "normal";

        // Baseline-align mixed font sizes cleanly on the same line
        const yOffset = cursorY + (maxFs - seg.fontSize) * 0.85;

        result.push({
          text: seg.text,
          x: cursorX,
          y: yOffset,
          width: seg.width + 1,
          fontSize: seg.fontSize,
          fontFamily: seg.fontFamily,
          fontStyleAttr,
          color: seg.color,
          textDecoration: seg.textDecoration,
          backgroundColor: seg.backgroundColor,
        });
        cursorX += seg.width;
      }

      cursorY += lineH;
    }

    return result;
  }, [runs, width, height, align, lineHeightMultiplier, defaults]);

  return (
    <Group listening={false}>
      {positioned.map((tok, i) => (
        <Group key={`rt-${i}`}>
          {tok.backgroundColor && (
            <Rect
              x={tok.x}
              y={tok.y}
              width={tok.width}
              height={tok.fontSize * 1.15}
              fill={tok.backgroundColor}
            />
          )}
          <KonvaText
            x={tok.x}
            y={tok.y}
            text={tok.text}
            fontSize={tok.fontSize}
            fontFamily={tok.fontFamily}
            fontStyle={tok.fontStyleAttr}
            fill={tok.color}
            textDecoration={tok.textDecoration && tok.textDecoration !== "none" ? tok.textDecoration : ""}
          />
        </Group>
      ))}
    </Group>
  );
}

function useHtmlImage(url: string) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!url) {
      setImage(null);
      return;
    }
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    img.onload = () => setImage(img);
    img.onerror = () => setImage(null);
  }, [url]);

  return [image];
}

// Snap helper
function snapToGrid(valueMm: number, gridSizeMm: number): number {
  return Math.round(valueMm / gridSizeMm) * gridSizeMm;
}

// Table Cell Image helper so images in table cells render accurately on canvas
function KonvaTableCellImage({
  url,
  x,
  y,
  width,
  height,
  align = "left",
}: {
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
  align?: string;
}) {
  const [img] = useHtmlImage(url);
  if (!url || !img) {
    return (
      <KonvaText
        text={url ? "Loading..." : "[Image]"}
        x={x}
        y={Math.max(y, y + (height - 10) / 2)}
        width={Math.max(4, width)}
        fontSize={9}
        fill="#64748b"
        align={align}
        ellipsis
      />
    );
  }
  const natW = img.naturalWidth || width;
  const natH = img.naturalHeight || height;
  const scale = Math.min(width / natW, height / natH);
  const drawW = Math.max(4, natW * scale);
  const drawH = Math.max(4, natH * scale);
  const drawX =
    align === "center"
      ? x + (width - drawW) / 2
      : align === "right"
      ? x + (width - drawW)
      : x;
  const drawY = y + Math.max(0, (height - drawH) / 2);

  return <KonvaImage image={img} x={drawX} y={drawY} width={drawW} height={drawH} />;
}

// Single Image Component for Konva
function CanvasImageItem({
  component,
  isSelected,
  isGroupChild,
  onSelect,
  onChange,
}: {
  component: TemplateComponentData;
  isSelected: boolean;
  isGroupChild?: boolean;
  onSelect: (e?: any) => void;
  onChange: (updates: Partial<TemplateComponentData>) => void;
}) {
  const shapeRef = useRef<any>(null);
  const imageUrl = component.asset?.secureUrl || component.properties?.url || "";
  const [image] = useHtmlImage(imageUrl);

  const x = component.position.x * MM_TO_PX;
  const y = component.position.y * MM_TO_PX;
  const width = component.dimensions.width * MM_TO_PX;
  const height = component.dimensions.height * MM_TO_PX;
  const p = component.properties || {};
  const padT = (p.paddingTop ?? 0) * MM_TO_PX;
  const padR = (p.paddingRight ?? 0) * MM_TO_PX;
  const padB = (p.paddingBottom ?? 0) * MM_TO_PX;
  const padL = (p.paddingLeft ?? 0) * MM_TO_PX;
  const bg = p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : "transparent";

  const showBorder = p.showBorder === true && p.borderStyle !== "none" && (p.borderWidth ?? 1) > 0;
  const borderWidth = showBorder ? (p.borderWidth ?? 1) : 0;
  const inset = showBorder ? borderWidth : 0;
  const innerW = Math.max(4, width - padL - padR - inset * 2);
  const innerH = Math.max(4, height - padT - padB - inset * 2);
  const boxX = padL + inset;
  const boxY = padT + inset;

  const fitMode = p.fit || "contain";
  let drawX = boxX;
  let drawY = boxY;
  let drawW = innerW;
  let drawH = innerH;

  if (image && image.naturalWidth > 0 && image.naturalHeight > 0 && fitMode !== "fill") {
    const natRatio = image.naturalWidth / image.naturalHeight;
    const boxRatio = innerW / innerH;
    if (fitMode === "contain") {
      if (natRatio > boxRatio) {
        drawW = innerW;
        drawH = innerW / natRatio;
        drawX = boxX;
        drawY = boxY + (innerH - drawH) / 2;
      } else {
        drawH = innerH;
        drawW = innerH * natRatio;
        drawX = boxX + (innerW - drawW) / 2;
        drawY = boxY;
      }
    } else if (fitMode === "cover") {
      if (natRatio > boxRatio) {
        drawH = innerH;
        drawW = innerH * natRatio;
        drawX = boxX + (innerW - drawW) / 2;
        drawY = boxY;
      } else {
        drawW = innerW;
        drawH = innerW / natRatio;
        drawX = boxX;
        drawY = boxY + (innerH - drawH) / 2;
      }
    }
  }

  return (
    <Group
      id={isGroupChild ? undefined : component.id}
      x={x}
      y={y}
      draggable={!isGroupChild}
      listening={!isGroupChild}
      onClick={(e) => {
        if (!isGroupChild) onSelect(e);
      }}
      onTap={(e) => {
        if (!isGroupChild) onSelect(e);
      }}
      onDragEnd={(e) => {
        if (isGroupChild) return;
        const newX = e.target.x() * PX_TO_MM;
        const newY = e.target.y() * PX_TO_MM;
        onChange({
          position: {
            x: Math.max(0, Math.round(newX * 10) / 10),
            y: Math.max(0, Math.round(newY * 10) / 10),
          },
        });
      }}
    >
      <Rect
        width={width}
        height={height}
        fill={bg}
        stroke={showBorder ? p.borderColor || "#cbd5e1" : undefined}
        strokeWidth={borderWidth}
        cornerRadius={p.borderRadius ?? 0}
      />
      {image ? (
        <Group clipX={boxX} clipY={boxY} clipWidth={innerW} clipHeight={innerH} listening={false}>
          <KonvaImage
            ref={shapeRef}
            image={image}
            x={drawX}
            y={drawY}
            width={Math.max(4, drawW)}
            height={Math.max(4, drawH)}
            opacity={p.opacity ?? 1}
          />
        </Group>
      ) : (
        <Group>
          <Rect
            ref={shapeRef}
            width={width}
            height={height}
            fill={bg}
            stroke="#94a3b8"
            strokeWidth={1}
            dash={[4, 4]}
          />
          <KonvaText
            text={component.type === "signature" ? (p.signerName || p.label || "Signature Placeholder") : "Image Placeholder"}
            x={boxX}
            y={boxY}
            width={Math.max(10, innerW)}
            height={Math.max(10, innerH)}
            align={p.align || "center"}
            verticalAlign="middle"
            fontSize={p.fontSize || 11}
            fontFamily={p.fontFamily || "Inter, sans-serif"}
            fontStyle={`${p.fontWeight === "bold" ? "bold " : ""}${p.fontStyle === "italic" ? "italic" : ""}`.trim() || "normal"}
            fill={p.color || "#64748b"}
          />
        </Group>
      )}
      {component.dataBinding?.isDynamic && (
        <Rect
          x={0}
          y={0}
          width={width}
          height={height}
          stroke="#3b82f6"
          strokeWidth={1}
          dash={[3, 3]}
          listening={false}
        />
      )}
    </Group>
  );
}

function CanvasTableItem({
  component,
  isSelected,
  isGroupChild,
  onSelect,
  onChange,
}: {
  component: TemplateComponentData;
  isSelected: boolean;
  isGroupChild?: boolean;
  onSelect: (e?: any) => void;
  onChange: (updates: Partial<TemplateComponentData>) => void;
}) {
  const shapeRef = useRef<any>(null);
  const x = component.position.x * MM_TO_PX;
  const y = component.position.y * MM_TO_PX;
  const width = component.dimensions.width * MM_TO_PX;
  const height = component.dimensions.height * MM_TO_PX;

  const p = component.properties || {};
  const showHeader = p.showHeader !== false;
  const headers: string[] = p.headers || ["Col 1", "Col 2", "Col 3"];
  const rawRows: any[] = p.rows || [
    ["Item 1", "Details 1", "Remark 1"],
    ["Item 2", "Details 2", "Remark 2"],
  ];

  const colCount = Math.max(
    1,
    showHeader ? headers.length : 0,
    ...rawRows.map((r: any) => (Array.isArray(r) ? r.length : 1))
  );
  const rowCount = Math.max(1, rawRows.length);
  const colWidthsArr: number[] =
    Array.isArray(p.colWidths) && p.colWidths.length === colCount
      ? p.colWidths
      : Array.from({ length: colCount }, () => 100 / colCount);
  const colWidthsPx = colWidthsArr.map((pct) => (pct / 100) * width);
  const colXArr: number[] = [];
  let accX = 0;
  for (let i = 0; i < colCount; i++) {
    colXArr.push(accX);
    accX += colWidthsPx[i] || 0;
  }

  // Header height (exact match to html-renderer.ts)
  const headerHeight = showHeader ? Math.min(26, height * 0.3) : 0;
  const rowHeight = (height - headerHeight) / rowCount;

  // Main Outer Border Settings (exact mm -> px conversion matching html-renderer.ts)
  const borderColor = p.borderColor || "#94a3b8";
  const borderWidth = Math.max(0.5, (p.borderWidth ?? 0.4) * MM_TO_PX);
  const borderStyle = p.borderStyle || "solid";
  const borderRadius = (p.borderRadius ?? 0) * MM_TO_PX;
  const outerHasStroke = borderStyle !== "none" && (p.borderWidth ?? 0.4) > 0;
  const outerDash = borderStyle === "dashed" ? [5, 5] : borderStyle === "dotted" ? [2, 2] : undefined;

  const showOuterTop = outerHasStroke && p.borderTop !== false;
  const showOuterRight = outerHasStroke && p.borderRight !== false;
  const showOuterBottom = outerHasStroke && p.borderBottom !== false;
  const showOuterLeft = outerHasStroke && p.borderLeft !== false;

  const outerTopColor = p.borderTopColor || borderColor;
  const outerRightColor = p.borderRightColor || borderColor;
  const outerBottomColor = p.borderBottomColor || borderColor;
  const outerLeftColor = p.borderLeftColor || borderColor;

  // Inner Grid Line Settings (Separate from Outer Border)
  const gridColor = p.gridColor || borderColor;
  const gridHColor = p.gridHorizontalColor || gridColor;
  const gridVColor = p.gridVerticalColor || gridColor;
  const gridWidth = Math.max(0.5, (p.gridWidth ?? p.borderWidth ?? 0.4) * MM_TO_PX);
  const gridStyle = p.gridStyle || borderStyle;
  const gridHasStroke = gridStyle !== "none" && (p.gridWidth ?? p.borderWidth ?? 0.4) > 0;
  const gridDash = gridStyle === "dashed" ? [5, 5] : gridStyle === "dotted" ? [2, 2] : undefined;

  const headerBg = p.headerBg || "#f1f5f9";
  const headerColor = p.headerColor || "#0f172a";

  return (
    <Group
      id={isGroupChild ? undefined : component.id}
      x={x}
      y={y}
      draggable={!isGroupChild}
      listening={!isGroupChild}
      onClick={(e) => {
        if (!isGroupChild) onSelect(e);
      }}
      onTap={(e) => {
        if (!isGroupChild) onSelect(e);
      }}
      onDragEnd={(e) => {
        if (isGroupChild) return;
        const newX = e.target.x() * PX_TO_MM;
        const newY = e.target.y() * PX_TO_MM;
        onChange({
          position: {
            x: Math.max(0, Math.round(newX * 10) / 10),
            y: Math.max(0, Math.round(newY * 10) / 10),
          },
        });
      }}
    >
      {/* Table Background (Transparent by default unless user picks a fill color) */}
      <Rect
        ref={shapeRef}
        width={width}
        height={height}
        fill={p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : "transparent"}
        cornerRadius={borderRadius}
      />

      {/* Header Row */}
      {showHeader && (
        <Group>
          <Rect
            x={0}
            y={0}
            width={width}
            height={headerHeight}
            fill={headerBg}
            cornerRadius={[borderRadius, borderRadius, 0, 0]}
          />
          {headers.map((h, colIdx) => {
            const cW = colWidthsPx[colIdx] || (width / colCount);
            const cX = colXArr[colIdx] ?? colIdx * cW;
            const hPadL = (p.paddingLeft ?? p.cellPadding ?? 1.5) * MM_TO_PX;
            const hPadR = (p.paddingRight ?? p.cellPadding ?? 1.5) * MM_TO_PX;
            return (
              <Group key={`th-${colIdx}`} x={cX} y={0}>
                <KonvaText
                  text={String(h || "")}
                  x={hPadL}
                  y={Math.max(2, (headerHeight - (p.headerFontSize || p.fontSize || 11) * 1.15) / 2)}
                  width={Math.max(6, cW - hPadL - hPadR)}
                  fontSize={p.headerFontSize || p.fontSize || 11}
                  fontFamily={p.fontFamily || "Inter, Arial, sans-serif"}
                  fontStyle="bold"
                  fill={headerColor}
                  ellipsis
                  wrap="none"
                />
                {gridHasStroke && p.cellBorderVertical !== false && colIdx < colCount - 1 && (
                  <KonvaLine
                    points={[cW, 0, cW, headerHeight]}
                    stroke={gridVColor}
                    strokeWidth={gridWidth}
                    dash={gridDash}
                  />
                )}
              </Group>
            );
          })}
          {/* Header bottom dividing line */}
          {gridHasStroke && p.cellBorderHorizontal !== false && (
            <KonvaLine
              points={[0, headerHeight, width, headerHeight]}
              stroke={gridHColor}
              strokeWidth={gridWidth}
              dash={gridDash}
            />
          )}
        </Group>
      )}

      {/* Data Rows */}
      {rawRows.map((row, rowIdx) => {
        const rowY = headerHeight + rowIdx * rowHeight;
        const cells = Array.isArray(row) ? row : Object.values(row || {});
        const defaultRowBg = p.stripedRows && rowIdx % 2 === 1 ? "#f8fafc" : null;

        return (
          <Group key={`tr-${rowIdx}`} y={rowY}>
            {defaultRowBg && (
              <Rect x={0} y={0} width={width} height={rowHeight} fill={defaultRowBg} listening={false} />
            )}
            {cells.slice(0, colCount).map((rawCell: any, colIdx: number) => {
              if (rawCell && rawCell.isMerged) return null; // Skip merged cell

              const isObj = rawCell && typeof rawCell === "object";
              const colSpan = isObj && rawCell.colSpan && rawCell.colSpan > 1 ? rawCell.colSpan : 1;
              const rowSpan = isObj && rawCell.rowSpan && rawCell.rowSpan > 1 ? rawCell.rowSpan : 1;
              let cellW = 0;
              for (let k = 0; k < colSpan; k++) {
                cellW += colWidthsPx[colIdx + k] || (width / colCount);
              }
              const cellH = rowHeight * rowSpan;

              const cellX = colXArr[colIdx] ?? colIdx * (width / colCount);
              const cellType = isObj && (rawCell.type === "image" || Boolean(rawCell.imageUrl)) ? "image" : "text";
              const cellBg = isObj && rawCell.backgroundColor && rawCell.backgroundColor !== "transparent" ? rawCell.backgroundColor : null;
              const cellContent = isObj ? String(rawCell.content || "") : String(rawCell || "");
              const cellAlign = isObj && rawCell.align ? rawCell.align : "left";

              const baseCellPad = p.cellPadding ?? 1.5;
              const padTPx = (isObj && rawCell.paddingTop !== undefined ? rawCell.paddingTop : p.paddingTop ?? baseCellPad) * MM_TO_PX;
              const padRPx = (isObj && rawCell.paddingRight !== undefined ? rawCell.paddingRight : p.paddingRight ?? baseCellPad) * MM_TO_PX;
              const padBPx = (isObj && rawCell.paddingBottom !== undefined ? rawCell.paddingBottom : p.paddingBottom ?? baseCellPad) * MM_TO_PX;
              const padLPx = (isObj && rawCell.paddingLeft !== undefined ? rawCell.paddingLeft : p.paddingLeft ?? baseCellPad) * MM_TO_PX;

              const cellFs = isObj && rawCell.fontSize ? rawCell.fontSize : p.fontSize || 10;
              const cellFf = (isObj && rawCell.fontFamily) || p.fontFamily || "Inter, Arial, sans-serif";
              const cellBold = (isObj && rawCell.fontWeight ? rawCell.fontWeight : p.fontWeight) === "bold";
              const cellItalic = (isObj && rawCell.fontStyle ? rawCell.fontStyle : p.fontStyle) === "italic";
              const cellStyleAttr =
                cellBold && cellItalic ? "bold italic" : cellBold ? "bold" : cellItalic ? "italic" : "normal";
              const cellDeco = (isObj && rawCell.textDecoration) || p.textDecoration || "";
              const cellColor = (isObj && rawCell.color) || p.color || "#1e293b";

              const showVertDivider =
                gridHasStroke &&
                p.cellBorderVertical !== false &&
                colIdx + colSpan - 1 < colCount - 1 &&
                rawCell?.borderRight !== "none";

              return (
                <Group key={`td-${rowIdx}-${colIdx}`} x={cellX}>
                  {/* Cell Background (transparent unless explicitly set) */}
                  {cellBg && (
                    <Rect
                      x={0}
                      y={0}
                      width={cellW}
                      height={cellH}
                      fill={cellBg}
                    />
                  )}

                  {/* Cell Content */}
                  {cellType === "image" ? (
                    <KonvaTableCellImage
                      url={(isObj && (rawCell.imageUrl || rawCell.url)) || ""}
                      x={padLPx}
                      y={padTPx}
                      width={Math.max(4, cellW - padLPx - padRPx)}
                      height={Math.max(4, cellH - padTPx - padBPx)}
                      align={cellAlign}
                    />
                  ) : (
                    <KonvaText
                      text={cellContent || " "}
                      x={padLPx}
                      y={Math.max(padTPx, padTPx + (Math.max(0, cellH - padTPx - padBPx) - cellFs * 1.2) / 2)}
                      width={Math.max(4, cellW - padLPx - padRPx)}
                      fontSize={cellFs}
                      fontFamily={cellFf}
                      fontStyle={cellStyleAttr}
                      textDecoration={cellDeco !== "none" ? cellDeco : ""}
                      fill={cellColor}
                      align={cellAlign}
                      ellipsis
                      wrap="none"
                    />
                  )}

                  {/* Vertical Column Grid Divider */}
                  {showVertDivider && (
                    <KonvaLine
                      points={[cellW, 0, cellW, cellH]}
                      stroke={rawCell?.borderColor || gridVColor}
                      strokeWidth={gridWidth}
                      dash={gridDash}
                    />
                  )}
                </Group>
              );
            })}

            {/* Horizontal Row Grid Divider */}
            {gridHasStroke && p.cellBorderHorizontal !== false && rowIdx < rowCount - 1 && (
              <KonvaLine
                points={[0, rowHeight, width, rowHeight]}
                stroke={gridHColor}
                strokeWidth={gridWidth}
                dash={gridDash}
              />
            )}
          </Group>
        );
      })}

      {/* Main Outer Table Frame (Top, Right, Bottom, Left controlled independently!) */}
      {showOuterTop && (
        <KonvaLine
          points={[0, 0, width, 0]}
          stroke={outerTopColor}
          strokeWidth={borderWidth}
          dash={outerDash}
          listening={false}
        />
      )}
      {showOuterRight && (
        <KonvaLine
          points={[width, 0, width, height]}
          stroke={outerRightColor}
          strokeWidth={borderWidth}
          dash={outerDash}
          listening={false}
        />
      )}
      {showOuterBottom && (
        <KonvaLine
          points={[0, height, width, height]}
          stroke={outerBottomColor}
          strokeWidth={borderWidth}
          dash={outerDash}
          listening={false}
        />
      )}
      {showOuterLeft && (
        <KonvaLine
          points={[0, 0, 0, height]}
          stroke={outerLeftColor}
          strokeWidth={borderWidth}
          dash={outerDash}
          listening={false}
        />
      )}

      {/* Dynamic Data Indicator Badge */}
      {component.dataBinding?.isDynamic && (
        <Rect
          width={width}
          height={height}
          stroke="#2563eb"
          strokeWidth={1}
          dash={[3, 3]}
          listening={false}
        />
      )}
    </Group>
  );
}

// Single Component Renderer
function CanvasComponentItem({
  component,
  isSelected,
  isGroupChild,
  onSelect,
  onDoubleClick,
  onChange,
}: {
  component: TemplateComponentData;
  isSelected: boolean;
  isGroupChild?: boolean;
  onSelect: (e?: any) => void;
  onDoubleClick?: () => void;
  onChange: (updates: Partial<TemplateComponentData>) => void;
}) {
  const shapeRef = useRef<any>(null);
  const x = component.position.x * MM_TO_PX;
  const y = component.position.y * MM_TO_PX;
  const width = component.dimensions.width * MM_TO_PX;
  const height = component.dimensions.height * MM_TO_PX;

  const handleDragEnd = (e: any) => {
    if (isGroupChild) return;
    const newX = e.target.x() * PX_TO_MM;
    const newY = e.target.y() * PX_TO_MM;
    onChange({
      position: {
        x: Math.max(0, Math.round(newX * 10) / 10),
        y: Math.max(0, Math.round(newY * 10) / 10),
      },
    });
  };

  if (component.type === "card") {
    const p = component.properties || {};
    const children: TemplateComponentData[] = Array.isArray(p.children) ? p.children : [];
    const showBorder = p.showBorder !== false && p.borderStyle !== "none";
    const hasBorder = showBorder && (p.borderWidth ?? 0.5) > 0;
    const borderDash = p.borderStyle === "dashed" ? [5, 5] : p.borderStyle === "dotted" ? [2, 3] : undefined;
    const headerText = p.headerText || "";
    const headerH = headerText ? 7 * MM_TO_PX : 0;
    const padT = (p.paddingTop ?? p.padding ?? 0) * MM_TO_PX;
    const padR = (p.paddingRight ?? p.padding ?? 0) * MM_TO_PX;
    const padB = (p.paddingBottom ?? p.padding ?? 0) * MM_TO_PX;
    const padL = (p.paddingLeft ?? p.padding ?? 0) * MM_TO_PX;
    const innerW = Math.max(4, width - padL - padR);
    const innerH = Math.max(4, height - headerH - padT - padB);

    return (
      <Group
        id={isGroupChild ? undefined : component.id}
        x={x}
        y={y}
        draggable={!isGroupChild}
        listening={!isGroupChild}
        onClick={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onTap={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onDblClick={() => {
          if (!isGroupChild && onDoubleClick) onDoubleClick();
        }}
        onDragEnd={handleDragEnd}
      >
        <Rect
          ref={shapeRef}
          width={width}
          height={height}
          fill={p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : "transparent"}
          stroke={hasBorder ? p.borderColor || "#cbd5e1" : isSelected ? "#2563eb" : undefined}
          strokeWidth={hasBorder ? Math.max(0.8, (p.borderWidth ?? 0.5) * MM_TO_PX) : isSelected ? 1 : 0}
          dash={borderDash}
          cornerRadius={(p.borderRadius ?? 2) * MM_TO_PX}
        />
        {p.accentColor && (
          <Rect
            x={0}
            y={0}
            width={Math.max(3, 1.4 * MM_TO_PX)}
            height={height}
            fill={p.accentColor}
            cornerRadius={[(p.borderRadius ?? 2) * MM_TO_PX, 0, 0, (p.borderRadius ?? 2) * MM_TO_PX]}
            listening={false}
          />
        )}
        {headerText && (
          <Group listening={false}>
            <Rect
              x={0}
              y={0}
              width={width}
              height={headerH}
              fill={p.headerBg || "#1e293b"}
              cornerRadius={[(p.borderRadius ?? 2) * MM_TO_PX, (p.borderRadius ?? 2) * MM_TO_PX, 0, 0]}
            />
            <KonvaText
              x={3 * MM_TO_PX}
              y={Math.max(2, (headerH - (p.headerFontSize || 10) * 1.2) / 2)}
              width={Math.max(20, width - 6 * MM_TO_PX)}
              text={headerText}
              fontSize={p.headerFontSize || 10}
              fontStyle="bold"
              fontFamily={p.defaultFontFamily || "Inter, sans-serif"}
              fill={p.headerColor || "#ffffff"}
              ellipsis
            />
          </Group>
        )}
        {children.length === 0 && !headerText && (
          <KonvaText
            x={padL}
            y={padT}
            width={innerW}
            height={innerH}
            text="Blank Card Box — Double-click to edit"
            fontSize={10}
            fontFamily="Inter, sans-serif"
            fill="#94a3b8"
            align="center"
            verticalAlign="middle"
            listening={false}
          />
        )}
        <Group
          x={padL}
          y={headerH + padT}
          clipX={0}
          clipY={0}
          clipWidth={innerW}
          clipHeight={innerH}
        >
          {[...children]
            .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
            .map((child, idx) => {
              const inherit = child.properties?.inheritParentStyle !== false;
              const resolvedChild: TemplateComponentData = inherit
                ? {
                    ...child,
                    properties: {
                      ...child.properties,
                      color: p.defaultColor || child.properties?.color || "#0f172a",
                      fontSize: p.defaultFontSize || child.properties?.fontSize || 10,
                      fontFamily: p.defaultFontFamily || child.properties?.fontFamily || "Inter, sans-serif",
                    },
                  }
                : child;
              return (
                <CanvasComponentItem
                  key={child.id || `card-c-${idx}`}
                  component={resolvedChild}
                  isSelected={false}
                  isGroupChild={true}
                  onSelect={() => {}}
                  onChange={() => {}}
                />
              );
            })}
        </Group>
      </Group>
    );
  }

  if (component.type === "group") {
    const children: TemplateComponentData[] = Array.isArray(component.properties?.children)
      ? component.properties.children
      : [];
    const showBorder =
      component.properties?.showBorder === true &&
      component.properties?.borderStyle !== "none";

    return (
      <Group
        id={isGroupChild ? undefined : component.id}
        x={x}
        y={y}
        draggable={!isGroupChild}
        listening={!isGroupChild}
        onClick={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onTap={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onDragEnd={handleDragEnd}
      >
        <Rect
          ref={shapeRef}
          width={width}
          height={height}
          fill={component.properties?.backgroundColor || "transparent"}
          stroke={
            showBorder
              ? component.properties?.borderColor || "#cbd5e1"
              : isSelected
              ? "#6366f1"
              : undefined
          }
          strokeWidth={showBorder ? component.properties?.borderWidth ?? 1 : isSelected ? 1 : 0}
          dash={!showBorder && isSelected ? [4, 4] : undefined}
          cornerRadius={component.properties?.borderRadius ?? 0}
        />
        {[...children]
          .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
          .map((child, idx) => (
            <CanvasComponentItem
              key={child.id || `gc-${idx}`}
              component={child}
              isSelected={false}
              isGroupChild={true}
              onSelect={() => {}}
              onChange={() => {}}
            />
          ))}
      </Group>
    );
  }

  if (component.type === "image" || component.type === "signature") {
    return (
      <CanvasImageItem
        component={component}
        isSelected={isSelected}
        isGroupChild={isGroupChild}
        onSelect={onSelect}
        onChange={onChange}
      />
    );
  }

  if (component.type === "line") {
    const strokeStyle = component.properties?.strokeStyle || "solid";
    const lineDash = strokeStyle === "dashed" ? [5, 5] : strokeStyle === "dotted" ? [2, 3] : undefined;
    const strokeWidth = component.properties?.strokeWidth || 1;
    const hitPadding = 14; // Generous 28px grab and drag zone
    return (
      <Group
        id={isGroupChild ? undefined : component.id}
        x={x}
        y={y}
        draggable={!isGroupChild}
        listening={!isGroupChild}
        onClick={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onTap={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onDragEnd={handleDragEnd}
      >
        {/* Generous invisible hit box allowing smooth clicking and dragging */}
        <Rect
          x={0}
          y={-hitPadding}
          width={Math.max(width, 20)}
          height={hitPadding * 2 + strokeWidth}
          fill="transparent"
        />
        <KonvaLine
          ref={shapeRef}
          points={[0, 0, width, 0]}
          stroke={component.properties?.strokeColor || "#94a3b8"}
          strokeWidth={strokeWidth}
          hitStrokeWidth={Math.max(28, strokeWidth + 24)}
          dash={lineDash}
        />
        {/* Subtle highlight dashed boundary when selected so user clearly sees the line selection area */}
        {isSelected && (
          <Rect
            x={-2}
            y={-hitPadding}
            width={Math.max(width, 20) + 4}
            height={hitPadding * 2 + strokeWidth}
            stroke="#3b82f6"
            strokeWidth={1}
            dash={[4, 4]}
            fill="rgba(59, 130, 246, 0.06)"
            listening={false}
          />
        )}
      </Group>
    );
  }

  if (component.type === "rectangle") {
    const p = component.properties || {};
    const showBorder = p.showBorder !== false && p.borderStyle !== "none";
    const borderStyle = p.borderStyle || "solid";
    const rectDash = borderStyle === "dashed" ? [5, 5] : borderStyle === "dotted" ? [2, 3] : undefined;
    const hasBorder = showBorder && (p.borderWidth ?? 1) > 0;
    const padT = (p.paddingTop ?? 1.5) * MM_TO_PX;
    const padR = (p.paddingRight ?? 1.5) * MM_TO_PX;
    const padB = (p.paddingBottom ?? 1.5) * MM_TO_PX;
    const padL = (p.paddingLeft ?? 1.5) * MM_TO_PX;
    const rectStyleAttr = `${p.fontWeight === "bold" ? "bold " : ""}${p.fontStyle === "italic" ? "italic" : ""}`.trim() || "normal";

    return (
      <Group
        id={isGroupChild ? undefined : component.id}
        x={x}
        y={y}
        draggable={!isGroupChild}
        listening={!isGroupChild}
        onClick={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onTap={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onDragEnd={handleDragEnd}
      >
        <Rect
          ref={shapeRef}
          width={width}
          height={height}
          fill={p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : "transparent"}
          stroke={hasBorder ? (p.borderColor || "#cbd5e1") : undefined}
          strokeWidth={hasBorder ? (p.borderWidth ?? 1) : 0}
          cornerRadius={p.borderRadius ?? 0}
          dash={rectDash}
        />
        {p.content && (
          <KonvaText
            x={padL}
            y={padT}
            width={Math.max(10, width - padL - padR)}
            height={Math.max(10, height - padT - padB)}
            text={p.content}
            fontSize={p.fontSize || 12}
            fontStyle={rectStyleAttr}
            textDecoration={p.textDecoration && p.textDecoration !== "none" ? p.textDecoration : ""}
            align={p.align || "left"}
            fill={p.color || "#0f172a"}
            fontFamily={p.fontFamily || "Inter, sans-serif"}
            lineHeight={1.3}
          />
        )}
      </Group>
    );
  }

  if (component.type === "circle") {
    const p = component.properties || {};
    const radius = Math.min(width, height) / 2;
    const showBorder = p.showBorder !== false && p.borderStyle !== "none";
    const hasBorder = showBorder && (p.borderWidth ?? 1) > 0;
    const borderStyle = p.borderStyle || "solid";
    const dash = borderStyle === "dashed" ? [5, 5] : borderStyle === "dotted" ? [2, 3] : undefined;
    const padT = (p.paddingTop ?? 1) * MM_TO_PX;
    const padR = (p.paddingRight ?? 1) * MM_TO_PX;
    const padB = (p.paddingBottom ?? 1) * MM_TO_PX;
    const padL = (p.paddingLeft ?? 1) * MM_TO_PX;
    const circStyleAttr = `${p.fontWeight === "bold" ? "bold " : ""}${p.fontStyle === "italic" ? "italic" : ""}`.trim() || "normal";

    return (
      <Group
        id={isGroupChild ? undefined : component.id}
        x={x}
        y={y}
        draggable={!isGroupChild}
        listening={!isGroupChild}
        onClick={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onTap={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onDragEnd={handleDragEnd}
      >
        <Rect
          ref={shapeRef}
          width={width}
          height={height}
          cornerRadius={radius}
          fill={p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : "transparent"}
          stroke={hasBorder ? (p.borderColor || "#94a3b8") : undefined}
          strokeWidth={hasBorder ? (p.borderWidth ?? 1) : 0}
          dash={dash}
        />
        {p.content && (
          <KonvaText
            x={padL}
            y={padT}
            width={Math.max(10, width - padL - padR)}
            height={Math.max(10, height - padT - padB)}
            text={p.content}
            fontSize={p.fontSize || 10}
            fontFamily={p.fontFamily || "Inter, sans-serif"}
            fontStyle={circStyleAttr}
            textDecoration={p.textDecoration && p.textDecoration !== "none" ? p.textDecoration : ""}
            fill={p.color || "#0f172a"}
            align={p.align || "center"}
            verticalAlign="middle"
          />
        )}
      </Group>
    );
  }

  if (component.type === "table") {
    return (
      <CanvasTableItem
        component={component}
        isSelected={isSelected}
        isGroupChild={isGroupChild}
        onSelect={onSelect}
        onChange={onChange}
      />
    );
  }

  if (component.type === "checkbox") {
    const p = component.properties || {};
    const isChecked = p.checked === true;
    const isCircle = p.boxStyle === "circle";
    const boxSizePx = Math.min(18, Math.max(12, height * 0.7));
    const label = p.label || "Checkbox";
    const color = p.color || "#0f172a";
    const fontSize = p.fontSize || 12;
    const padT = (p.paddingTop ?? 0) * MM_TO_PX;
    const padL = (p.paddingLeft ?? 0) * MM_TO_PX;
    const padR = (p.paddingRight ?? 0) * MM_TO_PX;
    const bg = p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : "transparent";
    const cbStyleAttr = `${p.fontWeight === "bold" ? "bold " : ""}${p.fontStyle === "italic" ? "italic" : ""}`.trim() || "normal";

    return (
      <Group
        id={isGroupChild ? undefined : component.id}
        x={x}
        y={y}
        draggable={!isGroupChild}
        listening={!isGroupChild}
        onClick={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onTap={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onDragEnd={handleDragEnd}
      >
        <Rect width={width} height={height} fill={bg} />
        <Rect
          ref={shapeRef}
          x={padL}
          y={padT + Math.max(0, (height - padT - boxSizePx) / 2)}
          width={boxSizePx}
          height={boxSizePx}
          cornerRadius={isCircle ? boxSizePx / 2 : 2}
          stroke={color}
          strokeWidth={1.2}
          fill={isChecked ? "#e2e8f0" : "transparent"}
        />
        {isChecked && (
          <KonvaText
            x={padL + (isCircle ? 3 : 2)}
            y={padT + Math.max(0, (height - padT - boxSizePx) / 2) + 1}
            text={isCircle ? "●" : "✓"}
            fontSize={boxSizePx * 0.75}
            fontStyle="bold"
            fill={color}
          />
        )}
        <KonvaText
          x={padL + boxSizePx + 6}
          y={padT + Math.max(0, (height - padT - fontSize * 1.2) / 2)}
          text={label}
          width={Math.max(10, width - padL - padR - boxSizePx - 6)}
          fontSize={fontSize}
          fontStyle={cbStyleAttr}
          textDecoration={p.textDecoration && p.textDecoration !== "none" ? p.textDecoration : ""}
          fill={color}
          fontFamily={p.fontFamily || "Inter, sans-serif"}
          ellipsis
        />
      </Group>
    );
  }

  if (component.type === "ruled-lines") {
    const p = component.properties || {};
    const title = p.title || "";
    const lineCount = p.lineCount || 4;
    const lineSpacingPx = (p.lineSpacing || 6) * MM_TO_PX;
    const lineColor = p.lineColor || "#64748b";
    const lineStyle = p.lineStyle || "dotted";
    const titleFontSize = p.titleFontSize || p.fontSize || 12;
    const dash = lineStyle === "dashed" ? [5, 5] : lineStyle === "dotted" ? [2, 3] : undefined;
    const titleHeightPx = title ? titleFontSize * 1.5 : 0;
    const padT = (p.paddingTop ?? 0) * MM_TO_PX;
    const padL = (p.paddingLeft ?? 0) * MM_TO_PX;
    const padR = (p.paddingRight ?? 0) * MM_TO_PX;
    const bg = p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : "transparent";

    return (
      <Group
        id={isGroupChild ? undefined : component.id}
        x={x}
        y={y}
        draggable={!isGroupChild}
        listening={!isGroupChild}
        onClick={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onTap={(e) => {
          if (!isGroupChild) onSelect(e);
        }}
        onDragEnd={handleDragEnd}
      >
        <Rect
          ref={shapeRef}
          width={width}
          height={height}
          fill={bg}
        />
        {title && (
          <KonvaText
            x={padL}
            y={padT}
            width={Math.max(10, width - padL - padR)}
            text={title}
            fontSize={titleFontSize}
            fontStyle={`${p.fontWeight === "bold" || !p.fontWeight ? "bold " : ""}${p.fontStyle === "italic" ? "italic" : ""}`.trim()}
            textDecoration={p.textDecoration && p.textDecoration !== "none" ? p.textDecoration : ""}
            fill={p.color || "#0f172a"}
            fontFamily={p.fontFamily || "Inter, sans-serif"}
          />
        )}
        {Array.from({ length: lineCount }).map((_, i) => {
          const lineY = padT + titleHeightPx + (i + 1) * lineSpacingPx;
          if (lineY > height) return null;
          return (
            <KonvaLine
              key={`rl-${i}`}
              points={[padL, lineY, Math.max(padL, width - padR), lineY]}
              stroke={lineColor}
              strokeWidth={(p.lineWidth || 0.4) * MM_TO_PX}
              dash={dash}
            />
          );
        })}
        {p.content && (
          <KonvaText
            x={padL + 2}
            y={padT + titleHeightPx + 2}
            text={p.content}
            width={Math.max(10, width - padL - padR - 4)}
            fontSize={12}
            fontFamily="'Kalam', cursive, sans-serif"
            fill="#083d8d"
            lineHeight={lineSpacingPx / 12}
          />
        )}
      </Group>
    );
  }

  // Default: text (supports multi-color & multi-size richRuns, transparent or custom background)
  const tp = component.properties || {};
  const hasRichRuns =
    Array.isArray(tp.richRuns) &&
    tp.richRuns.length > 0 &&
    !component.dataBinding?.isDynamic;

  const displayText = component.dataBinding?.isDynamic
    ? `{{ ${component.dataBinding.field || "dynamic_field"} }}`
    : tp.content || "Text";
  const textStyleAttr = `${tp.fontWeight === "bold" ? "bold " : ""}${tp.fontStyle === "italic" ? "italic" : ""}`.trim() || "normal";

  return (
    <Group
      id={isGroupChild ? undefined : component.id}
      x={x}
      y={y}
      draggable={!isGroupChild}
      listening={!isGroupChild}
      onClick={(e) => {
        if (!isGroupChild) onSelect(e);
      }}
      onTap={(e) => {
        if (!isGroupChild) onSelect(e);
      }}
      onDblClick={() => {
        if (!isGroupChild && onDoubleClick) onDoubleClick();
      }}
      onDragEnd={handleDragEnd}
    >
      {/* Hit area (transparent unless explicit backgroundColor chosen) */}
      <Rect
        width={width}
        height={height}
        fill={tp.backgroundColor && tp.backgroundColor !== "transparent" ? tp.backgroundColor : "transparent"}
      />
      {hasRichRuns ? (
        <RichTextKonva
          runs={tp.richRuns!}
          width={width}
          height={height}
          align={tp.align || "left"}
          lineHeightMultiplier={tp.lineHeight || 1.3}
          defaults={{
            fontSize: tp.fontSize || 14,
            fontFamily: tp.fontFamily || "Inter, sans-serif",
            fontWeight: tp.fontWeight === "bold" ? "bold" : "normal",
            fontStyle: tp.fontStyle === "italic" ? "italic" : "normal",
            color: tp.color || "#1e293b",
          }}
        />
      ) : (
        <KonvaText
          ref={shapeRef}
          text={displayText}
          width={width}
          fontSize={tp.fontSize || 14}
          fontFamily={tp.fontFamily || "Inter, Arial, sans-serif"}
          fontStyle={textStyleAttr}
          textDecoration={tp.textDecoration && tp.textDecoration !== "none" ? tp.textDecoration : ""}
          fill={tp.color || "#1e293b"}
          align={tp.align || "left"}
          lineHeight={tp.lineHeight || 1.3}
        />
      )}
      {component.properties?.hasDottedLine && (
        <KonvaLine
          points={[0, height - 2, width, height - 2]}
          stroke={component.properties?.color || "#94a3b8"}
          strokeWidth={0.8}
          dash={[2, 3]}
        />
      )}
      {component.properties?.showBorder && (
        <Rect
          width={width}
          height={height}
          stroke={component.properties?.borderColor || "#cbd5e1"}
          strokeWidth={component.properties?.borderWidth ?? 1}
          cornerRadius={component.properties?.borderRadius ?? 0}
          dash={
            component.properties?.borderStyle === "dashed"
              ? [5, 5]
              : component.properties?.borderStyle === "dotted"
              ? [2, 3]
              : undefined
          }
          listening={false}
        />
      )}
      {component.dataBinding?.isDynamic && (
        <Rect
          width={width}
          height={height}
          stroke="#3b82f6"
          strokeWidth={1}
          dash={[3, 3]}
          listening={false}
        />
      )}
    </Group>
  );
}

function scaleChildrenRecursively(
  children: TemplateComponentData[],
  scaleX: number,
  scaleY: number
): TemplateComponentData[] {
  return children.map((child) => {
    const nextChild: TemplateComponentData = {
      ...child,
      position: {
        x: Math.round((child.position.x * scaleX) * 10) / 10,
        y: Math.round((child.position.y * scaleY) * 10) / 10,
      },
      dimensions: {
        width: Math.max(1, Math.round((child.dimensions.width * scaleX) * 10) / 10),
        height: Math.max(1, Math.round((child.dimensions.height * scaleY) * 10) / 10),
      },
    };
    if ((nextChild.type === "group" || nextChild.type === "card") && Array.isArray(nextChild.properties?.children)) {
      nextChild.properties = {
        ...nextChild.properties,
        children: scaleChildrenRecursively(nextChild.properties.children, scaleX, scaleY),
      };
    }
    return nextChild;
  });
}

export default function KonvaStage() {
  const {
    pages,
    currentPageIndex,
    selectedComponentId,
    selectedComponentIds,
    selectComponent,
    toggleSelectComponent,
    selectMultipleComponents,
    updateComponent,
    deleteSelectedComponents,
    duplicateComponent,
    groupSelectedComponents,
    ungroupComponent,
    inlineEditingTextId,
    setInlineEditingTextId,
    setActiveCaretStyle,
    setIsCardBoxModalOpen,
    undo,
    redo,
    zoom,
    gridSnap,
    gridSizeMm,
  } = useTemplateBuilderStore();

  const trRef = useRef<any>(null);
  const stageRef = useRef<any>(null);
  const inlineEditorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [selectionBox, setSelectionBox] = useState<{
    visible: boolean;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }>({ visible: false, x1: 0, y1: 0, x2: 0, y2: 0 });

  const currentPage = pages[currentPageIndex] || {
    width: 210,
    height: 297,
    background: "#ffffff",
    components: [],
  };

  const canvasWidthPx = currentPage.width * MM_TO_PX;
  const canvasHeightPx = currentPage.height * MM_TO_PX;
  const selectedComp = currentPage.components.find((c: TemplateComponentData) => c.id === selectedComponentId);
  const inlineComp = inlineEditingTextId
    ? currentPage.components.find((c: TemplateComponentData) => c.id === inlineEditingTextId && c.type === "text")
    : undefined;

  const getInlineDefaults = (comp: TemplateComponentData): RunStyleState => {
    const p = comp.properties || {};
    return {
      color: p.color || "#1e293b",
      fontSize: p.fontSize || 14,
      fontWeight: p.fontWeight === "bold" ? "bold" : "normal",
      fontStyle: p.fontStyle === "italic" ? "italic" : "normal",
      textDecoration: (p.textDecoration as any) || "none",
      fontFamily: p.fontFamily || "Inter, sans-serif",
    };
  };

  const commitInlineEditor = () => {
    const el = inlineEditorRef.current;
    if (!inlineComp || !el) return;
    const defaults = getInlineDefaults(inlineComp);
    const runs = serializeDomToRuns(el, defaults);
    const plainContent = runs.map((r) => r.text).join("");
    const prevContent = inlineComp.properties?.content || "";
    const prevRuns = JSON.stringify(inlineComp.properties?.richRuns || []);
    const nextRuns = JSON.stringify(runs);
    if (plainContent !== prevContent || prevRuns !== nextRuns) {
      updateComponent(inlineComp.id, {
        properties: {
          ...inlineComp.properties,
          content: plainContent,
          richRuns: runs,
        },
      });
    }
  };

  // Populate & bridge inline contentEditable when editing a text element directly on canvas
  useEffect(() => {
    if (!inlineComp) {
      registerInlineRichBridge(null);
      return;
    }

    const defaults = getInlineDefaults(inlineComp);
    const timer = setTimeout(() => {
      const el = inlineEditorRef.current;
      if (!el) return;
      const p = inlineComp.properties || {};
      const runs: RichTextRun[] =
        Array.isArray(p.richRuns) && p.richRuns.length > 0
          ? p.richRuns
          : [
              {
                text: p.content || "",
                color: defaults.color,
                fontSize: defaults.fontSize,
                fontWeight: defaults.fontWeight,
                fontStyle: defaults.fontStyle,
                textDecoration: defaults.textDecoration,
                fontFamily: defaults.fontFamily,
              },
            ];
      el.innerHTML = runsToEditableHtml(runs);
      el.focus();

      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
        savedRangeRef.current = range.cloneRange();
      }
      setActiveCaretStyle(defaults);
    }, 10);

    registerInlineRichBridge({
      saveSelection: () => {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || !inlineEditorRef.current) return;
        const r = sel.getRangeAt(0);
        if (inlineEditorRef.current.contains(r.commonAncestorContainer)) {
          savedRangeRef.current = r.cloneRange();
        }
      },
      applyStylePatch: (patch) => {
        const el = inlineEditorRef.current;
        if (!el) return;
        const nextRange = applyStylePatchToEditorSelection(
          el,
          savedRangeRef.current,
          defaults,
          patch
        );
        if (nextRange) savedRangeRef.current = nextRange;
        setActiveCaretStyle({ ...defaults, ...patch });
        const runs = serializeDomToRuns(el, defaults);
        updateComponent(inlineComp.id, {
          properties: {
            ...inlineComp.properties,
            content: runs.map((r) => r.text).join(""),
            richRuns: runs,
          },
        });
      },
      insertToken: (tokenKey) => {
        const el = inlineEditorRef.current;
        if (!el) return;
        const nextRange = insertTokenIntoRichEditor(
          el,
          savedRangeRef.current,
          tokenKey,
          defaults
        );
        if (nextRange) savedRangeRef.current = nextRange;
        const runs = serializeDomToRuns(el, defaults);
        updateComponent(inlineComp.id, {
          properties: {
            ...inlineComp.properties,
            content: runs.map((r) => r.text).join(""),
            richRuns: runs,
          },
        });
      },
      resetFormatting: () => {
        const el = inlineEditorRef.current;
        if (!el) return;
        const plain = el.innerText;
        el.innerHTML = runsToEditableHtml([{ text: plain, ...defaults }]);
        updateComponent(inlineComp.id, {
          properties: {
            ...inlineComp.properties,
            content: plain,
            richRuns: undefined,
          },
        });
      },
      commit: commitInlineEditor,
    });

    return () => {
      clearTimeout(timer);
      registerInlineRichBridge(null);
    };
  }, [inlineComp?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync Transformer with all selected nodes
  useEffect(() => {
    if (!trRef.current) return;
    const stage = trRef.current.getStage();
    if (!stage) return;

    const activeIds = inlineEditingTextId
      ? []
      : selectedComponentIds.length > 0
      ? selectedComponentIds
      : selectedComponentId
      ? [selectedComponentId]
      : [];

    const nodes = activeIds
      .map((id) => stage.findOne(`#${id}`))
      .filter(Boolean);

    trRef.current.nodes(nodes);
    if (typeof trRef.current.forceUpdate === "function") {
      trRef.current.forceUpdate();
    }
    trRef.current.getLayer()?.batchDraw();
  }, [selectedComponentId, selectedComponentIds, currentPage.components, inlineEditingTextId]);

  // Synchronize explicit Konva canvas stacking order with component zIndex
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ordered = [...(currentPage.components || [])].sort(
      (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
    );
    ordered.forEach((comp) => {
      const node = stage.findOne(`#${comp.id}`);
      if (node && typeof node.moveToTop === "function") {
        node.moveToTop();
      }
    });
    if (trRef.current && typeof trRef.current.moveToTop === "function") {
      trRef.current.moveToTop();
    }
    stage.batchDraw();
  }, [currentPage.components]);

  // Keyboard shortcuts handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (e.shiftKey) {
          if (selectedComp?.type === "group") {
            ungroupComponent(selectedComp.id);
          }
        } else if (selectedComponentIds.length >= 2) {
          groupSelectedComponents();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && selectedComponentId) {
        e.preventDefault();
        duplicateComponent(selectedComponentId);
      } else if ((e.key === "Delete" || e.key === "Backspace") && (selectedComponentIds.length > 0 || selectedComponentId)) {
        e.preventDefault();
        deleteSelectedComponents();
      } else if (e.key === "Escape") {
        selectComponent(null);
      } else if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key) &&
        (selectedComponentIds.length > 0 || selectedComponentId)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 5 : 0.5;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const ids = selectedComponentIds.length > 0 ? selectedComponentIds : selectedComponentId ? [selectedComponentId] : [];
        ids.forEach((id) => {
          const comp = currentPage.components.find((c) => c.id === id);
          if (!comp) return;
          updateComponent(id, {
            position: {
              x: Math.max(0, Math.round((comp.position.x + dx) * 10) / 10),
              y: Math.max(0, Math.round((comp.position.y + dy) * 10) / 10),
            },
          });
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    selectedComponentId,
    selectedComponentIds,
    selectedComp,
    currentPage.components,
    undo,
    redo,
    deleteSelectedComponents,
    duplicateComponent,
    selectComponent,
    groupSelectedComponents,
    ungroupComponent,
    updateComponent,
  ]);

  const handleStageMouseDown = (e: any) => {
    const isEmptyBackground =
      e.target === e.target.getStage() || e.target.hasName("page-background");
    if (!isEmptyBackground) return;

    if (inlineEditingTextId) {
      commitInlineEditor();
      setInlineEditingTextId(null);
    }

    const stage = e.target.getStage();
    const pos = stage?.getPointerPosition();
    if (!pos) {
      selectComponent(null);
      return;
    }
    // Account for Stage zoom scale
    const sx = pos.x / zoom;
    const sy = pos.y / zoom;
    setSelectionBox({ visible: true, x1: sx, y1: sy, x2: sx, y2: sy });
  };

  const handleStageMouseMove = (e: any) => {
    if (!selectionBox.visible) return;
    const stage = e.target.getStage();
    const pos = stage?.getPointerPosition();
    if (!pos) return;
    setSelectionBox((prev) => ({
      ...prev,
      x2: pos.x / zoom,
      y2: pos.y / zoom,
    }));
  };

  const handleStageMouseUp = () => {
    if (!selectionBox.visible) return;

    const boxX1 = Math.min(selectionBox.x1, selectionBox.x2);
    const boxY1 = Math.min(selectionBox.y1, selectionBox.y2);
    const boxX2 = Math.max(selectionBox.x1, selectionBox.x2);
    const boxY2 = Math.max(selectionBox.y1, selectionBox.y2);

    setSelectionBox({ visible: false, x1: 0, y1: 0, x2: 0, y2: 0 });

    // Small click without drag: deselect
    if (Math.abs(boxX2 - boxX1) < 5 && Math.abs(boxY2 - boxY1) < 5) {
      selectComponent(null);
      return;
    }

    // Find all components intersecting the marquee box
    const hitIds = currentPage.components
      .filter((comp) => {
        const cx1 = comp.position.x * MM_TO_PX;
        const cy1 = comp.position.y * MM_TO_PX;
        const cx2 = cx1 + comp.dimensions.width * MM_TO_PX;
        const cy2 = cy1 + comp.dimensions.height * MM_TO_PX;
        return cx1 <= boxX2 && cx2 >= boxX1 && cy1 <= boxY2 && cy2 >= boxY1;
      })
      .map((c) => c.id);

    if (hitIds.length > 0) {
      selectMultipleComponents(hitIds);
    } else {
      selectComponent(null);
    }
  };

  const handleTransformEnd = () => {
    if (!trRef.current) return;
    const nodes = trRef.current.nodes();
    if (!nodes || nodes.length === 0) return;

    nodes.forEach((node: any) => {
      const id = node.id();
      if (!id) return;

      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      node.scaleX(1);
      node.scaleY(1);

      const comp = currentPage.components.find((c: TemplateComponentData) => c.id === id);
      if (!comp) return;

      let newWidthMm = comp.dimensions.width * scaleX;
      let newHeightMm = comp.dimensions.height * scaleY;
      let newXMm = node.x() * PX_TO_MM;
      let newYMm = node.y() * PX_TO_MM;

      if (gridSnap) {
        newWidthMm = Math.max(gridSizeMm, snapToGrid(newWidthMm, gridSizeMm));
        newHeightMm = Math.max(gridSizeMm, snapToGrid(newHeightMm, gridSizeMm));
        newXMm = snapToGrid(newXMm, gridSizeMm);
        newYMm = snapToGrid(newYMm, gridSizeMm);
      }

      const finalWidth = Math.max(5, Math.round(newWidthMm * 10) / 10);
      const finalHeight = Math.max(comp.type === "line" ? 1 : 5, Math.round(newHeightMm * 10) / 10);
      const actualScaleX = finalWidth / Math.max(1, comp.dimensions.width);
      const actualScaleY = finalHeight / Math.max(1, comp.dimensions.height);

      const updates: Partial<TemplateComponentData> = {
        position: {
          x: Math.max(0, Math.round(newXMm * 10) / 10),
          y: Math.max(0, Math.round(newYMm * 10) / 10),
        },
        dimensions: {
          width: finalWidth,
          height: finalHeight,
        },
      };

      if ((comp.type === "group" || comp.type === "card") && Array.isArray(comp.properties?.children)) {
        updates.properties = {
          ...comp.properties,
          children: scaleChildrenRecursively(comp.properties.children, actualScaleX, actualScaleY),
        };
      }

      updateComponent(id, updates);
    });
  };

  return (
    <div className="relative p-8 bg-slate-200 min-h-[calc(100vh-120px)] overflow-auto select-none">
      <div className="min-w-full w-fit flex justify-center">
        <div
          className="relative bg-white shadow-2xl transition-all duration-150 origin-top shrink-0"
          style={{
            width: `${canvasWidthPx * zoom}px`,
            height: `${canvasHeightPx * zoom}px`,
          }}
        >
        <Stage
          ref={stageRef}
          width={canvasWidthPx * zoom}
          height={canvasHeightPx * zoom}
          scaleX={zoom}
          scaleY={zoom}
          onMouseDown={handleStageMouseDown}
          onMouseMove={handleStageMouseMove}
          onMouseUp={handleStageMouseUp}
          onTouchStart={handleStageMouseDown}
        >
          <Layer>
            {/* Page White Sheet Canvas */}
            <Rect
              name="page-background"
              x={0}
              y={0}
              width={canvasWidthPx}
              height={canvasHeightPx}
              fill={currentPage.background || "#ffffff"}
            />

            {/* Optional Printable Outer Page Border */}
            {Boolean((currentPage.metadata as any)?.pageBorder?.enabled) && (() => {
              const pb = (currentPage.metadata as any).pageBorder;
              const insetPx = (pb.inset ?? 6) * MM_TO_PX;
              return (
                <Rect
                  x={insetPx}
                  y={insetPx}
                  width={Math.max(10, canvasWidthPx - insetPx * 2)}
                  height={Math.max(10, canvasHeightPx - insetPx * 2)}
                  stroke={pb.color || "#334155"}
                  strokeWidth={Math.max(0.8, (pb.width ?? 0.5) * MM_TO_PX)}
                  dash={pb.style === "dashed" ? [6, 4] : undefined}
                  listening={false}
                />
              );
            })()}

            {/* Optional Safe Margin Guide Overlay */}
            {(currentPage.metadata as any)?.showMarginGuides !== false && (() => {
              const marginMm = typeof (currentPage.metadata as any)?.marginTop === "number"
                ? (currentPage.metadata as any).marginTop
                : 10;
              if (marginMm <= 0) return null;
              const mPx = marginMm * MM_TO_PX;
              return (
                <Rect
                  x={mPx}
                  y={mPx}
                  width={Math.max(10, canvasWidthPx - mPx * 2)}
                  height={Math.max(10, canvasHeightPx - mPx * 2)}
                  stroke="#93c5fd"
                  strokeWidth={0.8}
                  dash={[4, 4]}
                  listening={false}
                />
              );
            })()}

            {/* Grid Pattern (if enabled) */}
            {gridSnap && (
              <Group listening={false}>
                {Array.from({ length: Math.ceil(currentPage.width / gridSizeMm) }).map((_, i) => (
                  <KonvaLine
                    key={`v-grid-${i}`}
                    points={[i * gridSizeMm * MM_TO_PX, 0, i * gridSizeMm * MM_TO_PX, canvasHeightPx]}
                    stroke="#f1f5f9"
                    strokeWidth={0.5}
                  />
                ))}
                {Array.from({ length: Math.ceil(currentPage.height / gridSizeMm) }).map((_, i) => (
                  <KonvaLine
                    key={`h-grid-${i}`}
                    points={[0, i * gridSizeMm * MM_TO_PX, canvasWidthPx, i * gridSizeMm * MM_TO_PX]}
                    stroke="#f1f5f9"
                    strokeWidth={0.5}
                  />
                ))}
              </Group>
            )}

            {/* Render Page Components */}
            {[...currentPage.components]
              .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
              .filter((comp: TemplateComponentData) => comp.id !== inlineEditingTextId)
              .map((comp: TemplateComponentData) => (
                <CanvasComponentItem
                  key={comp.id}
                  component={comp}
                  isSelected={
                    comp.id === selectedComponentId || selectedComponentIds.includes(comp.id)
                  }
                  onSelect={(e) => {
                    if (inlineEditingTextId && inlineEditingTextId !== comp.id) {
                      commitInlineEditor();
                      setInlineEditingTextId(null);
                    }
                    const isMulti = Boolean(e?.evt?.shiftKey || e?.evt?.ctrlKey || e?.evt?.metaKey);
                    if (isMulti) {
                      toggleSelectComponent(comp.id);
                    } else {
                      selectComponent(comp.id);
                    }
                  }}
                  onDoubleClick={() => {
                    if (comp.type === "card") {
                      selectComponent(comp.id, true);
                      setIsCardBoxModalOpen(true);
                    } else if (comp.type === "text" && !comp.dataBinding?.isDynamic) {
                      selectComponent(comp.id, false);
                      setInlineEditingTextId(comp.id);
                    } else {
                      selectComponent(comp.id, true);
                    }
                  }}
                  onChange={(updates) => updateComponent(comp.id, updates)}
                />
              ))}

            {/* Marquee Drag Selection Box */}
            {selectionBox.visible && (
              <Rect
                x={Math.min(selectionBox.x1, selectionBox.x2)}
                y={Math.min(selectionBox.y1, selectionBox.y2)}
                width={Math.abs(selectionBox.x2 - selectionBox.x1)}
                height={Math.abs(selectionBox.y2 - selectionBox.y1)}
                fill="rgba(37, 99, 235, 0.08)"
                stroke="#2563eb"
                strokeWidth={1}
                dash={[4, 4]}
                listening={false}
              />
            )}

            {/* Transformer Overlay for active selection */}
            <Transformer
              ref={trRef}
              boundBoxFunc={(oldBox, newBox) => {
                const isLine = selectedComp?.type === "line" && selectedComponentIds.length <= 1;
                if (newBox.width < 15) {
                  return oldBox;
                }
                if (!isLine && newBox.height < 10) {
                  return oldBox;
                }
                return newBox;
              }}
              onTransformEnd={handleTransformEnd}
              rotateEnabled={false}
              borderStroke="#2563eb"
              borderDash={[4, 4]}
              anchorFill="#3b82f6"
              anchorSize={8}
              enabledAnchors={
                selectedComp?.type === "line" && selectedComponentIds.length <= 1
                  ? ["middle-left", "middle-right"]
                  : ["top-left", "top-right", "bottom-left", "bottom-right", "middle-left", "middle-right", "top-center", "bottom-center"]
              }
            />
          </Layer>
        </Stage>

        {/* Inline MS Word-style ContentEditable Overlay (Zero Modals!) */}
        {inlineComp && (
          <div
            style={{
              position: "absolute",
              left: `${inlineComp.position.x * MM_TO_PX * zoom}px`,
              top: `${inlineComp.position.y * MM_TO_PX * zoom}px`,
              width: `${inlineComp.dimensions.width * MM_TO_PX}px`,
              minHeight: `${inlineComp.dimensions.height * MM_TO_PX}px`,
              transform: `scale(${zoom})`,
              transformOrigin: "top left",
              zIndex: 40,
            }}
          >
            <div
              ref={inlineEditorRef}
              contentEditable
              suppressContentEditableWarning
              onMouseDown={(e) => e.stopPropagation()}
              onMouseUp={() => {
                const sel = window.getSelection();
                if (!sel || sel.rangeCount === 0 || !inlineEditorRef.current) return;
                const range = sel.getRangeAt(0);
                if (inlineEditorRef.current.contains(range.commonAncestorContainer)) {
                  savedRangeRef.current = range.cloneRange();
                }
                let node: Node | null = sel.anchorNode;
                if (node && node.nodeType === Node.TEXT_NODE) node = node.parentElement;
                if (node instanceof HTMLElement && inlineEditorRef.current.contains(node)) {
                  const cs = window.getComputedStyle(node);
                  setActiveCaretStyle({
                    color: rgbToHex(cs.color),
                    fontSize: Math.round(parseFloat(cs.fontSize) || 14),
                    fontWeight:
                      cs.fontWeight === "bold" || parseInt(cs.fontWeight, 10) >= 600
                        ? "bold"
                        : "normal",
                    fontStyle: cs.fontStyle === "italic" ? "italic" : "normal",
                    textDecoration: cs.textDecorationLine.includes("underline")
                      ? "underline"
                      : "none",
                    fontFamily: cs.fontFamily,
                  });
                }
              }}
              onKeyUp={() => {
                const sel = window.getSelection();
                if (!sel || sel.rangeCount === 0 || !inlineEditorRef.current) return;
                const range = sel.getRangeAt(0);
                if (inlineEditorRef.current.contains(range.commonAncestorContainer)) {
                  savedRangeRef.current = range.cloneRange();
                }
                let node: Node | null = sel.anchorNode;
                if (node && node.nodeType === Node.TEXT_NODE) node = node.parentElement;
                if (node instanceof HTMLElement && inlineEditorRef.current.contains(node)) {
                  const cs = window.getComputedStyle(node);
                  setActiveCaretStyle({
                    color: rgbToHex(cs.color),
                    fontSize: Math.round(parseFloat(cs.fontSize) || 14),
                    fontWeight:
                      cs.fontWeight === "bold" || parseInt(cs.fontWeight, 10) >= 600
                        ? "bold"
                        : "normal",
                    fontStyle: cs.fontStyle === "italic" ? "italic" : "normal",
                    textDecoration: cs.textDecorationLine.includes("underline")
                      ? "underline"
                      : "none",
                    fontFamily: cs.fontFamily,
                  });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  commitInlineEditor();
                  setInlineEditingTextId(null);
                }
              }}
              onBlur={() => {
                const sel = window.getSelection();
                if (sel && sel.rangeCount > 0 && inlineEditorRef.current) {
                  const range = sel.getRangeAt(0);
                  if (inlineEditorRef.current.contains(range.commonAncestorContainer)) {
                    savedRangeRef.current = range.cloneRange();
                  }
                }
              }}
              className="w-full h-full outline-2 outline-primary bg-white/95 rounded-xs shadow-md select-text cursor-text"
              style={{
                textAlign: (inlineComp.properties?.align as any) || "left",
                fontFamily: inlineComp.properties?.fontFamily || "Inter, sans-serif",
                fontSize: `${inlineComp.properties?.fontSize || 14}px`,
                color: inlineComp.properties?.color || "#1e293b",
                lineHeight: inlineComp.properties?.lineHeight || 1.3,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            />
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
