import {
  BuilderComponent,
  BuilderPage,
  BuilderTemplate,
} from "@/types/template-builder";
import {
  resolveFieldValue,
  checkComponentCondition,
} from "./data-resolver";
import { isHandwritingFontName } from "./rich-text";
import {
  buildEmbeddedFontsCss,
  CustomFontDTO,
} from "@/lib/fonts/font-service";
import {
  BLUE_PEN_SVG_FILTER,
  BLUE_PEN_TEXT_SHADOW,
  HANDWRITING_INK_COLOR,
  PreviewFontOverride,
  renderRoughHandwritingHtml,
} from "@/lib/fonts/handwriting-style";

export interface RenderBuilderHtmlOptions {
  fontOverride?: PreviewFontOverride;
  customFonts?: CustomFontDTO[];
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

function buildTokenOverrideSpan(
  resolvedValue: string,
  options?: RenderBuilderHtmlOptions,
  nativeCss = ""
): string {
  const fontMode = options?.fontOverride?.mode || "default";
  const overrideFamily = options?.fontOverride?.fontFamily;

  if (fontMode === "handwriting") {
    const hwFam = overrideFamily || "'Kalam', cursive, sans-serif";
    const style = `font-family: ${hwFam}; color: ${HANDWRITING_INK_COLOR}; letter-spacing: 0.014em; text-shadow: ${BLUE_PEN_TEXT_SHADOW}; filter: url(#blue-pen-rough) contrast(112%) brightness(97%); -webkit-font-smoothing: subpixel-antialiased;`;
    return `<span style="${style}">${renderRoughHandwritingHtml(resolvedValue)}</span>`;
  }

  if (fontMode === "systematic") {
    const sysFam = overrideFamily || "Inter, Arial, sans-serif";
    const style = `font-family: ${sysFam}; color: #0f172a; letter-spacing: normal; text-shadow: none; filter: none;`;
    return `<span style="${style}">${escapeHtml(resolvedValue)}</span>`;
  }

  if (nativeCss) {
    return `<span style="${nativeCss}">${escapeHtml(resolvedValue)}</span>`;
  }
  return escapeHtml(resolvedValue);
}

function renderMixedTemplateText(
  rawText: string,
  dataDictionary: Record<string, unknown>,
  options?: RenderBuilderHtmlOptions,
  nativeIsHw = false
): string {
  const str = String(rawText || "");
  const parts = str.split(/(\{\{\s*[a-zA-Z0-9_.-]+\s*\}\})/g);
  return parts
    .map((part) => {
      const m = part.match(/^\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}$/);
      if (m) {
        const val = resolveFieldValue(m[1], dataDictionary, "");
        if (options?.fontOverride?.mode && options.fontOverride.mode !== "default") {
          return buildTokenOverrideSpan(val, options);
        }
        return nativeIsHw ? renderRoughHandwritingHtml(val) : escapeHtml(val);
      }
      return nativeIsHw ? renderRoughHandwritingHtml(part) : escapeHtml(part);
    })
    .join("");
}

/**
 * Renders a single builder component into an absolutely positioned HTML element.
 */
