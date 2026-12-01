import {
  BuilderComponent,
  BuilderPage,
  BuilderTemplate,
} from "@/types/template-builder";
import {
  resolveFieldValue,
  checkComponentCondition,
} from "./data-resolver";
import * as fs from "fs";
import * as path from "path";

function loadFontAsBase64(relativePath: string): string | null {
  try {
    const absolutePath = path.join(
      process.cwd(),
      "public",
      relativePath.replace(/^public[\\/]/, "")
    );
    const buffer = fs.readFileSync(absolutePath);
    return buffer.toString("base64");
  } catch {
    return null;
  }
}

function escapeHtml(str: string): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function applyWordLimit(text: string, maxWords?: number | null): string {
  if (!maxWords || maxWords <= 0) return text;
  const words = String(text || "").trim().split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(" ") + " …";
}

/**
 * Renders a single builder component into an absolutely positioned HTML element.
 */
function renderComponentHtml(
  comp: BuilderComponent,
  dataDictionary: Record<string, unknown>
): string {
  // Check conditional visibility
  if (comp.dataBinding?.condition) {
    const isVisible = checkComponentCondition(
      comp.dataBinding.condition,
      comp.dataBinding.field,
      dataDictionary
    );
    if (!isVisible) return "";
  }

  const { x, y } = comp.position;
  const { width, height } = comp.dimensions;
  const p = comp.properties || {};

  const hasCustomBorder =
    p.showBorder === true ||
    (p.showBorder !== false &&
      p.borderStyle &&
      p.borderStyle !== "none" &&
      p.borderWidth !== undefined &&
      p.borderWidth > 0 &&
      comp.type !== "rectangle" &&
      comp.type !== "circle" &&
      comp.type !== "line" &&
      comp.type !== "table");

  const borderCss = hasCustomBorder
    ? `border: ${p.borderWidth || 1}px ${p.borderStyle || "solid"} ${p.borderColor || "#cbd5e1"}; border-radius: ${p.borderRadius || 0}px;`
    : "";

  const baseStyle = `
    position: absolute;
    left: ${x}mm;
    top: ${y}mm;
    width: ${width}mm;
    height: ${height}mm;
    z-index: ${comp.zIndex || 1};
    box-sizing: border-box;
    overflow: hidden;
    ${borderCss}
  `.replace(/\s+/g, " ").trim();

  switch (comp.type) {
    case "group": {
      const children: BuilderComponent[] = Array.isArray(p.children) ? p.children : [];
      const sortedChildren = [...children].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
      const groupBg = p.backgroundColor && p.backgroundColor !== "transparent" ? `background-color: ${p.backgroundColor};` : "";
      const showGroupBorder = p.showBorder === true && p.borderStyle !== "none" && (p.borderWidth ?? 0) > 0;
      const groupBorder = showGroupBorder
        ? `border: ${p.borderWidth || 0.5}mm ${p.borderStyle || "solid"} ${p.borderColor || "#cbd5e1"}; border-radius: ${p.borderRadius || 0}mm;`
        : "";

      const childrenHtml = sortedChildren
        .map((child) => renderComponentHtml(child, dataDictionary))
        .join("");

      return `<div style="position: absolute; left: ${x}mm; top: ${y}mm; width: ${width}mm; height: ${height}mm; z-index: ${comp.zIndex || 1}; box-sizing: border-box; overflow: visible; ${groupBg} ${groupBorder}">${childrenHtml}</div>`;
    }

    case "text": {
      const hasRichRuns =
        Array.isArray(p.richRuns) &&
        p.richRuns.length > 0 &&
        !(comp.dataBinding?.isDynamic && comp.dataBinding.field);

      const isHandwritten = p.isHandwritten || p.fontFamily?.toLowerCase().includes("kalam");
      const fontFamily = isHandwritten
        ? "'Kalam', cursive, sans-serif"
        : p.fontFamily || "Inter, Arial, sans-serif";

      const textStyle = `
        ${baseStyle}
        font-family: ${fontFamily};
        font-size: ${p.fontSize || 14}px;
        font-weight: ${p.fontWeight || "normal"};
        font-style: ${p.fontStyle || "normal"};
        text-decoration: ${p.textDecoration || "none"};
        color: ${p.color || (isHandwritten ? "#083d8d" : "#1e293b")};
        text-align: ${p.align || "left"};
        line-height: ${p.lineHeight || 1.3};
        letter-spacing: ${p.letterSpacing || 0}px;
        white-space: pre-wrap;
        word-break: break-word;
        ${
          isHandwritten
            ? "text-shadow: 0.2px 0.2px 0.35px rgba(8, 61, 141, 0.35); filter: contrast(110%);"
            : ""
        }
      `.replace(/\s+/g, " ").trim();

      if (hasRichRuns) {
        const runsHtml = p.richRuns!
          .map((run) => {
            const resolved = String(run.text || "").replace(
              /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
              (_, field) => resolveFieldValue(field, dataDictionary, "")
            );
            const runStyles = [
              run.color ? `color: ${run.color}` : "",
              run.fontSize ? `font-size: ${run.fontSize}px` : "",
              run.fontWeight ? `font-weight: ${run.fontWeight}` : "",
              run.fontStyle ? `font-style: ${run.fontStyle}` : "",
              run.textDecoration && run.textDecoration !== "none"
                ? `text-decoration: ${run.textDecoration}`
                : "",
              run.fontFamily ? `font-family: ${run.fontFamily}` : "",
              run.backgroundColor ? `background-color: ${run.backgroundColor}` : "",
            ]
              .filter(Boolean)
              .join("; ");
            return `<span style="${runStyles}">${escapeHtml(resolved)}</span>`;
          })
          .join("");

        return `<div style="${textStyle}">${runsHtml}</div>`;
      }

      let rawContent = p.content || p.text || "";
      if (comp.dataBinding?.isDynamic && comp.dataBinding.field) {
        rawContent = resolveFieldValue(
          comp.dataBinding.field,
          dataDictionary,
          comp.dataBinding.fallback || p.content || p.text || ""
        );
        rawContent = applyWordLimit(rawContent, comp.dataBinding.maxWords);
      } else {
        // Resolve inline dynamic tokens like {{ patient.name }}
        rawContent = String(rawContent).replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, field) => {
          return resolveFieldValue(field, dataDictionary, "");
        });
        if (comp.dataBinding?.maxWords) {
          rawContent = applyWordLimit(rawContent, comp.dataBinding.maxWords);
        }
      }

      if (p.hasDottedLine) {
        const dottedColor = p.borderColor || p.color || "#94a3b8";
        return `
          <div style="${textStyle}; position: relative;">
            <span>${escapeHtml(rawContent)}</span>
            <div style="position: absolute; left: 0; right: 0; bottom: 0.4mm; border-bottom: 0.35mm dotted ${dottedColor}; pointer-events: none;"></div>
          </div>`;
      }

      return `<div style="${textStyle}">${escapeHtml(rawContent)}</div>`;
    }

    case "image": {
      let src = p.url || comp.asset?.secureUrl || "";
      if (comp.dataBinding?.isDynamic && comp.dataBinding.field) {
        src = resolveFieldValue(
          comp.dataBinding.field,
          dataDictionary,
          comp.dataBinding.fallback || src
        );
      }

      if (!src) {
        return `<div style="${baseStyle}; border: 1px dashed #94a3b8; background: #f1f5f9; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #64748b;">[Image Placeholder]</div>`;
      }

      const imgStyle = `
        ${baseStyle}
        opacity: ${p.opacity !== undefined ? p.opacity : 1};
        border-radius: ${p.borderRadius || 0}mm;
      `.replace(/\s+/g, " ").trim();

      return `<img src="${escapeHtml(src)}" style="${imgStyle}; object-fit: ${p.fit || "fill"}; display: block;" />`;
    }

    case "line": {
      const stroke = p.strokeColor || p.stroke || "#94a3b8";
      const strokeWidth = p.strokeWidth || 1; // px matching Konva strokeWidth
      const borderStyle = p.strokeStyle || (Array.isArray(p.strokeDash) && p.strokeDash.length > 0 ? "dashed" : "solid");

      // Aligned at top (y = 0) to match KonvaLine points={[0, 0, width, 0]}
      return `
        <div style="${baseStyle}; overflow: visible; display: flex; align-items: flex-start;">
          <div style="width: 100%; border-top: ${strokeWidth}px ${borderStyle} ${stroke};"></div>
        </div>
      `.replace(/\s+/g, " ").trim();
    }

    case "rectangle": {
      const showBorder = p.showBorder !== false && p.borderStyle !== "none";
      const strokeColor = p.borderColor || p.stroke || "#cbd5e1";
      const borderWidth = showBorder ? (p.borderWidth !== undefined ? p.borderWidth : 1) : 0;
      const borderStyle = p.borderStyle || (borderWidth > 0 ? "solid" : "none");
      const stroke = showBorder && borderWidth > 0 ? `${borderWidth}px ${borderStyle} ${strokeColor}` : "none";
      const fill = p.backgroundColor || p.fill || "transparent";
      const radius = p.borderRadius ? `${p.borderRadius}px` : "0";
      const innerText = p.content
        ? String(p.content).replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, field) =>
            resolveFieldValue(field, dataDictionary, "")
          )
        : "";

      return `<div style="${baseStyle}; border: ${stroke}; background-color: ${fill}; border-radius: ${radius}; padding: ${innerText ? "2mm" : "0"}; font-size: ${p.fontSize || 12}px; white-space: pre-wrap;">${escapeHtml(innerText)}</div>`;
    }

    case "circle": {
      const showBorder = p.showBorder !== false && p.borderStyle !== "none";
      const strokeColor = p.borderColor || p.stroke || "#94a3b8";
      const borderWidth = showBorder ? (p.borderWidth !== undefined ? p.borderWidth : 1) : 0;
      const borderStyle = p.borderStyle || (borderWidth > 0 ? "solid" : "none");
      const stroke = showBorder && borderWidth > 0 ? `${borderWidth}px ${borderStyle} ${strokeColor}` : "none";
      const fill = p.backgroundColor || p.fill || "#f1f5f9";
      const innerText = p.content
        ? String(p.content).replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, field) =>
            resolveFieldValue(field, dataDictionary, "")
          )
        : "";

      return `<div style="${baseStyle}; border: ${stroke}; background-color: ${fill}; border-radius: 50%; display: flex; align-items: center; justify-content: center; text-align: center; font-size: ${p.fontSize || 10}px; white-space: pre-wrap;">${escapeHtml(innerText)}</div>`;
    }

    case "table": {
      const showHeader = p.showHeader !== false;
      const headers: string[] = p.headers || [];
      let rawRows: any[] = p.rows || [];

      // Check if repeating dynamic list
      if (comp.dataBinding?.isDynamic && comp.dataBinding.repeatingField) {
        const dynamicList = dataDictionary[comp.dataBinding.repeatingField];
        if (Array.isArray(dynamicList) && dynamicList.length > 0) {
          rawRows = dynamicList.map((item: Record<string, unknown>) =>
            Object.values(item).map((val) => ({ type: "text", content: String(val || "") }))
          );
        }
      }

      // Main Outer Table Border (independent side visibility + per-side colors)
      const borderColor = p.borderColor || "#94a3b8";
      const borderWidth = p.borderWidth !== undefined ? p.borderWidth : 0.4; // mm
      const borderStyle = p.borderStyle || "solid";
      const borderRadius = p.borderRadius || 0; // mm

      const outerEnabled = borderStyle !== "none" && borderWidth > 0;
      const outerTopCss =
        outerEnabled && p.borderTop !== false
          ? `${borderWidth}mm ${borderStyle} ${p.borderTopColor || borderColor}`
          : "none";
      const outerRightCss =
        outerEnabled && p.borderRight !== false
          ? `${borderWidth}mm ${borderStyle} ${p.borderRightColor || borderColor}`
          : "none";
      const outerBottomCss =
        outerEnabled && p.borderBottom !== false
          ? `${borderWidth}mm ${borderStyle} ${p.borderBottomColor || borderColor}`
          : "none";
      const outerLeftCss =
        outerEnabled && p.borderLeft !== false
          ? `${borderWidth}mm ${borderStyle} ${p.borderLeftColor || borderColor}`
          : "none";

      // Inner Grid Lines (independent color, width, style from main outer border)
      const gridColor = p.gridColor || borderColor;
      const gridHColor = p.gridHorizontalColor || gridColor;
      const gridVColor = p.gridVerticalColor || gridColor;
      const gridWidth = p.gridWidth !== undefined ? p.gridWidth : borderWidth;
      const gridStyle = p.gridStyle || borderStyle;
      const gridEnabled = gridStyle !== "none" && gridWidth > 0;

      const gridHCss =
        gridEnabled && p.cellBorderHorizontal !== false
          ? `${gridWidth}mm ${gridStyle} ${gridHColor}`
          : "none";
      const gridVCss =
        gridEnabled && p.cellBorderVertical !== false
          ? `${gridWidth}mm ${gridStyle} ${gridVColor}`
          : "none";

      const headerBg = p.headerBg || "#f3f4f6";
      const headerColor = p.headerColor || "#000000";
      const cellPadding = p.cellPadding !== undefined ? p.cellPadding : 1.5; // mm

      const tableWrapperStyle = `
        ${baseStyle}
        border-radius: ${borderRadius}mm;
        overflow: hidden;
        border-top: ${outerTopCss};
        border-right: ${outerRightCss};
        border-bottom: ${outerBottomCss};
        border-left: ${outerLeftCss};
        box-sizing: border-box;
      `.replace(/\s+/g, " ").trim();

      const totalCols = Math.max(
        headers.length,
        Array.isArray(rawRows[0]) ? rawRows[0].length : 1
      );

      const tableHtml = `
        <table style="width: 100%; height: 100%; border-collapse: collapse; font-size: ${p.fontSize || 10}px; font-family: ${p.fontFamily || "Inter, Arial, sans-serif"};">
          ${
            showHeader && headers.length > 0
              ? `<thead>
                  <tr style="background-color: ${headerBg}; color: ${headerColor}; font-weight: bold; font-size: 11px;">
                    ${headers
                      .map(
                        (h, colIdx) =>
                          `<th style="border-top: none; border-left: none; border-bottom: ${gridHCss}; border-right: ${colIdx < headers.length - 1 ? gridVCss : "none"}; padding: ${cellPadding}mm; text-align: left;">${escapeHtml(h)}</th>`
                      )
                      .join("")}
                  </tr>
                </thead>`
              : ""
          }
          <tbody>
            ${rawRows
              .map((row: any, rowIdx: number) => {
                const cells = Array.isArray(row) ? row : Object.values(row || {});
                const isEvenRow = rowIdx % 2 === 1;
                const defaultRowBg = p.stripedRows && isEvenRow ? "background-color: #f8fafc;" : "";

                return `
                <tr style="${defaultRowBg}">
                  ${cells
                    .map((rawCell: any, colIdx: number) => {
                      if (rawCell && rawCell.isMerged) return ""; // Skip cell consumed by colSpan/rowSpan

                      const isObj = rawCell && typeof rawCell === "object";
                      const cellType = isObj && rawCell.type === "image" ? "image" : "text";
                      const cellBg = isObj && rawCell.backgroundColor ? `background-color: ${rawCell.backgroundColor};` : "";
                      const cellAlign = isObj && rawCell.align ? rawCell.align : "left";
                      const cSpan = isObj && rawCell.colSpan && rawCell.colSpan > 1 ? rawCell.colSpan : 1;
                      const rSpan = isObj && rawCell.rowSpan && rawCell.rowSpan > 1 ? rawCell.rowSpan : 1;
                      const colSpanAttr = cSpan > 1 ? `colspan="${cSpan}"` : "";
                      const rowSpanAttr = rSpan > 1 ? `rowspan="${rSpan}"` : "";

                      const isLastRow = rowIdx + rSpan >= rawRows.length;
                      const isLastCol = colIdx + cSpan >= totalCols;

                      // Default inner cell borders suppress edge lines so outer frame controls table edges cleanly
                      let bTop = "none";
                      let bLeft = "none";
                      let bBottom = !isLastRow ? gridHCss : "none";
                      let bRight = !isLastCol ? gridVCss : "none";

                      if (isObj) {
                        if (rawCell.borderStyle === "none") {
                          bTop = "none";
                          bBottom = "none";
                          bLeft = "none";
                          bRight = "none";
                        } else if (rawCell.borderWidth !== undefined || rawCell.borderStyle || rawCell.borderColor) {
                          const w = rawCell.borderWidth !== undefined ? `${rawCell.borderWidth}mm` : `${gridWidth}mm`;
                          const s = rawCell.borderStyle || gridStyle || "solid";
                          const c = rawCell.borderColor || gridColor || "#94a3b8";
                          const customRule = s === "none" ? "none" : `${w} ${s} ${c}`;
                          bTop = customRule;
                          bBottom = customRule;
                          bLeft = customRule;
                          bRight = customRule;
                        }

                        if (rawCell.borderTop) bTop = rawCell.borderTop;
                        if (rawCell.borderBottom) bBottom = rawCell.borderBottom;
                        if (rawCell.borderLeft) bLeft = rawCell.borderLeft;
                        if (rawCell.borderRight) bRight = rawCell.borderRight;
                      }

                      const currentBorderCss = `border-top: ${bTop}; border-right: ${bRight}; border-bottom: ${bBottom}; border-left: ${bLeft};`;

                      if (cellType === "image") {
                        const imgUrl = rawCell.imageUrl || rawCell.url || "";
                        return `
                          <td ${colSpanAttr} ${rowSpanAttr} style="${currentBorderCss} padding: ${cellPadding}mm; text-align: ${cellAlign}; vertical-align: middle; ${cellBg}">
                            ${
                              imgUrl
                                ? `<img src="${escapeHtml(imgUrl)}" style="max-height: 25mm; max-width: 100%; object-fit: contain; display: block; margin: ${cellAlign === "center" ? "0 auto" : cellAlign === "right" ? "0 0 0 auto" : "0"};" />`
                                : `<span style="color: #94a3b8; font-size: 7.5pt;">[No Image]</span>`
                            }
                          </td>`;
                      }

                      // Text cell
                      let rawText = isObj ? String(rawCell.content || "") : String(rawCell || "");
                      // Resolve dynamic tokens like {{ patient.name }}
                      const resolvedText = rawText.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, field) => {
                        return resolveFieldValue(field, dataDictionary, "");
                      });

                      const fontW = isObj && rawCell.fontWeight ? `font-weight: ${rawCell.fontWeight};` : "";
                      const fontS = isObj && rawCell.fontSize ? `font-size: ${rawCell.fontSize}px;` : "";
                      const textC = isObj && rawCell.color ? `color: ${rawCell.color};` : "";

                      return `<td ${colSpanAttr} ${rowSpanAttr} style="${currentBorderCss} padding: ${cellPadding}mm; text-align: ${cellAlign}; vertical-align: middle; ${cellBg} ${fontW} ${fontS} ${textC}">${escapeHtml(resolvedText)}</td>`;
                    })
                    .join("")}
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      `.replace(/\s+/g, " ").trim();

      return `<div style="${tableWrapperStyle}">${tableHtml}</div>`;
    }

    case "signature": {
      const label = p.label || "";
      const role = p.signerRole || "";
      const name = p.signerName || label || "Doctor Signature";
      let sigUrl = p.signatureUrl || p.url || comp.asset?.secureUrl || "";
      if (comp.dataBinding?.isDynamic && comp.dataBinding.field) {
        sigUrl = resolveFieldValue(comp.dataBinding.field, dataDictionary, sigUrl);
      }

      if (sigUrl) {
        return `<img src="${escapeHtml(sigUrl)}" style="${baseStyle}; object-fit: ${p.fit || "contain"}; display: block;" />`;
      }

      const showLine = p.showLine !== false;
      const showDate = p.showDate === true;

      return `
        <div style="${baseStyle}; display: flex; flex-direction: column; justify-content: flex-end; text-align: center; font-family: Inter, Arial, sans-serif; font-size: ${p.fontSize || 12}px; border: 1px dashed #94a3b8; background: #f1f5f9; padding: 1.5mm;">
          <div style="flex: 1;"></div>
          ${showLine ? `<div style="border-top: 0.4mm solid #64748b; width: 85%; margin: 0 auto 1mm;"></div>` : ""}
          <div style="font-weight: 600; color: ${p.color || "#475569"};">${escapeHtml(name)}</div>
          ${role ? `<div style="color: #64748b; font-size: 10px;">${escapeHtml(role)}</div>` : ""}
          ${showDate ? `<div style="color: #64748b; font-size: 9px; margin-top: 0.5mm;">Date: ${new Date().toLocaleDateString("en-IN")}</div>` : ""}
        </div>
      `.replace(/\s+/g, " ").trim();
    }

    case "checkbox": {
      const isChecked = p.checked === true;
      const isCircle = p.boxStyle === "circle";
      const label = p.label || "";
      const boxSizePx = Math.min(18, Math.max(12, (height * 3.7795) * 0.7));
      const color = p.color || "#0f172a";
      const fontSize = p.fontSize || 12;
      const borderRadius = isCircle ? "50%" : "2px";

      return `
        <div style="${baseStyle}; display: flex; align-items: center; gap: 6px; font-family: ${p.fontFamily || "Inter, Arial, sans-serif"}; font-size: ${fontSize}px; color: ${color};">
          <div style="width: ${boxSizePx}px; height: ${boxSizePx}px; border: 1.2px solid ${color}; border-radius: ${borderRadius}; display: flex; align-items: center; justify-content: center; font-size: ${Math.round(boxSizePx * 0.75)}px; font-weight: bold; flex-shrink: 0; background-color: ${isChecked ? "#e2e8f0" : "transparent"};">
            ${isChecked ? (isCircle ? "●" : "✓") : ""}
          </div>
          <span>${escapeHtml(label)}</span>
        </div>
      `;
    }

    case "ruled-lines": {
      const title = p.title || "";
      const lineCount = p.lineCount || 4;
      const lineSpacing = p.lineSpacing || 6; // mm
      const lineStyle = p.lineStyle || "dotted";
      const lineColor = p.lineColor || "#64748b";
      const lineWidth = p.lineWidth || 0.4;
      const titleFontSize = p.titleFontSize || 12;
      const titleHeightPx = title ? titleFontSize * 1.5 : 0;
      let content = p.content || "";

      if (comp.dataBinding?.isDynamic && comp.dataBinding.field) {
        content = resolveFieldValue(comp.dataBinding.field, dataDictionary, comp.dataBinding.fallback || p.content || "");
        content = applyWordLimit(content, comp.dataBinding.maxWords);
      } else if (comp.dataBinding?.maxWords && content) {
        content = applyWordLimit(content, comp.dataBinding.maxWords);
      }

      const linesHtml = Array.from({ length: lineCount })
        .map(() => `<div style="width: 100%; border-bottom: ${lineWidth}mm ${lineStyle} ${lineColor}; height: ${lineSpacing}mm; box-sizing: border-box;"></div>`)
        .join("");

      return `
        <div style="${baseStyle}; font-family: Inter, Arial, sans-serif; position: relative;">
          ${title ? `<div style="font-weight: bold; font-size: ${titleFontSize}px; line-height: ${titleHeightPx}px; height: ${titleHeightPx}px; color: #0f172a;">${escapeHtml(title)}</div>` : ""}
          <div style="position: relative; width: 100%;">
            ${linesHtml}
            ${content ? `
              <div style="position: absolute; top: 0.5mm; left: 0.5mm; width: calc(100% - 1mm); font-family: 'Kalam', cursive, sans-serif; color: #083d8d; font-size: 12px; line-height: ${lineSpacing}mm; pointer-events: none; white-space: pre-wrap; word-break: break-word; overflow: hidden;">
                ${escapeHtml(content)}
              </div>
            ` : ""}
          </div>
        </div>
      `;
    }

    default:
      return "";
  }
}

/**
 * Renders an entire builder template (with all pages and components) into a standalone A4 HTML document.
 */
export function renderBuilderTemplateHtml(
  template: {
    name: string;
    pages: BuilderPage[];
  },
  dataDictionary: Record<string, unknown>
): string {
  const fontBase64 = loadFontAsBase64("public/fonts/Kalam-Regular.woff2");

  const pagesHtml = template.pages
    .sort((a, b) => a.pageNumber - b.pageNumber)
    .map((page, index) => {
      const sortedComponents = [...(page.components || [])].sort(
        (a, b) => (a.zIndex || 0) - (b.zIndex || 0)
      );

      const componentsHtml = sortedComponents
        .map((comp) => renderComponentHtml(comp, dataDictionary))
        .join("\n");

      const isLast = index === template.pages.length - 1;

      return `
        <div class="a4-page" style="width: ${page.width || 210}mm; height: ${page.height || 297}mm; background: ${page.background || "#ffffff"}; ${isLast ? "" : "page-break-after: always;"}">
          ${componentsHtml}
        </div>
      `;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(template.name)}</title>
  <style>
    ${
      fontBase64
        ? `
    @font-face {
      font-family: 'Kalam';
      src: url(data:font/woff2;base64,${fontBase64}) format('woff2');
      font-weight: 400;
      font-style: normal;
    }`
        : ""
    }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    @page {
      size: A4;
      margin: 0;
    }

    body {
      background: #e2e8f0;
      font-family: Inter, Arial, Helvetica, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .a4-page {
      position: relative;
      margin: 0 auto;
      overflow: hidden;
      background: #fff;
    }

    @media screen {
      body {
        padding: 0;
      }
      .a4-page {
        margin: 0 auto 16px auto;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
      }
      .a4-page:last-child {
        margin-bottom: 0;
      }
    }

    @media print {
      body {
        background: #fff;
      }
      .a4-page {
        margin: 0;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
}
