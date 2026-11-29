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
    ? `border: ${p.borderWidth || 0.5}mm ${p.borderStyle || "solid"} ${p.borderColor || "#cbd5e1"}; border-radius: ${p.borderRadius || 0}mm;`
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
    case "text": {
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

      const isHandwritten = p.isHandwritten || p.fontFamily?.toLowerCase().includes("kalam");
      const fontFamily = isHandwritten
        ? "'Kalam', cursive, sans-serif"
        : p.fontFamily || "Arial, sans-serif";

      const textStyle = `
        ${baseStyle}
        font-family: ${fontFamily};
        font-size: ${p.fontSize || 10}pt;
        font-weight: ${p.fontWeight || "normal"};
        font-style: ${p.fontStyle || "normal"};
        text-decoration: ${p.textDecoration || "none"};
        color: ${p.color || (isHandwritten ? "#083d8d" : "#000000")};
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

      if (p.hasDottedLine) {
        const dottedColor = p.borderColor || p.color || "#94a3b8";
        const isMultiLine = rawContent.includes("\n") || rawContent.length > 55;
        if (isMultiLine) {
          return `
            <div style="${textStyle}; background-image: repeating-linear-gradient(to bottom, transparent 0mm, transparent calc(6mm - 0.4mm), ${dottedColor} calc(6mm - 0.4mm), ${dottedColor} 6mm); line-height: 6mm; background-size: 100% 6mm;">
              ${escapeHtml(rawContent)}
            </div>`;
        }
        return `
          <div style="${textStyle}; display: flex; align-items: baseline;">
            <span style="padding-right: 1.5mm;">${escapeHtml(rawContent)}</span>
            <span style="flex: 1; border-bottom: 0.4mm dotted ${dottedColor}; height: 1em;"></span>
          </div>`;
      }

      return `<div style="${textStyle}">${escapeHtml(rawContent)}</div>`;
    }

    case "image": {
      let src = p.url || "";
      if (comp.dataBinding?.isDynamic && comp.dataBinding.field) {
        src = resolveFieldValue(
          comp.dataBinding.field,
          dataDictionary,
          comp.dataBinding.fallback || p.url || ""
        );
      }

      if (!src) {
        return `<div style="${baseStyle}; border: 1px dashed #bbb; display: flex; align-items: center; justify-content: center; font-size: 8pt; color: #888;">[Image]</div>`;
      }

      const imgStyle = `
        ${baseStyle}
        opacity: ${p.opacity !== undefined ? p.opacity : 1};
        border-radius: ${p.borderRadius || 0}mm;
      `.replace(/\s+/g, " ").trim();

      return `<img src="${escapeHtml(src)}" style="${imgStyle}; object-fit: ${p.fit || "contain"}; display: block;" />`;
    }

    case "line": {
      const stroke = p.strokeColor || p.stroke || "#000000";
      const strokeWidth = p.strokeWidth || 0.5; // mm
      const borderStyle = p.strokeStyle || (Array.isArray(p.strokeDash) && p.strokeDash.length > 0 ? "dashed" : "solid");

      // Horizontal line default
      return `
        <div style="${baseStyle}; display: flex; align-items: center;">
          <div style="width: 100%; border-top: ${strokeWidth}mm ${borderStyle} ${stroke};"></div>
        </div>
      `.replace(/\s+/g, " ").trim();
    }

    case "rectangle": {
      const showBorder = p.showBorder !== false && p.borderStyle !== "none";
      const strokeColor = p.borderColor || p.stroke || "#cbd5e1";
      const borderWidth = showBorder ? (p.borderWidth !== undefined ? p.borderWidth : 0.5) : 0;
      const borderStyle = p.borderStyle || (borderWidth > 0 ? "solid" : "none");
      const stroke = showBorder && borderWidth > 0 ? `${borderWidth}mm ${borderStyle} ${strokeColor}` : "none";
      const fill = p.backgroundColor || p.fill || "transparent";
      const radius = p.borderRadius ? `${p.borderRadius}mm` : "0";

      return `<div style="${baseStyle}; border: ${stroke}; background-color: ${fill}; border-radius: ${radius};"></div>`;
    }

    case "circle": {
      const showBorder = p.showBorder !== false && p.borderStyle !== "none";
      const strokeColor = p.borderColor || p.stroke || "#94a3b8";
      const borderWidth = showBorder ? (p.borderWidth !== undefined ? p.borderWidth : 0.5) : 0;
      const borderStyle = p.borderStyle || (borderWidth > 0 ? "solid" : "none");
      const stroke = showBorder && borderWidth > 0 ? `${borderWidth}mm ${borderStyle} ${strokeColor}` : "none";
      const fill = p.backgroundColor || p.fill || "transparent";

      return `<div style="${baseStyle}; border: ${stroke}; background-color: ${fill}; border-radius: 50%;"></div>`;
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

      const borderColor = p.borderColor || "#94a3b8";
      const borderWidth = p.borderWidth !== undefined ? p.borderWidth : 0.4; // mm
      const borderStyle = p.borderStyle || "solid";
      const borderRadius = p.borderRadius || 0; // mm
      const headerBg = p.headerBg || "#f3f4f6";
      const headerColor = p.headerColor || "#000000";
      const cellPadding = p.cellPadding !== undefined ? p.cellPadding : 1.5; // mm

      const borderCss = borderStyle === "none" || borderWidth === 0
        ? "none"
        : `${borderWidth}mm ${borderStyle} ${borderColor}`;

      const tableWrapperStyle = `
        ${baseStyle}
        border-radius: ${borderRadius}mm;
        overflow: hidden;
        border: ${borderCss};
        box-sizing: border-box;
      `.replace(/\s+/g, " ").trim();

      const tableHtml = `
        <table style="width: 100%; height: 100%; border-collapse: collapse; font-size: ${p.fontSize || 8.5}pt; font-family: ${p.fontFamily || "Arial, sans-serif"};">
          ${
            showHeader && headers.length > 0
              ? `<thead>
                  <tr style="background-color: ${headerBg}; color: ${headerColor}; font-weight: bold;">
                    ${headers
                      .map(
                        (h) =>
                          `<th style="border: ${borderCss}; padding: ${cellPadding}mm; text-align: left;">${escapeHtml(h)}</th>`
                      )
                      .join("")}
                  </tr>
                </thead>`
              : ""
          }
          <tbody>
            ${rawRows
              .map((row: any) => {
                const cells = Array.isArray(row) ? row : Object.values(row || {});
                return `
                <tr>
                  ${cells
                    .map((rawCell: any) => {
                      if (rawCell && rawCell.isMerged) return ""; // Skip cell consumed by colSpan/rowSpan

                      const isObj = rawCell && typeof rawCell === "object";
                      const cellType = isObj && rawCell.type === "image" ? "image" : "text";
                      const cellBg = isObj && rawCell.backgroundColor ? `background-color: ${rawCell.backgroundColor};` : "";
                      const cellAlign = isObj && rawCell.align ? rawCell.align : "left";
                      const colSpanAttr = isObj && rawCell.colSpan && rawCell.colSpan > 1 ? `colspan="${rawCell.colSpan}"` : "";
                      const rowSpanAttr = isObj && rawCell.rowSpan && rawCell.rowSpan > 1 ? `rowspan="${rawCell.rowSpan}"` : "";

                      // Build per-cell border CSS
                      let currentBorderCss = `border: ${borderCss};`;
                      if (isObj) {
                        if (rawCell.borderStyle === "none") {
                          currentBorderCss = "border: none;";
                        } else if (rawCell.borderWidth !== undefined || rawCell.borderStyle || rawCell.borderColor) {
                          const w = rawCell.borderWidth !== undefined ? `${rawCell.borderWidth}mm` : `${borderWidth}mm`;
                          const s = rawCell.borderStyle || borderStyle || "solid";
                          const c = rawCell.borderColor || borderColor || "#94a3b8";
                          currentBorderCss = `border: ${w} ${s} ${c};`;
                        }

                        if (rawCell.borderTop) currentBorderCss += ` border-top: ${rawCell.borderTop};`;
                        if (rawCell.borderBottom) currentBorderCss += ` border-bottom: ${rawCell.borderBottom};`;
                        if (rawCell.borderLeft) currentBorderCss += ` border-left: ${rawCell.borderLeft};`;
                        if (rawCell.borderRight) currentBorderCss += ` border-right: ${rawCell.borderRight};`;
                      }

                      if (p.cellBorderHorizontal === false) {
                        currentBorderCss += " border-top: none; border-bottom: none;";
                      }
                      if (p.cellBorderVertical === false) {
                        currentBorderCss += " border-left: none; border-right: none;";
                      }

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
                      const fontS = isObj && rawCell.fontSize ? `font-size: ${rawCell.fontSize}pt;` : "";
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
      const role = p.signerRole || "Authorized Signatory";
      const name = p.signerName || "Dr. Medical Specialist";
      let sigUrl = p.signatureUrl || "";
      if (comp.dataBinding?.isDynamic && comp.dataBinding.field) {
        sigUrl = resolveFieldValue(comp.dataBinding.field, dataDictionary, sigUrl);
      }

      const showLine = p.showLine !== false;
      const showDate = p.showDate !== false;

      return `
        <div style="${baseStyle}; display: flex; flex-direction: column; justify-content: flex-end; text-align: center; font-family: Arial, sans-serif; font-size: 8.5pt;">
          ${
            sigUrl
              ? `<div style="margin-bottom: 1mm;"><img src="${escapeHtml(sigUrl)}" style="max-height: 12mm; max-width: 40mm; object-fit: contain; margin: 0 auto; display: block;" /></div>`
              : `<div style="height: 10mm;"></div>`
          }
          ${showLine ? `<div style="border-top: 0.5mm solid #000; width: 85%; margin: 0 auto 1.5mm;"></div>` : ""}
          <div style="font-weight: bold; color: #111;">${escapeHtml(name)}</div>
          <div style="color: #444; font-size: 7.5pt;">${escapeHtml(role)}</div>
          ${showDate ? `<div style="color: #666; font-size: 7pt; margin-top: 0.5mm;">Date: ${new Date().toLocaleDateString("en-IN")}</div>` : ""}
        </div>
      `.replace(/\s+/g, " ").trim();
    }

    case "checkbox": {
      const isChecked = p.checked === true;
      const isCircle = p.boxStyle === "circle";
      const label = p.label || "";
      const boxSize = p.boxSize || 3.5; // mm
      const color = p.color || "#0f172a";
      const fontSize = p.fontSize || 9;
      const borderRadius = isCircle ? "50%" : "0.5mm";

      return `
        <div style="${baseStyle}; display: flex; align-items: center; gap: 1.5mm; font-family: ${p.fontFamily || "Arial, sans-serif"}; font-size: ${fontSize}pt; color: ${color};">
          <div style="width: ${boxSize}mm; height: ${boxSize}mm; border: 0.4mm solid ${color}; border-radius: ${borderRadius}; display: flex; align-items: center; justify-content: center; font-size: 7pt; font-weight: bold; flex-shrink: 0; background-color: ${isChecked ? "#f1f5f9" : "transparent"};">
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
      const titleFontSize = p.titleFontSize || 9.5;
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
        <div style="${baseStyle}; font-family: Arial, sans-serif; position: relative;">
          ${title ? `<div style="font-weight: bold; font-size: ${titleFontSize}pt; color: #0f172a; margin-bottom: 1mm;">${escapeHtml(title)}</div>` : ""}
          <div style="position: relative; width: 100%;">
            ${linesHtml}
            ${content ? `
              <div style="position: absolute; top: 0; left: 0; width: 100%; font-family: 'Kalam', cursive, sans-serif; color: #083d8d; font-size: 10pt; line-height: ${lineSpacing}mm; pointer-events: none; white-space: pre-wrap; word-break: break-word; overflow: hidden;">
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
      background: #f3f4f6;
      font-family: Arial, Helvetica, sans-serif;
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
      .a4-page {
        margin: 10px auto;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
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
