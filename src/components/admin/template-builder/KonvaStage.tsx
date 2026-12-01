"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Stage, Layer, Rect, Text as KonvaText, Image as KonvaImage, Line as KonvaLine, Transformer, Group } from "react-konva";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { RichTextRun, TemplateComponentData } from "@/types/template-builder";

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
  const [image] = useHtmlImage(imageUrl || "/placeholder-image.png");

  const x = component.position.x * MM_TO_PX;
  const y = component.position.y * MM_TO_PX;
  const width = component.dimensions.width * MM_TO_PX;
  const height = component.dimensions.height * MM_TO_PX;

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
      {image ? (
        <KonvaImage
          ref={shapeRef}
          image={image}
          width={width}
          height={height}
          opacity={component.properties?.opacity ?? 1}
        />
      ) : (
        <Group>
          <Rect
            ref={shapeRef}
            width={width}
            height={height}
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth={1}
            dash={[4, 4]}
          />
          <KonvaText
            text={component.type === "signature" ? "✍️ Signature Placeholder" : "🖼️ Image Placeholder"}
            width={width}
            height={height}
            align="center"
            verticalAlign="middle"
            fontSize={11}
            fill="#64748b"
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

  const colCount = Math.max(1, headers.length, rawRows[0]?.length || 1);
  const rowCount = Math.max(1, rawRows.length);
  const colWidth = width / colCount;

  // Header height
  const headerHeight = showHeader ? Math.min(26, height * 0.3) : 0;
  const rowHeight = (height - headerHeight) / rowCount;

  // Main Outer Border Settings
  const borderColor = p.borderColor || "#94a3b8";
  const borderWidth = Math.max(0.5, (p.borderWidth ?? 0.5) * MM_TO_PX * 0.5);
  const borderStyle = p.borderStyle || "solid";
  const borderRadius = (p.borderRadius ?? 2) * MM_TO_PX * 0.5;
  const outerHasStroke = borderStyle !== "none" && (p.borderWidth ?? 0.5) > 0;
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
  const gridWidth = Math.max(0.5, (p.gridWidth ?? p.borderWidth ?? 0.5) * MM_TO_PX * 0.5);
  const gridStyle = p.gridStyle || borderStyle;
  const gridHasStroke = gridStyle !== "none" && (p.gridWidth ?? p.borderWidth ?? 0.5) > 0;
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
      {/* Table White Background (Outer border drawn as 4 independent lines below) */}
      <Rect
        ref={shapeRef}
        width={width}
        height={height}
        fill="#ffffff"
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
          {headers.map((h, colIdx) => (
            <Group key={`th-${colIdx}`} x={colIdx * colWidth} y={0}>
              <KonvaText
                text={String(h || "")}
                x={4}
                y={Math.max(2, (headerHeight - 12) / 2)}
                width={colWidth - 8}
                fontSize={11}
                fontStyle="bold"
                fill={headerColor}
                ellipsis
                wrap="none"
              />
              {gridHasStroke && p.cellBorderVertical !== false && colIdx < colCount - 1 && (
                <KonvaLine
                  points={[colWidth, 0, colWidth, headerHeight]}
                  stroke={gridVColor}
                  strokeWidth={gridWidth}
                  dash={gridDash}
                />
              )}
            </Group>
          ))}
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

        return (
          <Group key={`tr-${rowIdx}`} y={rowY}>
            {cells.slice(0, colCount).map((rawCell: any, colIdx: number) => {
              if (rawCell && rawCell.isMerged) return null; // Skip merged cell

              const isObj = rawCell && typeof rawCell === "object";
              const colSpan = isObj && rawCell.colSpan && rawCell.colSpan > 1 ? rawCell.colSpan : 1;
              const rowSpan = isObj && rawCell.rowSpan && rawCell.rowSpan > 1 ? rawCell.rowSpan : 1;
              const cellW = colWidth * colSpan;
              const cellH = rowHeight * rowSpan;

              const cellX = colIdx * colWidth;
              const cellType = isObj && rawCell.type === "image" ? "image" : "text";
              const cellBg = isObj && rawCell.backgroundColor ? rawCell.backgroundColor : null;
              const cellContent = isObj ? String(rawCell.content || "") : String(rawCell || "");
              const cellAlign = isObj && rawCell.align ? rawCell.align : "left";

              const showVertDivider =
                gridHasStroke &&
                p.cellBorderVertical !== false &&
                colIdx + colSpan - 1 < colCount - 1 &&
                rawCell?.borderRight !== "none";

              return (
                <Group key={`td-${rowIdx}-${colIdx}`} x={cellX}>
                  {/* Cell Background */}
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
                    <KonvaText
                      text="[Image]"
                      x={4}
                      y={Math.max(2, (cellH - 12) / 2)}
                      width={cellW - 8}
                      fontSize={10}
                      fill="#3b82f6"
                      align={cellAlign}
                      ellipsis
                    />
                  ) : (
                    <KonvaText
                      text={cellContent || " "}
                      x={4}
                      y={Math.max(2, (cellH - ((isObj && rawCell.fontSize ? rawCell.fontSize : p.fontSize || 10) * 1.2)) / 2)}
                      width={cellW - 8}
                      fontSize={isObj && rawCell.fontSize ? rawCell.fontSize : p.fontSize || 10}
                      fontStyle={isObj && rawCell.fontWeight === "bold" ? "bold" : "normal"}
                      fill={isObj && rawCell.color ? rawCell.color : "#1e293b"}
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
    const showBorder = component.properties?.showBorder !== false && component.properties?.borderStyle !== "none";
    const borderStyle = component.properties?.borderStyle || "solid";
    const rectDash = borderStyle === "dashed" ? [5, 5] : borderStyle === "dotted" ? [2, 3] : undefined;
    const hasBorder = showBorder && (component.properties?.borderWidth ?? 1) > 0;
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
          stroke={hasBorder ? (component.properties?.borderColor || "#cbd5e1") : undefined}
          strokeWidth={hasBorder ? (component.properties?.borderWidth ?? 1) : 0}
          cornerRadius={component.properties?.borderRadius ?? 0}
          dash={rectDash}
        />
        {component.properties?.content && (
          <KonvaText
            x={6}
            y={6}
            width={Math.max(10, width - 12)}
            height={Math.max(10, height - 12)}
            text={component.properties.content}
            fontSize={component.properties?.fontSize || 12}
            fill={component.properties?.color || "#0f172a"}
            fontFamily={component.properties?.fontFamily || "Inter, sans-serif"}
            lineHeight={1.3}
          />
        )}
      </Group>
    );
  }

  if (component.type === "circle") {
    const radius = Math.min(width, height) / 2;
    const showBorder = component.properties?.showBorder !== false && component.properties?.borderStyle !== "none";
    const hasBorder = showBorder && (component.properties?.borderWidth ?? 1) > 0;
    const borderStyle = component.properties?.borderStyle || "solid";
    const dash = borderStyle === "dashed" ? [5, 5] : borderStyle === "dotted" ? [2, 3] : undefined;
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
          fill={component.properties?.backgroundColor || "#f1f5f9"}
          stroke={hasBorder ? (component.properties?.borderColor || "#94a3b8") : undefined}
          strokeWidth={hasBorder ? (component.properties?.borderWidth ?? 1) : 0}
          dash={dash}
        />
        {component.properties?.content && (
          <KonvaText
            x={4}
            y={4}
            width={Math.max(10, width - 8)}
            height={Math.max(10, height - 8)}
            text={component.properties.content}
            fontSize={component.properties?.fontSize || 10}
            fill={component.properties?.color || "#0f172a"}
            align="center"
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
    const isChecked = component.properties?.checked === true;
    const isCircle = component.properties?.boxStyle === "circle";
    const boxSizePx = Math.min(18, Math.max(12, height * 0.7));
    const label = component.properties?.label || "Checkbox";
    const color = component.properties?.color || "#0f172a";
    const fontSize = component.properties?.fontSize || 12;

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
          x={0}
          y={(height - boxSizePx) / 2}
          width={boxSizePx}
          height={boxSizePx}
          cornerRadius={isCircle ? boxSizePx / 2 : 2}
          stroke={color}
          strokeWidth={1.2}
          fill={isChecked ? "#e2e8f0" : "transparent"}
        />
        {isChecked && (
          <KonvaText
            x={isCircle ? 3 : 2}
            y={(height - boxSizePx) / 2 + 1}
            text={isCircle ? "●" : "✓"}
            fontSize={boxSizePx * 0.75}
            fontStyle="bold"
            fill={color}
          />
        )}
        <KonvaText
          x={boxSizePx + 6}
          y={(height - fontSize * 1.2) / 2}
          text={label}
          width={width - boxSizePx - 6}
          fontSize={fontSize}
          fill={color}
          fontFamily={component.properties?.fontFamily || "Inter, sans-serif"}
          ellipsis
        />
      </Group>
    );
  }

  if (component.type === "ruled-lines") {
    const title = component.properties?.title || "";
    const lineCount = component.properties?.lineCount || 4;
    const lineSpacingPx = (component.properties?.lineSpacing || 6) * MM_TO_PX;
    const lineColor = component.properties?.lineColor || "#64748b";
    const lineStyle = component.properties?.lineStyle || "dotted";
    const titleFontSize = component.properties?.titleFontSize || 12;
    const dash = lineStyle === "dashed" ? [5, 5] : lineStyle === "dotted" ? [2, 3] : undefined;
    const titleHeightPx = title ? titleFontSize * 1.5 : 0;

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
          fill="transparent"
        />
        {title && (
          <KonvaText
            text={title}
            fontSize={titleFontSize}
            fontStyle="bold"
            fill="#0f172a"
            fontFamily="Inter, sans-serif"
          />
        )}
        {Array.from({ length: lineCount }).map((_, i) => {
          const lineY = titleHeightPx + (i + 1) * lineSpacingPx;
          if (lineY > height) return null;
          return (
            <KonvaLine
              key={`rl-${i}`}
              points={[0, lineY, width, lineY]}
              stroke={lineColor}
              strokeWidth={0.8}
              dash={dash}
            />
          );
        })}
        {component.properties?.content && (
          <KonvaText
            x={2}
            y={titleHeightPx + 2}
            text={component.properties.content}
            width={width - 4}
            fontSize={12}
            fontFamily="'Kalam', cursive, sans-serif"
            fill="#083d8d"
            lineHeight={lineSpacingPx / 12}
          />
        )}
      </Group>
    );
  }

  // Default: text (supports multi-color & multi-size richRuns!)
  const hasRichRuns =
    Array.isArray(component.properties?.richRuns) &&
    component.properties.richRuns.length > 0 &&
    !component.dataBinding?.isDynamic;

  const displayText = component.dataBinding?.isDynamic
    ? `{{ ${component.dataBinding.field || "dynamic_field"} }}`
    : component.properties?.content || "Text";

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
      {/* Transparent hit area so clicking anywhere inside the text box works easily */}
      <Rect
        width={width}
        height={height}
        fill="transparent"
      />
      {hasRichRuns ? (
        <RichTextKonva
          runs={component.properties.richRuns!}
          width={width}
          height={height}
          align={component.properties?.align || "left"}
          lineHeightMultiplier={component.properties?.lineHeight || 1.3}
          defaults={{
            fontSize: component.properties?.fontSize || 14,
            fontFamily: component.properties?.fontFamily || "Inter, sans-serif",
            fontWeight: component.properties?.fontWeight === "bold" ? "bold" : "normal",
            fontStyle: component.properties?.fontStyle === "italic" ? "italic" : "normal",
            color: component.properties?.color || "#1e293b",
          }}
        />
      ) : (
        <KonvaText
          ref={shapeRef}
          text={displayText}
          width={width}
          fontSize={component.properties?.fontSize || 14}
          fontFamily={component.properties?.fontFamily || "Inter, sans-serif"}
          fontStyle={component.properties?.fontWeight === "bold" ? "bold" : "normal"}
          fill={component.properties?.color || "#1e293b"}
          align={component.properties?.align || "left"}
          lineHeight={1.3}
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
    if (nextChild.type === "group" && Array.isArray(nextChild.properties?.children)) {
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
    setIsTextFormatterOpen,
    undo,
    redo,
    zoom,
    gridSnap,
    gridSizeMm,
  } = useTemplateBuilderStore();

  const trRef = useRef<any>(null);
  const stageRef = useRef<any>(null);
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

  // Sync Transformer with all selected nodes
  useEffect(() => {
    if (!trRef.current) return;
    const stage = trRef.current.getStage();
    if (!stage) return;

    const activeIds =
      selectedComponentIds.length > 0
        ? selectedComponentIds
        : selectedComponentId
        ? [selectedComponentId]
        : [];

    const nodes = activeIds
      .map((id) => stage.findOne(`#${id}`))
      .filter(Boolean);

    trRef.current.nodes(nodes);
    trRef.current.getLayer()?.batchDraw();
  }, [selectedComponentId, selectedComponentIds, currentPage.components]);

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

      if (comp.type === "group" && Array.isArray(comp.properties?.children)) {
        updates.properties = {
          ...comp.properties,
          children: scaleChildrenRecursively(comp.properties.children, actualScaleX, actualScaleY),
        };
      }

      updateComponent(id, updates);
    });
  };

  return (
    <div className="relative flex justify-center items-center p-8 bg-slate-200 min-h-[calc(100vh-120px)] overflow-auto select-none">
      <div
        className="relative bg-white shadow-2xl transition-all duration-150 origin-top"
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
              .map((comp: TemplateComponentData) => (
                <CanvasComponentItem
                  key={comp.id}
                  component={comp}
                  isSelected={
                    comp.id === selectedComponentId || selectedComponentIds.includes(comp.id)
                  }
                  onSelect={(e) => {
                    const isMulti = Boolean(e?.evt?.shiftKey || e?.evt?.ctrlKey || e?.evt?.metaKey);
                    if (isMulti) {
                      toggleSelectComponent(comp.id);
                    } else {
                      selectComponent(comp.id);
                    }
                  }}
                  onDoubleClick={() => {
                    if (comp.type === "text") {
                      selectComponent(comp.id);
                      setIsTextFormatterOpen(true);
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
      </div>
    </div>
  );
}
