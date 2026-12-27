"use client";

import React, { useMemo, useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { RichTextRun, TemplateComponentData } from "@/types/template-builder";
import {
  FONT_SIZE_PRESETS,
  HIGHLIGHT_COLORS,
  QUICK_COLORS,
  RunStyleState,
  getInlineRichBridge,
} from "@/lib/template-builder/rich-text";
import { useAvailableFonts } from "@/lib/fonts/useAvailableFonts";
import TokenPicker from "./TokenPicker";
import {
  FiBold,
  FiItalic,
  FiUnderline,
  FiAlignLeft,
  FiAlignCenter,
  FiAlignRight,
  FiChevronDown,
  FiRotateCcw,
  FiEdit3,
  FiType,
} from "react-icons/fi";

function patchComponentTypography(
  comp: TemplateComponentData,
  patch: Partial<RunStyleState> & { align?: "left" | "center" | "right" }
): Partial<TemplateComponentData> {
  const p = { ...(comp.properties || {}) };

  if (comp.type === "card") {
    if (patch.fontFamily !== undefined) p.defaultFontFamily = patch.fontFamily;
    if (patch.fontSize !== undefined) p.defaultFontSize = patch.fontSize;
    if (patch.color !== undefined) p.defaultColor = patch.color;
    if (patch.fontWeight !== undefined) p.fontWeight = patch.fontWeight;
    if (patch.fontStyle !== undefined) p.fontStyle = patch.fontStyle;
    if (patch.textDecoration !== undefined) {
      p.textDecoration = patch.textDecoration === "underline" ? "underline" : "none";
    }
    return { properties: p };
  }

  if (comp.type === "ruled-lines") {
    if (patch.fontFamily !== undefined) p.fontFamily = patch.fontFamily;
    if (patch.fontSize !== undefined) {
      p.titleFontSize = patch.fontSize;
      p.fontSize = patch.fontSize;
    }
    if (patch.color !== undefined) p.color = patch.color;
    if (patch.fontWeight !== undefined) p.fontWeight = patch.fontWeight;
    if (patch.fontStyle !== undefined) p.fontStyle = patch.fontStyle;
    if (patch.textDecoration !== undefined) {
      p.textDecoration = patch.textDecoration === "underline" ? "underline" : "none";
    }
    return { properties: p };
  }

  if (comp.type === "group" && Array.isArray(p.children)) {
    p.children = p.children.map((ch: TemplateComponentData) => {
      if (ch.type === "line" || ch.type === "image") return ch;
      const upd = patchComponentTypography(ch, patch);
      return { ...ch, ...upd };
    });
    return { properties: p };
  }

  if (patch.fontFamily !== undefined) p.fontFamily = patch.fontFamily;
  if (patch.fontSize !== undefined) p.fontSize = patch.fontSize;
  if (patch.color !== undefined) p.color = patch.color;
  if (patch.fontWeight !== undefined) p.fontWeight = patch.fontWeight;
  if (patch.fontStyle !== undefined) p.fontStyle = patch.fontStyle;
  if (patch.textDecoration !== undefined) {
    p.textDecoration = patch.textDecoration === "underline" ? "underline" : "none";
  }
  if (patch.align !== undefined) p.align = patch.align;

  // Keep richRuns synced when styling the whole text box directly from the top bar
  if (comp.type === "text" && Array.isArray(p.richRuns) && p.richRuns.length > 0) {
    p.richRuns = p.richRuns.map((r: RichTextRun) => ({
      ...r,
      ...(patch.fontFamily !== undefined ? { fontFamily: patch.fontFamily } : {}),
      ...(patch.fontSize !== undefined ? { fontSize: patch.fontSize } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.fontWeight !== undefined ? { fontWeight: patch.fontWeight } : {}),
      ...(patch.fontStyle !== undefined ? { fontStyle: patch.fontStyle } : {}),
      ...(patch.textDecoration !== undefined ? { textDecoration: patch.textDecoration } : {}),
      ...("backgroundColor" in patch ? { backgroundColor: patch.backgroundColor } : {}),
    }));
  }

  return { properties: p };
}

export default function GlobalFormatToolbar() {
  const {
    pages,
    currentPageIndex,
    selectedComponentId,
    selectedComponentIds,
    editingGroupChildId,
    inlineEditingTextId,
    setInlineEditingTextId,
    activeCaretStyle,
    updateComponent,
    updateGroupChild,
  } = useTemplateBuilderStore();

  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const { systematicFonts, handwritingFonts } = useAvailableFonts();

  const currentPage = pages[currentPageIndex];
  const topSelected = currentPage?.components.find(
    (c: TemplateComponentData) => c.id === selectedComponentId
  );
  const inlineComp = inlineEditingTextId
    ? currentPage?.components.find((c: TemplateComponentData) => c.id === inlineEditingTextId)
    : undefined;

  const isEditingGroupChild = topSelected?.type === "group" && Boolean(editingGroupChildId);
  const activeGroupChild = isEditingGroupChild
    ? (topSelected?.properties?.children || []).find(
        (c: TemplateComponentData) => c.id === editingGroupChildId
      )
    : undefined;

  const targetComp = inlineComp || activeGroupChild || topSelected;
  const props = targetComp?.properties || {};

  const isInlineEditing = Boolean(inlineEditingTextId && inlineComp);
  const isTextEditable =
    targetComp?.type === "text" && !targetComp.dataBinding?.isDynamic;
  const isFormatEnabled = Boolean(
    isInlineEditing ||
      (targetComp && targetComp.type !== "line" && targetComp.type !== "image") ||
      selectedComponentIds.length > 0
  );

  // Resolve displayed toolbar state from active caret (when inline editing) or selected element properties
  const displayState = useMemo(() => {
    if (isInlineEditing && activeCaretStyle) {
      return {
        fontFamily: activeCaretStyle.fontFamily || props.fontFamily || "Inter, sans-serif",
        fontSize: activeCaretStyle.fontSize || props.fontSize || 14,
        color: activeCaretStyle.color || props.color || "#1e293b",
        fontWeight: activeCaretStyle.fontWeight || props.fontWeight || "normal",
        fontStyle: activeCaretStyle.fontStyle || props.fontStyle || "normal",
        textDecoration: activeCaretStyle.textDecoration || props.textDecoration || "none",
        highlight: activeCaretStyle.backgroundColor || "",
        align: (props.align as "left" | "center" | "right") || "left",
      };
    }

    return {
      fontFamily: props.defaultFontFamily || props.fontFamily || "Inter, sans-serif",
      fontSize:
        props.defaultFontSize || props.titleFontSize || props.fontSize || (targetComp?.type === "table" ? 10 : 14),
      color: props.defaultColor || props.color || "#1e293b",
      fontWeight: props.fontWeight || "normal",
      fontStyle: props.fontStyle || "normal",
      textDecoration: props.textDecoration || "none",
      highlight: "",
      align: (props.align as "left" | "center" | "right") || "left",
    };
  }, [isInlineEditing, activeCaretStyle, props, targetComp?.type]);

  const isBold = displayState.fontWeight === "bold" || String(displayState.fontWeight) === "700";
  const isItalic = displayState.fontStyle === "italic";
  const isUnderline = displayState.textDecoration === "underline";

  const saveCaretSelection = () => {
    getInlineRichBridge()?.saveSelection();
  };

  const applyFormat = (
    patch: Partial<RunStyleState> & { align?: "left" | "center" | "right" }
  ) => {
    const bridge = getInlineRichBridge();
    if (isInlineEditing && bridge) {
      if (patch.align !== undefined && targetComp) {
        updateComponent(targetComp.id, {
          properties: { ...targetComp.properties, align: patch.align },
        });
      }
      const spanPatch: Partial<RunStyleState> = { ...patch };
      delete (spanPatch as any).align;
      if (Object.keys(spanPatch).length > 0) {
        bridge.applyStylePatch(spanPatch);
      }
      return;
    }

    if (isEditingGroupChild && topSelected && editingGroupChildId && activeGroupChild) {
      updateGroupChild(
        topSelected.id,
        editingGroupChildId,
        patchComponentTypography(activeGroupChild, patch)
      );
      return;
    }

    const idsToUpdate =
      selectedComponentIds.length > 0
        ? selectedComponentIds
        : targetComp
        ? [targetComp.id]
        : [];

    for (const id of idsToUpdate) {
      const comp = currentPage?.components.find((c: TemplateComponentData) => c.id === id);
      if (!comp || comp.type === "line" || comp.type === "image") continue;
      updateComponent(id, patchComponentTypography(comp, patch));
    }
  };

  const handleInsertToken = (tokenKey: string) => {
    if (!tokenKey) return;
    const bridge = getInlineRichBridge();
    if (isInlineEditing && bridge) {
      bridge.insertToken(tokenKey);
      return;
    }

    if (!targetComp) return;

    if (targetComp.type === "text") {
      const curText = targetComp.properties?.content || "";
      const nextText = curText ? `${curText} {{ ${tokenKey} }}` : `{{ ${tokenKey} }}`;
      const existingRuns: RichTextRun[] | undefined = Array.isArray(targetComp.properties?.richRuns)
        ? targetComp.properties.richRuns
        : undefined;
      const nextRuns = existingRuns
        ? [
            ...existingRuns,
            {
              text: `${curText ? " " : ""}{{ ${tokenKey} }}`,
              color: displayState.color,
              fontSize: displayState.fontSize,
              fontWeight: isBold ? "bold" : "normal",
              fontStyle: isItalic ? "italic" : "normal",
              textDecoration: isUnderline ? "underline" : "none",
              fontFamily: displayState.fontFamily,
            } as RichTextRun,
          ]
        : undefined;

      const upd = {
        properties: {
          ...targetComp.properties,
          content: nextText,
          ...(nextRuns ? { richRuns: nextRuns } : {}),
        },
        dataBinding: {
          isDynamic: false,
          field: "",
          fallback: targetComp.dataBinding?.fallback ?? "",
        },
      };

      if (isEditingGroupChild && topSelected && editingGroupChildId) {
        updateGroupChild(topSelected.id, editingGroupChildId, upd);
      } else {
        updateComponent(targetComp.id, upd);
      }
      return;
    }

    // For other elements (ruled-lines, checkbox, rectangle, circle, table), bind dataBinding.field directly
    const bindUpd = {
      dataBinding: {
        fallback: targetComp.dataBinding?.fallback ?? "",
        ...(targetComp.dataBinding || {}),
        isDynamic: true,
        field: tokenKey,
      },
    };
    if (isEditingGroupChild && topSelected && editingGroupChildId) {
      updateGroupChild(topSelected.id, editingGroupChildId, bindUpd);
    } else {
      updateComponent(targetComp.id, bindUpd);
    }
  };

  const handleResetRichFormatting = () => {
    const bridge = getInlineRichBridge();
    if (isInlineEditing && bridge) {
      bridge.resetFormatting();
      return;
    }
    if (targetComp && targetComp.type === "text") {
      updateComponent(targetComp.id, {
        properties: {
          ...targetComp.properties,
          richRuns: undefined,
        },
      });
    }
  };

  return (
    <div className="h-11 bg-surface border-b border-border px-4 flex items-center gap-2 text-xs z-15 shrink-0 overflow-x-auto select-none">
      {/* Element / Selection Indicator */}
      <div className="flex items-center gap-1.5 pr-2.5 border-r border-border shrink-0">
        <FiType className="w-3.5 h-3.5 text-primary" />
        <span className="text-[11px] font-semibold text-text-main max-w-[155px] truncate">
          {isInlineEditing
            ? `Typing: ${targetComp?.name || "Text"}`
            : selectedComponentIds.length > 1
            ? `${selectedComponentIds.length} Selected`
            : targetComp
            ? targetComp.name || targetComp.type
            : "Select any element"}
        </span>
      </div>

      {/* Font Family */}
      <select
        disabled={!isFormatEnabled}
        value={displayState.fontFamily}
        onMouseDown={saveCaretSelection}
        onChange={(e) => applyFormat({ fontFamily: e.target.value })}
        className="rounded-md border border-border-strong bg-white px-2 py-1 text-xs font-medium text-text-main max-w-[165px] disabled:opacity-40"
        title="Font Family"
      >
        <optgroup label="Systematic (Print)">
          {systematicFonts.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </optgroup>
        <optgroup label="Handwriting (Blue Pen)">
          {handwritingFonts.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </optgroup>
      </select>

      {/* Font Size */}
      <div
        className={`flex items-center rounded-md border border-border-strong bg-white overflow-hidden ${
          !isFormatEnabled ? "opacity-40 pointer-events-none" : ""
        }`}
      >
        <select
          value={FONT_SIZE_PRESETS.includes(Math.round(displayState.fontSize)) ? Math.round(displayState.fontSize) : ""}
          onMouseDown={saveCaretSelection}
          onChange={(e) => applyFormat({ fontSize: parseInt(e.target.value, 10) || 12 })}
          className="bg-transparent px-1.5 py-1 text-xs font-semibold text-text-main border-r border-border focus:outline-none"
          title="Preset Font Size"
        >
          <option value="" disabled>
            --
          </option>
          {FONT_SIZE_PRESETS.map((sz) => (
            <option key={sz} value={sz}>
              {sz}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={6}
          max={96}
          value={Math.round(displayState.fontSize)}
          onMouseDown={saveCaretSelection}
          onChange={(e) =>
            applyFormat({
              fontSize: Math.max(6, Math.min(96, parseInt(e.target.value, 10) || 12)),
            })
          }
          className="w-11 px-1.5 py-1 text-xs font-mono text-text-main focus:outline-none"
          title="Exact Font Size (px)"
        />
      </div>

      {/* Bold / Italic / Underline */}
      <div
        className={`flex items-center rounded-md border border-border-strong bg-surface-muted/40 p-0.5 gap-0.5 ${
          !isFormatEnabled ? "opacity-40 pointer-events-none" : ""
        }`}
      >
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat({ fontWeight: isBold ? "normal" : "bold" });
          }}
          className={`p-1.5 rounded transition-colors ${
            isBold ? "bg-primary text-white" : "text-text-body hover:bg-white"
          }`}
          title="Bold"
        >
          <FiBold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat({ fontStyle: isItalic ? "normal" : "italic" });
          }}
          className={`p-1.5 rounded transition-colors ${
            isItalic ? "bg-primary text-white" : "text-text-body hover:bg-white"
          }`}
          title="Italic"
        >
          <FiItalic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            applyFormat({ textDecoration: isUnderline ? "none" : "underline" });
          }}
          className={`p-1.5 rounded transition-colors ${
            isUnderline ? "bg-primary text-white" : "text-text-body hover:bg-white"
          }`}
          title="Underline"
        >
          <FiUnderline className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Text Color */}
      <div
        className={`relative ${!isFormatEnabled ? "opacity-40 pointer-events-none" : ""}`}
      >
        <div className="flex items-center rounded-md border border-border-strong bg-white overflow-hidden">
          <input
            type="color"
            value={displayState.color}
            onMouseDown={saveCaretSelection}
            onChange={(e) => applyFormat({ color: e.target.value })}
            className="h-7 w-7 cursor-pointer border-0 bg-white p-0.5"
            title="Text Color"
          />
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveCaretSelection();
              setShowHighlightMenu(false);
              setShowColorMenu((v) => !v);
            }}
            className="px-1 h-7 text-text-muted hover:bg-surface-muted"
            title="Quick Text Colors"
          >
            <FiChevronDown className="w-3 h-3" />
          </button>
        </div>

        {showColorMenu && (
          <div className="fixed mt-1 z-50 w-44 rounded-xl border border-border bg-white p-2 shadow-xl">
            <div className="text-[10px] font-bold uppercase text-text-muted mb-1.5">
              Text Color
            </div>
            <div className="grid grid-cols-6 gap-1">
              {QUICK_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyFormat({ color: hex });
                    setShowColorMenu(false);
                  }}
                  className="w-5 h-5 rounded border border-border-strong hover:scale-110 transition-transform"
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Highlight Color (when inline rich editing) */}
      {isInlineEditing && (
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveCaretSelection();
              setShowColorMenu(false);
              setShowHighlightMenu((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-border-strong bg-white px-2 py-1 text-xs font-medium text-text-main hover:bg-surface-muted"
            title="Highlight Selected Text"
          >
            <span
              className="w-3.5 h-3.5 rounded border border-border-strong"
              style={{ backgroundColor: displayState.highlight || "#ffffff" }}
            />
            <span className="hidden lg:inline">Highlight</span>
          </button>
          {showHighlightMenu && (
            <div className="fixed mt-1 z-50 w-36 rounded-xl border border-border bg-white p-2 shadow-xl space-y-1">
              <div className="text-[10px] font-bold uppercase text-text-muted">Highlight</div>
              {HIGHLIGHT_COLORS.map((hl) => (
                <button
                  key={hl.label}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyFormat({ backgroundColor: hl.value || undefined });
                    setShowHighlightMenu(false);
                  }}
                  className="w-full flex items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-surface-muted"
                >
                  <span
                    className="w-3.5 h-3.5 rounded border border-border-strong"
                    style={{ backgroundColor: hl.value || "#ffffff" }}
                  />
                  <span>{hl.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Alignment */}
      <div
        className={`flex items-center rounded-md border border-border-strong bg-surface-muted/40 p-0.5 gap-0.5 ${
          !isFormatEnabled ? "opacity-40 pointer-events-none" : ""
        }`}
      >
        {(["left", "center", "right"] as const).map((al) => {
          const Icon =
            al === "left" ? FiAlignLeft : al === "center" ? FiAlignCenter : FiAlignRight;
          return (
            <button
              key={al}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applyFormat({ align: al });
              }}
              className={`p-1.5 rounded transition-colors ${
                displayState.align === al ? "bg-primary text-white" : "text-text-body hover:bg-white"
              }`}
              title={`Align ${al}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}
      </div>

      {/* Quick Inline Text Edit Toggle (no modal!) */}
      {isTextEditable && targetComp && (
        <button
          type="button"
          onClick={() => {
            if (isInlineEditing) {
              getInlineRichBridge()?.commit();
              setInlineEditingTextId(null);
            } else {
              setInlineEditingTextId(targetComp.id);
            }
          }}
          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold border transition-colors shrink-0 ${
            isInlineEditing
              ? "bg-primary text-white border-primary"
              : "bg-primary-light/60 text-primary-dark border-primary/25 hover:bg-primary hover:text-white"
          }`}
          title="Double-click text box on canvas (or click here) to edit letters & words inline"
        >
          <FiEdit3 className="w-3 h-3" />
          <span>{isInlineEditing ? "Done Typing" : "Edit Text"}</span>
        </button>
      )}

      {/* Quick Token Insertion */}
      {targetComp && targetComp.type !== "line" && (
        <div className="w-44 shrink-0">
          <TokenPicker
            mode="insert"
            compact
            buttonLabel="+ Insert Token"
            onBeforeOpen={saveCaretSelection}
            onSelect={handleInsertToken}
          />
        </div>
      )}

      {/* Reset Rich Runs */}
      {targetComp?.type === "text" &&
        Array.isArray(props.richRuns) &&
        props.richRuns.length > 0 && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              handleResetRichFormatting();
            }}
            className="inline-flex items-center gap-1 rounded-md border border-border-strong bg-white px-2 py-1 text-[11px] font-medium text-text-body hover:bg-danger-light hover:text-danger transition-colors shrink-0"
            title="Clear character-level rich text styles"
          >
            <FiRotateCcw className="w-3 h-3" />
            <span className="hidden xl:inline">Reset Style</span>
          </button>
        )}
    </div>
  );
}
