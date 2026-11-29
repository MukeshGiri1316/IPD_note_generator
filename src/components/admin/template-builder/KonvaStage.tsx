"use client";

import React, { useEffect, useRef, useState } from "react";
import { Stage, Layer, Rect, Text as KonvaText, Image as KonvaImage, Line as KonvaLine, Transformer, Group } from "react-konva";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { TemplateComponentData } from "@/types/template-builder";

const MM_TO_PX = 3.7795275591;
const PX_TO_MM = 1 / MM_TO_PX;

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
  onSelect,
  onChange,
}: {
  component: TemplateComponentData;
  isSelected: boolean;
  onSelect: () => void;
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
      id={component.id}
      x={x}
      y={y}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={(e) => {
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
  onSelect,
  onChange,
}: {
  component: TemplateComponentData;
  isSelected: boolean;
  onSelect: () => void;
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

  const borderColor = p.borderColor || "#94a3b8";
  const borderWidth = Math.max(0.5, (p.borderWidth ?? 0.5) * MM_TO_PX * 0.5);
  const borderStyle = p.borderStyle || "solid";
  const borderRadius = (p.borderRadius ?? 2) * MM_TO_PX * 0.5;
  const headerBg = p.headerBg || "#f1f5f9";
  const headerColor = p.headerColor || "#0f172a";

  const dash = borderStyle === "dashed" ? [5, 5] : borderStyle === "dotted" ? [2, 2] : undefined;

  return (
    <Group
      id={component.id}
      x={x}
      y={y}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={(e) => {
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
      {/* Table Background & Outer Border */}
      <Rect
        ref={shapeRef}
        width={width}
        height={height}
        fill="#ffffff"
        stroke={borderStyle === "none" ? undefined : borderColor}
        strokeWidth={borderStyle === "none" ? 0 : borderWidth}
        dash={dash}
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
              {colIdx < colCount - 1 && (
                <KonvaLine
                  points={[colWidth, 0, colWidth, headerHeight]}
                  stroke={borderColor}
                  strokeWidth={borderWidth}
                  dash={dash}
                />
              )}
            </Group>
          ))}
          {/* Header bottom dividing line */}
          <KonvaLine
            points={[0, headerHeight, width, headerHeight]}
            stroke={borderColor}
            strokeWidth={borderWidth}
            dash={dash}
          />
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

              const showVertDivider = p.cellBorderVertical !== false && (colIdx + colSpan - 1) < colCount - 1 && rawCell?.borderRight !== "none";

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
                      text="🖼️ [Image]"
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
                      y={Math.max(2, (cellH - 12) / 2)}
                      width={cellW - 8}
                      fontSize={10}
                      fontStyle={isObj && rawCell.fontWeight === "bold" ? "bold" : "normal"}
                      fill={isObj && rawCell.color ? rawCell.color : "#1e293b"}
                      align={cellAlign}
                      ellipsis
                      wrap="none"
                    />
                  )}

                  {/* Vertical Column Divider */}
                  {showVertDivider && (
                    <KonvaLine
                      points={[cellW, 0, cellW, cellH]}
                      stroke={rawCell?.borderColor || borderColor}
                      strokeWidth={borderWidth}
                      dash={dash}
                    />
                  )}
                </Group>
              );
            })}

            {/* Horizontal Row Divider */}
            {p.cellBorderHorizontal !== false && rowIdx < rowCount - 1 && (
              <KonvaLine
                points={[0, rowHeight, width, rowHeight]}
                stroke={borderColor}
                strokeWidth={borderWidth}
                dash={dash}
              />
            )}
          </Group>
        );
      })}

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
  onSelect,
  onChange,
}: {
  component: TemplateComponentData;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (updates: Partial<TemplateComponentData>) => void;
}) {
  const shapeRef = useRef<any>(null);
  const x = component.position.x * MM_TO_PX;
  const y = component.position.y * MM_TO_PX;
  const width = component.dimensions.width * MM_TO_PX;
  const height = component.dimensions.height * MM_TO_PX;

  const handleDragEnd = (e: any) => {
    const newX = e.target.x() * PX_TO_MM;
    const newY = e.target.y() * PX_TO_MM;
    onChange({
      position: {
        x: Math.max(0, Math.round(newX * 10) / 10),
        y: Math.max(0, Math.round(newY * 10) / 10),
      },
    });
  };

  if (component.type === "image" || component.type === "signature") {
    return (
      <CanvasImageItem
        component={component}
        isSelected={isSelected}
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
        id={component.id}
        x={x}
        y={y}
        draggable
        onClick={onSelect}
        onTap={onSelect}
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
        id={component.id}
        x={x}
        y={y}
        draggable
        onClick={onSelect}
        onTap={onSelect}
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
        id={component.id}
        x={x}
        y={y}
        draggable
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={handleDragEnd}
      >
        <Rect
          ref={shapeRef}
          width={radius * 2}
          height={radius * 2}
          cornerRadius={radius}
          fill={component.properties?.backgroundColor || "#f1f5f9"}
          stroke={hasBorder ? (component.properties?.borderColor || "#94a3b8") : undefined}
          strokeWidth={hasBorder ? (component.properties?.borderWidth ?? 1) : 0}
          dash={dash}
        />
      </Group>
    );
  }

  if (component.type === "table") {
    return (
      <CanvasTableItem
        component={component}
        isSelected={isSelected}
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
        id={component.id}
        x={x}
        y={y}
        draggable
        onClick={onSelect}
        onTap={onSelect}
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
        id={component.id}
        x={x}
        y={y}
        draggable
        onClick={onSelect}
        onTap={onSelect}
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

  // Default: text
  const displayText = component.dataBinding?.isDynamic
    ? `{{ ${component.dataBinding.field || "dynamic_field"} }}`
    : component.properties?.content || "Text";

  return (
    <Group
      id={component.id}
      x={x}
      y={y}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={handleDragEnd}
    >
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

export default function KonvaStage() {
  const {
    pages,
    currentPageIndex,
    selectedComponentId,
    selectComponent,
    updateComponent,
    deleteComponent,
    duplicateComponent,
    undo,
    redo,
    zoom,
    gridSnap,
    gridSizeMm,
  } = useTemplateBuilderStore();

  const trRef = useRef<any>(null);
  const stageRef = useRef<any>(null);

  const currentPage = pages[currentPageIndex] || {
    width: 210,
    height: 297,
    background: "#ffffff",
    components: [],
  };

  const canvasWidthPx = currentPage.width * MM_TO_PX;
  const canvasHeightPx = currentPage.height * MM_TO_PX;
  const selectedComp = currentPage.components.find((c: TemplateComponentData) => c.id === selectedComponentId);

  // Sync Transformer with selected node
  useEffect(() => {
    if (!trRef.current) return;
    if (selectedComponentId) {
      const stage = trRef.current.getStage();
      const selectedNode = stage.findOne(`#${selectedComponentId}`);
      if (selectedNode) {
        trRef.current.nodes([selectedNode]);
        trRef.current.getLayer()?.batchDraw();
      } else {
        trRef.current.nodes([]);
      }
    } else {
      trRef.current.nodes([]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [selectedComponentId, currentPage.components]);

  // Keyboard shortcuts handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input or textarea
      const target = e.target as HTMLElement;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === "y") {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "d" && selectedComponentId) {
        e.preventDefault();
        duplicateComponent(selectedComponentId);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedComponentId) {
        e.preventDefault();
        deleteComponent(selectedComponentId);
      } else if (e.key === "Escape") {
        selectComponent(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedComponentId, undo, redo, deleteComponent, duplicateComponent, selectComponent]);

  const handleStageClick = (e: any) => {
    // If clicked on empty background, deselect
    if (e.target === e.target.getStage() || e.target.hasName("page-background")) {
      selectComponent(null);
    }
  };

  const handleTransformEnd = () => {
    if (!selectedComponentId) return;
    const stage = stageRef.current;
    if (!stage) return;

    const node = stage.findOne(`#${selectedComponentId}`);
    if (!node) return;

    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    // Reset scale to 1 and adjust width & height
    node.scaleX(1);
    node.scaleY(1);

    const comp = currentPage.components.find((c: TemplateComponentData) => c.id === selectedComponentId);
    if (!comp) return;

    let newWidthMm = (comp.dimensions.width * scaleX);
    let newHeightMm = (comp.dimensions.height * scaleY);
    let newXMm = node.x() * PX_TO_MM;
    let newYMm = node.y() * PX_TO_MM;

    if (gridSnap) {
      newWidthMm = Math.max(gridSizeMm, snapToGrid(newWidthMm, gridSizeMm));
      newHeightMm = Math.max(gridSizeMm, snapToGrid(newHeightMm, gridSizeMm));
      newXMm = snapToGrid(newXMm, gridSizeMm);
      newYMm = snapToGrid(newYMm, gridSizeMm);
    }

    updateComponent(selectedComponentId, {
      position: {
        x: Math.max(0, Math.round(newXMm * 10) / 10),
        y: Math.max(0, Math.round(newYMm * 10) / 10),
      },
      dimensions: {
        width: Math.max(5, Math.round(newWidthMm * 10) / 10),
        height: Math.max(5, Math.round(newHeightMm * 10) / 10),
      },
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
          onMouseDown={handleStageClick}
          onTouchStart={handleStageClick}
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
            {currentPage.components.map((comp: TemplateComponentData) => (
              <CanvasComponentItem
                key={comp.id}
                component={comp}
                isSelected={comp.id === selectedComponentId}
                onSelect={() => selectComponent(comp.id)}
                onChange={(updates) => updateComponent(comp.id, updates)}
              />
            ))}

            {/* Transformer Overlay for active selection */}
            <Transformer
              ref={trRef}
              boundBoxFunc={(oldBox, newBox) => {
                const isLine = selectedComp?.type === "line";
                // Minimum size constraint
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
                selectedComp?.type === "line"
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