function renderComponentHtml(
  comp: BuilderComponent,
  dataDictionary: Record<string, unknown>,
  options?: RenderBuilderHtmlOptions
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

  const bgStyle =
    p.backgroundColor && p.backgroundColor !== "transparent"
      ? `background-color: ${p.backgroundColor};`
      : "background-color: transparent;";

  const nonTextPadding =
    comp.type !== "text" &&
    comp.type !== "line" &&
    comp.type !== "table" &&
    (p.paddingTop !== undefined ||
      p.paddingRight !== undefined ||
      p.paddingBottom !== undefined ||
      p.paddingLeft !== undefined)
      ? `padding: ${p.paddingTop ?? 0}mm ${p.paddingRight ?? 0}mm ${p.paddingBottom ?? 0}mm ${p.paddingLeft ?? 0}mm;`
      : "";

  const isTextComp = comp.type === "text";

  const baseStyle = `
    position: absolute;
    left: ${x}mm;
    top: ${y}mm;
    width: ${width}mm;
    ${isTextComp ? `min-height: ${height}mm; height: auto; overflow: visible;` : `height: ${height}mm; overflow: hidden;`}
    z-index: ${comp.zIndex ?? 0};
    box-sizing: border-box;
    ${bgStyle}
    ${nonTextPadding}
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
        .map((child) => renderComponentHtml(child, dataDictionary, options))
        .join("");

      return `<div style="position: absolute; left: ${x}mm; top: ${y}mm; width: ${width}mm; height: ${height}mm; z-index: ${comp.zIndex || 1}; box-sizing: border-box; overflow: visible; ${groupBg} ${groupBorder}">${childrenHtml}</div>`;
    }

    case "card": {
      const children: BuilderComponent[] = Array.isArray(p.children) ? p.children : [];
      const sortedChildren = [...children].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
      const cardBg = p.backgroundColor && p.backgroundColor !== "transparent" ? `background-color: ${p.backgroundColor};` : "background-color: transparent;";
      const padT = p.paddingTop ?? p.padding ?? 0;
      const padR = p.paddingRight ?? p.padding ?? 0;
      const padB = p.paddingBottom ?? p.padding ?? 0;
      const padL = p.paddingLeft ?? p.padding ?? 0;
      const showCardBorder = p.showBorder !== false && p.borderStyle !== "none" && (p.borderWidth ?? 0.5) > 0;
      const cardRadius = p.borderRadius !== undefined ? p.borderRadius : 2;
      const cardBorder = showCardBorder
        ? `border: ${p.borderWidth ?? 0.5}mm ${p.borderStyle || "solid"} ${p.borderColor || "#cbd5e1"}; border-radius: ${cardRadius}mm;`
        : `border-radius: ${cardRadius}mm;`;
      const accentBorder = p.accentColor
        ? `border-left: 1.4mm solid ${p.accentColor};`
        : "";

      const headerBarHtml = p.headerText
        ? `<div style="height: 7mm; flex-shrink: 0; width: 100%; background-color: ${p.headerBg || "#1e293b"}; color: ${p.headerColor || "#ffffff"}; font-size: ${p.headerFontSize || 10}px; font-weight: bold; font-family: ${p.defaultFontFamily || "Inter, Arial, sans-serif"}; display: flex; align-items: center; padding: 0 3mm; box-sizing: border-box;">${escapeHtml(p.headerText)}</div>`
        : "";

      const childrenHtml = sortedChildren
        .map((child) => {
          const inherit = child.properties?.inheritParentStyle !== false;
          const resolvedChild: BuilderComponent = inherit
            ? {
                ...child,
                properties: {
                  ...child.properties,
                  color: p.defaultColor || child.properties?.color || "#0f172a",
                  fontSize: p.defaultFontSize || child.properties?.fontSize || 10,
                  fontFamily: p.defaultFontFamily || child.properties?.fontFamily || "Inter, Arial, sans-serif",
                },
              }
            : child;
          return renderComponentHtml(resolvedChild, dataDictionary, options);
        })
        .join("");

      const innerAreaHeight = p.headerText ? "calc(100% - 7mm)" : "100%";
      return `<div style="position: absolute; left: ${x}mm; top: ${y}mm; width: ${width}mm; height: ${height}mm; z-index: ${comp.zIndex ?? 0}; box-sizing: border-box; overflow: hidden; display: flex; flex-direction: column; ${cardBg} ${cardBorder} ${accentBorder}">${headerBarHtml}<div style="width: 100%; height: ${innerAreaHeight}; padding: ${padT}mm ${padR}mm ${padB}mm ${padL}mm; box-sizing: border-box; overflow: hidden;"><div style="position: relative; width: 100%; height: 100%; overflow: hidden;">${childrenHtml}</div></div></div>`;
    }

    case "text": {
      const hasRichRuns =
        Array.isArray(p.richRuns) &&
        p.richRuns.length > 0 &&
        !(comp.dataBinding?.isDynamic && comp.dataBinding.field);

      const fontMode = options?.fontOverride?.mode || "default";
      const customHwFamilies = new Set(
        (options?.customFonts || [])
          .filter((f) => f.category === "HANDWRITING")
          .map((f) => f.fontFamily.toLowerCase())
      );
      const isNativeHw =
        Boolean(p.isHandwritten) ||
        isHandwritingFontName(p.fontFamily) ||
        Boolean(
          p.fontFamily &&
            Array.from(customHwFamilies).some((cf) =>
              p.fontFamily!.toLowerCase().includes(cf)
            )
        );

      const isWholeComponentToken = Boolean(
        comp.dataBinding?.isDynamic && comp.dataBinding.field
      );

      // Keep static element labels/text in their own configured font & color;
      // only apply Preview fontOverride when the component itself is a bound token
      // or per-token inline {{ ... }} span inside static text!
      const applyWholeTokenOverride =
        isWholeComponentToken && fontMode !== "default";

      const useHandwriting = applyWholeTokenOverride
        ? fontMode === "handwriting"
        : isNativeHw;

      const fontFamily = applyWholeTokenOverride
        ? fontMode === "handwriting"
          ? options?.fontOverride?.fontFamily || "'Kalam', cursive, sans-serif"
          : options?.fontOverride?.fontFamily || "Inter, Arial, sans-serif"
        : p.fontFamily || (isNativeHw ? "'Kalam', cursive, sans-serif" : "Inter, Arial, sans-serif");

      const resolvedColor = applyWholeTokenOverride
        ? fontMode === "handwriting"
          ? HANDWRITING_INK_COLOR
          : "#0f172a"
        : p.color || (isNativeHw ? HANDWRITING_INK_COLOR : "#1e293b");

      const roughPenCss = useHandwriting
        ? `text-shadow: ${BLUE_PEN_TEXT_SHADOW}; filter: url(#blue-pen-rough) contrast(112%) brightness(97%); -webkit-font-smoothing: subpixel-antialiased;`
        : "";

      const textStyle = `
        ${baseStyle}
        font-family: ${fontFamily};
        font-size: ${p.fontSize || 14}px;
        font-weight: ${p.fontWeight || "normal"};
        font-style: ${p.fontStyle || "normal"};
        text-decoration: ${p.textDecoration || "none"};
        color: ${resolvedColor};
        text-align: ${p.align || "left"};
        line-height: ${p.lineHeight || 1.3};
        letter-spacing: ${useHandwriting ? "0.014em" : `${p.letterSpacing || 0}px`};
        white-space: pre-wrap;
        word-break: break-word;
        ${roughPenCss}
      `.replace(/\s+/g, " ").trim();

      if (hasRichRuns) {
        const runsHtml = p.richRuns!
          .map((run) => {
            const runIsNativeHw = isHandwritingFontName(run.fontFamily);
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
            const innerRun = renderMixedTemplateText(
              String(run.text || ""),
              dataDictionary,
              options,
              runIsNativeHw
            );
            return `<span style="${runStyles}">${innerRun}</span>`;
          })
          .join("");

        return `<div style="${textStyle}">${runsHtml}</div>`;
      }

      let renderedBody: string;
      if (isWholeComponentToken && comp.dataBinding?.field) {
        let rawContent = resolveFieldValue(
          comp.dataBinding.field,
          dataDictionary,
          comp.dataBinding.fallback || p.content || p.text || ""
        );
        rawContent = applyWordLimit(rawContent, comp.dataBinding.maxWords);
        renderedBody = useHandwriting
          ? renderRoughHandwritingHtml(rawContent)
          : escapeHtml(rawContent);
      } else {
        const rawContent = String(p.content || p.text || "");
        renderedBody = renderMixedTemplateText(
          rawContent,
          dataDictionary,
          options,
          isNativeHw
        );
      }

      if (p.hasDottedLine) {
        const dottedColor = p.borderColor || p.color || "#94a3b8";
        return `
          <div style="${textStyle}">
            <span>${renderedBody}</span>
            <div style="position: absolute; left: 0; right: 0; bottom: 0.4mm; border-bottom: 0.35mm dotted ${dottedColor}; pointer-events: none;"></div>
          </div>`;
      }

      return `<div style="${textStyle}">${renderedBody}</div>`;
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
        return `<div style="${baseStyle}; border: 1px dashed #94a3b8; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #64748b;">[Image Placeholder]</div>`;
      }

      const imgStyle = `
        width: 100%;
        height: 100%;
        opacity: ${p.opacity !== undefined ? p.opacity : 1};
        border-radius: ${p.borderRadius || 0}mm;
      `.replace(/\s+/g, " ").trim();

      return `<div style="${baseStyle}"><img src="${escapeHtml(src)}" style="${imgStyle}; object-fit: ${p.fit || "contain"}; display: block;" /></div>`;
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
      const fill = p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : p.fill || "transparent";
      const radius = p.borderRadius ? `${p.borderRadius}px` : "0";
      const rPad = `${p.paddingTop ?? 1.5}mm ${p.paddingRight ?? 1.5}mm ${p.paddingBottom ?? 1.5}mm ${p.paddingLeft ?? 1.5}mm`;
      const innerHtml = p.content
        ? renderMixedTemplateText(String(p.content), dataDictionary, options)
        : "";

      return `<div style="${baseStyle}; border: ${stroke}; background-color: ${fill}; border-radius: ${radius}; padding: ${rPad}; font-family: ${p.fontFamily || "Inter, Arial, sans-serif"}; font-size: ${p.fontSize || 12}px; font-weight: ${p.fontWeight || "normal"}; font-style: ${p.fontStyle || "normal"}; text-decoration: ${p.textDecoration || "none"}; color: ${p.color || "#0f172a"}; text-align: ${p.align || "left"}; line-height: 1.3; white-space: pre-wrap;">${innerHtml}</div>`;
    }

    case "circle": {
      const showBorder = p.showBorder !== false && p.borderStyle !== "none";
      const strokeColor = p.borderColor || p.stroke || "#94a3b8";
      const borderWidth = showBorder ? (p.borderWidth !== undefined ? p.borderWidth : 1) : 0;
      const borderStyle = p.borderStyle || (borderWidth > 0 ? "solid" : "none");
      const stroke = showBorder && borderWidth > 0 ? `${borderWidth}px ${borderStyle} ${strokeColor}` : "none";
      const fill = p.backgroundColor && p.backgroundColor !== "transparent" ? p.backgroundColor : p.fill || "transparent";
      const cPad = `${p.paddingTop ?? 1}mm ${p.paddingRight ?? 1}mm ${p.paddingBottom ?? 1}mm ${p.paddingLeft ?? 1}mm`;
      const innerHtml = p.content
        ? renderMixedTemplateText(String(p.content), dataDictionary, options)
        : "";

      return `<div style="${baseStyle}; border: ${stroke}; background-color: ${fill}; border-radius: 50%; padding: ${cPad}; display: flex; align-items: center; justify-content: center; text-align: ${p.align || "center"}; font-family: ${p.fontFamily || "Inter, Arial, sans-serif"}; font-size: ${p.fontSize || 10}px; font-weight: ${p.fontWeight || "normal"}; font-style: ${p.fontStyle || "normal"}; text-decoration: ${p.textDecoration || "none"}; color: ${p.color || "#0f172a"}; line-height: 1.3; white-space: pre-wrap;">${innerHtml}</div>`;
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
        showHeader ? headers.length : 0,
        ...rawRows.map((r: any) => (Array.isArray(r) ? r.length : 1)),
        1
      );
      const headerHeightMm = showHeader && headers.length > 0 ? Math.min(26 / 3.7795, height * 0.3) : 0;
      const bodyRowCount = Math.max(1, rawRows.length);
      const bodyRowHeightMm = Math.max(3, (height - headerHeightMm) / bodyRowCount);
      const colWidthsArr: number[] = Array.isArray(p.colWidths) && p.colWidths.length === totalCols
        ? p.colWidths
        : Array.from({ length: totalCols }, () => 100 / totalCols);

      const tableHtml = `
        <table style="width: 100%; height: 100%; table-layout: fixed; border-collapse: collapse; font-size: ${p.fontSize || 10}px; font-family: ${p.fontFamily || "Inter, Arial, sans-serif"}; font-weight: ${p.fontWeight || "normal"}; font-style: ${p.fontStyle || "normal"}; text-decoration: ${p.textDecoration || "none"}; color: ${p.color || "#0f172a"};">
          <colgroup>
            ${colWidthsArr.map((w) => `<col style="width: ${w}%;" />`).join("")}
          </colgroup>
          ${
            showHeader && headers.length > 0
              ? `<thead>
                  <tr style="height: ${headerHeightMm.toFixed(2)}mm; background-color: ${headerBg}; color: ${headerColor}; font-weight: bold; font-size: ${p.headerFontSize || p.fontSize || 11}px;">
                    ${headers
                      .map(
                        (h, colIdx) =>
                          `<th style="border-top: none; border-left: none; border-bottom: ${gridHCss}; border-right: ${colIdx < headers.length - 1 ? gridVCss : "none"}; padding: ${cellPadding}mm; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(h)}</th>`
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
                <tr style="height: ${bodyRowHeightMm.toFixed(2)}mm; ${defaultRowBg}">
                  ${cells
                    .map((rawCell: any, colIdx: number) => {
                      if (rawCell && rawCell.isMerged) return ""; // Skip cell consumed by colSpan/rowSpan

                      const isObj = rawCell && typeof rawCell === "object";
                      const cellType = isObj && (rawCell.type === "image" || Boolean(rawCell.imageUrl)) ? "image" : "text";
                      const cellBg = isObj && rawCell.backgroundColor && rawCell.backgroundColor !== "transparent" ? `background-color: ${rawCell.backgroundColor};` : "";
                      const cellAlign = isObj && rawCell.align ? rawCell.align : "left";
                      const cSpan = isObj && rawCell.colSpan && rawCell.colSpan > 1 ? rawCell.colSpan : 1;
                      const rSpan = isObj && rawCell.rowSpan && rawCell.rowSpan > 1 ? rawCell.rowSpan : 1;
                      const colSpanAttr = cSpan > 1 ? `colspan="${cSpan}"` : "";
                      const rowSpanAttr = rSpan > 1 ? `rowspan="${rSpan}"` : "";

                      const cPadTop = isObj && rawCell.paddingTop !== undefined ? rawCell.paddingTop : (p.paddingTop ?? cellPadding);
                      const cPadRight = isObj && rawCell.paddingRight !== undefined ? rawCell.paddingRight : (p.paddingRight ?? cellPadding);
                      const cPadBottom = isObj && rawCell.paddingBottom !== undefined ? rawCell.paddingBottom : (p.paddingBottom ?? cellPadding);
                      const cPadLeft = isObj && rawCell.paddingLeft !== undefined ? rawCell.paddingLeft : (p.paddingLeft ?? cellPadding);
                      const cellPadCss = `padding: ${cPadTop}mm ${cPadRight}mm ${cPadBottom}mm ${cPadLeft}mm;`;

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
                          <td ${colSpanAttr} ${rowSpanAttr} style="${currentBorderCss} ${cellPadCss} text-align: ${cellAlign}; vertical-align: middle; ${cellBg}">
                            ${
                              imgUrl
                                ? `<img src="${escapeHtml(imgUrl)}" style="max-height: 100%; max-width: 100%; object-fit: contain; display: block; margin: ${cellAlign === "center" ? "0 auto" : cellAlign === "right" ? "0 0 0 auto" : "0"};" />`
                                : `<span style="color: #94a3b8; font-size: 7.5pt;">[No Image]</span>`
                            }
                          </td>`;
                      }

                      // Text cell: apply fontOverride ONLY to token cells or {{ token }} spans
                      const rawText = isObj ? String(rawCell.content || "") : String(rawCell || "");
                      const isRepeatingTokenRow = Boolean(
                        comp.dataBinding?.isDynamic && comp.dataBinding.repeatingField
                      );
                      const tdMode = options?.fontOverride?.mode || "default";
                      const tdNativeHw = isHandwritingFontName(
                        (isObj && rawCell.fontFamily) || p.fontFamily
                      );

                      const fontW = isObj && rawCell.fontWeight ? `font-weight: ${rawCell.fontWeight};` : "";
                      const fontSt = isObj && rawCell.fontStyle ? `font-style: ${rawCell.fontStyle};` : "";
                      const fontDeco = isObj && rawCell.textDecoration ? `text-decoration: ${rawCell.textDecoration};` : "";
                      const fontFam = isObj && rawCell.fontFamily ? `font-family: ${rawCell.fontFamily};` : "";
                      const fontS = isObj && rawCell.fontSize ? `font-size: ${rawCell.fontSize}px;` : "";
                      const textC = isObj && rawCell.color ? `color: ${rawCell.color};` : "";

                      let renderedCellText: string;
                      if (isRepeatingTokenRow) {
                        renderedCellText =
                          tdMode !== "default"
                            ? buildTokenOverrideSpan(rawText, options)
                            : tdNativeHw
                            ? renderRoughHandwritingHtml(rawText)
                            : escapeHtml(rawText);
                      } else {
                        renderedCellText = renderMixedTemplateText(
                          rawText,
                          dataDictionary,
                          options,
                          tdNativeHw
                        );
                      }

                      return `<td ${colSpanAttr} ${rowSpanAttr} style="${currentBorderCss} ${cellPadCss} text-align: ${cellAlign}; vertical-align: middle; ${cellBg} ${fontW} ${fontSt} ${fontDeco} ${fontFam} ${fontS} ${textC}">${renderedCellText}</td>`;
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
      const isResidentSlot =
        comp.dataBinding?.field === "signature.resident" ||
        role.toLowerCase().includes("resident") ||
        (comp.name || "").toLowerCase().includes("resident");
      const fallbackAutoField = isResidentSlot
        ? "signature.resident"
        : "signature.consultant";
      const resolvedConsultantName =
        typeof dataDictionary["admission.consultant"] === "string"
          ? dataDictionary["admission.consultant"]
          : "";
      const rawName = p.signerName || label || "";
      const name =
        !isResidentSlot &&
        (!rawName ||
          rawName === "Doctor Signature" ||
          rawName === "Signature" ||
          rawName === "Consultant Signature") &&
        resolvedConsultantName
          ? resolvedConsultantName
          : rawName || "Doctor Signature";

      let sigUrl = p.signatureUrl || p.url || comp.asset?.secureUrl || "";
      if (comp.dataBinding?.isDynamic && comp.dataBinding.field) {
        sigUrl = resolveFieldValue(comp.dataBinding.field, dataDictionary, sigUrl);
      } else if (!sigUrl) {
        sigUrl = resolveFieldValue(fallbackAutoField, dataDictionary, "");
      }

      if (sigUrl) {
        return `<img src="${escapeHtml(sigUrl)}" style="${baseStyle}; object-fit: ${p.fit || "contain"}; display: block;" />`;
      }

      const showLine = p.showLine !== false;
      const showDate = p.showDate === true;

      return `
        <div style="${baseStyle}; display: flex; flex-direction: column; justify-content: flex-end; text-align: ${p.align || "center"}; font-family: ${p.fontFamily || "Inter, Arial, sans-serif"}; font-size: ${p.fontSize || 12}px; font-weight: ${p.fontWeight || "600"}; font-style: ${p.fontStyle || "normal"}; text-decoration: ${p.textDecoration || "none"}; border: 1px dashed #94a3b8; padding: ${p.paddingTop ?? 1.5}mm ${p.paddingRight ?? 1.5}mm ${p.paddingBottom ?? 1.5}mm ${p.paddingLeft ?? 1.5}mm;">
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
        <div style="${baseStyle}; display: flex; align-items: center; gap: 6px; font-family: ${p.fontFamily || "Inter, Arial, sans-serif"}; font-size: ${fontSize}px; font-weight: ${p.fontWeight || "normal"}; font-style: ${p.fontStyle || "normal"}; text-decoration: ${p.textDecoration || "none"}; color: ${color};">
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

      const rlMode = options?.fontOverride?.mode || "default";
      const rlOverrideFamily = options?.fontOverride?.fontFamily;
      const rlFontFamily = p.fontFamily || "Inter, Arial, sans-serif";
      const rlColor = p.color || "#0f172a";
      const rlFontWeight = p.fontWeight || "bold";
      const rlFontStyle = p.fontStyle || "normal";
      const rlDeco = p.textDecoration || "none";
      const padT = p.paddingTop ?? 0;
      const padR = p.paddingRight ?? 0;
      const padB = p.paddingBottom ?? 0;
      const padL = p.paddingLeft ?? 0;
      const innerPadCss = padT || padR || padB || padL ? `padding: ${padT}mm ${padR}mm ${padB}mm ${padL}mm;` : "";

      const rlIsToken =
        Boolean(comp.dataBinding?.isDynamic && comp.dataBinding.field) ||
        /\{\{\s*[a-zA-Z0-9_.-]+\s*\}\}/.test(String(p.content || ""));
      const rlApplyOverride = rlIsToken && rlMode !== "default";
      const rlContentIsSystematic = rlApplyOverride ? rlMode === "systematic" : false;
      const rlContentFamily = rlApplyOverride
        ? rlContentIsSystematic
          ? rlOverrideFamily || "Inter, Arial, sans-serif"
          : rlOverrideFamily || "'Kalam', cursive, sans-serif"
        : "'Kalam', cursive, sans-serif";
      const rlContentColor = rlContentIsSystematic ? "#0f172a" : HANDWRITING_INK_COLOR;
      const rlContentRoughCss = rlContentIsSystematic
        ? ""
        : `text-shadow: ${BLUE_PEN_TEXT_SHADOW}; filter: url(#blue-pen-rough) contrast(112%) brightness(97%); letter-spacing: 0.015em; -webkit-font-smoothing: subpixel-antialiased;`;
      const rlContentBody = rlIsToken
        ? comp.dataBinding?.isDynamic
          ? rlContentIsSystematic
            ? escapeHtml(content)
            : renderRoughHandwritingHtml(content)
          : renderMixedTemplateText(content, dataDictionary, options, true)
        : renderRoughHandwritingHtml(content);

      return `
        <div style="${baseStyle}; ${innerPadCss} font-family: ${rlFontFamily};">
          ${title ? `<div style="font-weight: ${rlFontWeight}; font-style: ${rlFontStyle}; text-decoration: ${rlDeco}; font-size: ${titleFontSize}px; line-height: ${titleHeightPx}px; height: ${titleHeightPx}px; color: ${rlColor};">${escapeHtml(title)}</div>` : ""}
          <div style="position: relative; width: 100%;">
            ${linesHtml}
            ${content ? `
              <div style="position: absolute; top: 0.5mm; left: 0.5mm; width: calc(100% - 1mm); font-family: ${rlContentFamily}; color: ${rlContentColor}; font-size: 12px; line-height: ${lineSpacing}mm; pointer-events: none; white-space: pre-wrap; word-break: break-word; overflow: hidden; ${rlContentRoughCss}">
                ${rlContentBody}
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
  dataDictionary: Record<string, unknown>,
  options?: RenderBuilderHtmlOptions
): string {
  const embeddedFontsCss = buildEmbeddedFontsCss(options?.customFonts || []);

  const sortedPages = [...template.pages].sort((a, b) => a.pageNumber - b.pageNumber);
  const firstPage = sortedPages[0] || { width: 210, height: 297 };

  const pageCssRules = sortedPages
    .map(
      (p, idx) =>
        `@page template_page_${idx} { size: ${p.width || 210}mm ${p.height || 297}mm; margin: 0; }`
    )
    .join("\n    ");

  const pagesHtml = sortedPages
    .map((page, index) => {
      const sortedComponents = [...(page.components || [])].sort(
        (a, b) => (a.zIndex || 0) - (b.zIndex || 0)
      );

      const componentsHtml = sortedComponents
        .map((comp) => renderComponentHtml(comp, dataDictionary, options))
        .join("\n");

      const pageMeta = (page.metadata || {}) as Record<string, any>;
      const pageBorderCfg = pageMeta.pageBorder as
        | { enabled?: boolean; color?: string; width?: number; style?: string; inset?: number }
        | undefined;
      const pageBorderHtml = pageBorderCfg?.enabled
        ? `<div style="position: absolute; inset: ${pageBorderCfg.inset ?? 6}mm; border: ${pageBorderCfg.width ?? 0.5}mm ${pageBorderCfg.style || "solid"} ${pageBorderCfg.color || "#334155"}; pointer-events: none; z-index: 0;"></div>`
        : "";

      const isLast = index === sortedPages.length - 1;

      return `
        <div class="a4-page" style="page: template_page_${index}; width: ${page.width || 210}mm; height: ${page.height || 297}mm; background: ${page.background || "#ffffff"}; ${isLast ? "" : "page-break-after: always;"}">
          ${pageBorderHtml}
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
    ${embeddedFontsCss}

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    @page {
      size: ${firstPage.width || 210}mm ${firstPage.height || 297}mm;
      margin: 0;
    }
    ${pageCssRules}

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
  ${BLUE_PEN_SVG_FILTER}
  ${pagesHtml}
</body>
</html>`;
}
