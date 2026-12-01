"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import {
  RichTextRun,
  SUPPORTED_DATA_FIELDS,
  TemplateComponentData,
} from "@/types/template-builder";
import {
  FiBold,
  FiItalic,
  FiUnderline,
  FiAlignLeft,
  FiAlignCenter,
  FiAlignRight,
  FiCheck,
  FiX,
  FiType,
  FiRotateCcw,
} from "react-icons/fi";

interface RunStyleState {
  color: string;
  fontSize: number;
  fontWeight: "normal" | "bold";
  fontStyle: "normal" | "italic";
  textDecoration: "none" | "underline" | "line-through";
  fontFamily: string;
  backgroundColor?: string;
}

const FONT_SIZE_PRESETS = [7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48];

const QUICK_COLORS = [
  "#000000",
  "#1e293b",
  "#475569",
  "#dc2626",
  "#2563eb",
  "#083d8d",
  "#16a34a",
  "#d97706",
  "#7c3aed",
  "#0d9488",
  "#be185d",
  "#ffffff",
];

const HIGHLIGHT_COLORS = [
  { label: "None", value: "" },
  { label: "Yellow", value: "#fef08a" },
  { label: "Blue", value: "#dbeafe" },
  { label: "Green", value: "#dcfce7" },
  { label: "Red", value: "#fee2e2" },
  { label: "Slate", value: "#e2e8f0" },
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function rgbToHex(color: string): string {
  if (!color) return "#1e293b";
  if (color.startsWith("#")) return color;
  const match = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!match) return color;
  const r = parseInt(match[1], 10).toString(16).padStart(2, "0");
  const g = parseInt(match[2], 10).toString(16).padStart(2, "0");
  const b = parseInt(match[3], 10).toString(16).padStart(2, "0");
  return `#${r}${g}${b}`;
}

function normalizeStyleObject(
  el: HTMLElement,
  parentStyle: RunStyleState
): RunStyleState {
  const next: RunStyleState = { ...parentStyle };
  const tag = el.tagName.toUpperCase();

  if (tag === "B" || tag === "STRONG") next.fontWeight = "bold";
  if (tag === "I" || tag === "EM") next.fontStyle = "italic";
  if (tag === "U") next.textDecoration = "underline";
  if (tag === "S" || tag === "STRIKE" || tag === "DEL") next.textDecoration = "line-through";

  const st = el.style;
  if (st.color) next.color = rgbToHex(st.color);
  if (st.fontSize) {
    const parsed = parseFloat(st.fontSize);
    if (!Number.isNaN(parsed) && parsed > 0) next.fontSize = Math.round(parsed * 10) / 10;
  }
  if (st.fontWeight) {
    next.fontWeight =
      st.fontWeight === "bold" || parseInt(st.fontWeight, 10) >= 600
        ? "bold"
        : "normal";
  }
  if (st.fontStyle) {
    next.fontStyle = st.fontStyle === "italic" ? "italic" : "normal";
  }
  if (st.textDecorationLine || st.textDecoration) {
    const dec = (st.textDecorationLine || st.textDecoration).toLowerCase();
    if (dec.includes("underline")) next.textDecoration = "underline";
    else if (dec.includes("line-through")) next.textDecoration = "line-through";
    else if (dec === "none") next.textDecoration = "none";
  }
  if (st.fontFamily) {
    next.fontFamily = st.fontFamily;
  }
  if (st.backgroundColor && st.backgroundColor !== "transparent" && st.backgroundColor !== "rgba(0, 0, 0, 0)") {
    next.backgroundColor = rgbToHex(st.backgroundColor);
  } else if (st.backgroundColor === "transparent") {
    next.backgroundColor = undefined;
  }

  return next;
}

function serializeDomToRuns(
  root: HTMLElement,
  defaults: RunStyleState
): RichTextRun[] {
  const rawRuns: RichTextRun[] = [];

  const pushText = (text: string, style: RunStyleState) => {
    const clean = text.replace(/\u200B/g, "");
    if (!clean) return;
    rawRuns.push({
      text: clean,
      color: style.color,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      fontStyle: style.fontStyle,
      textDecoration: style.textDecoration,
      fontFamily: style.fontFamily,
      backgroundColor: style.backgroundColor,
    });
  };

  const walk = (node: Node, curStyle: RunStyleState, isFirstBlockChild: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      pushText(node.textContent || "", curStyle);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === "BR") {
      pushText("\n", curStyle);
      return;
    }

    const nextStyle = normalizeStyleObject(el, curStyle);
    const isBlock = tag === "DIV" || tag === "P" || tag === "LI";

    if (isBlock && !isFirstBlockChild && rawRuns.length > 0) {
      const last = rawRuns[rawRuns.length - 1];
      if (!last.text.endsWith("\n")) {
        pushText("\n", curStyle);
      }
    }

    const childNodes = Array.from(el.childNodes);
    childNodes.forEach((child, idx) => {
      walk(child, nextStyle, idx === 0);
    });
  };

  const rootChildren = Array.from(root.childNodes);
  rootChildren.forEach((child, idx) => {
    walk(child, defaults, idx === 0);
  });

  // Coalesce adjacent runs with identical styling
  const merged: RichTextRun[] = [];
  for (const run of rawRuns) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.color === run.color &&
      prev.fontSize === run.fontSize &&
      prev.fontWeight === run.fontWeight &&
      prev.fontStyle === run.fontStyle &&
      prev.textDecoration === run.textDecoration &&
      prev.fontFamily === run.fontFamily &&
      prev.backgroundColor === run.backgroundColor
    ) {
      prev.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }

  return merged;
}

function runsToEditableHtml(runs: RichTextRun[]): string {
  if (!runs || runs.length === 0) return "";
  return runs
    .map((r) => {
      const styleParts = [
        r.color ? `color: ${r.color}` : "",
        r.fontSize ? `font-size: ${r.fontSize}px` : "",
        r.fontWeight ? `font-weight: ${r.fontWeight}` : "",
        r.fontStyle ? `font-style: ${r.fontStyle}` : "",
        r.textDecoration && r.textDecoration !== "none"
          ? `text-decoration: ${r.textDecoration}`
          : "",
        r.fontFamily ? `font-family: ${r.fontFamily}` : "",
        r.backgroundColor ? `background-color: ${r.backgroundColor}` : "",
      ]
        .filter(Boolean)
        .join("; ");

      const htmlText = escapeHtml(r.text || "").replace(/\n/g, "<br>");
      return `<span data-rich-run="1" style="${styleParts}">${htmlText}</span>`;
    })
    .join("");
}

export default function RichTextEditorModal() {
  const {
    isTextFormatterOpen,
    setIsTextFormatterOpen,
    pages,
    currentPageIndex,
    selectedComponentId,
    editingGroupChildId,
    updateComponent,
    updateGroupChild,
    placeholders,
  } = useTemplateBuilderStore();

  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const currentPage = pages[currentPageIndex];
  const topSelected = currentPage?.components.find(
    (c: TemplateComponentData) => c.id === selectedComponentId
  );

  // Support formatting either top-level text element OR text child inside a selected group
  const targetComponent: TemplateComponentData | undefined = useMemo(() => {
    if (!topSelected) return undefined;
    if (topSelected.type === "group" && editingGroupChildId) {
      const children: TemplateComponentData[] = Array.isArray(topSelected.properties?.children)
        ? topSelected.properties.children
        : [];
      return children.find((c) => c.id === editingGroupChildId);
    }
    return topSelected;
  }, [topSelected, editingGroupChildId]);

  const baseProps = targetComponent?.properties || {};
  const defaultStyle: RunStyleState = useMemo(
    () => ({
      color: baseProps.color || "#1e293b",
      fontSize: baseProps.fontSize || 14,
      fontWeight: baseProps.fontWeight === "bold" ? "bold" : "normal",
      fontStyle: baseProps.fontStyle === "italic" ? "italic" : "normal",
      textDecoration: (baseProps.textDecoration as any) || "none",
      fontFamily: baseProps.fontFamily || "Inter, sans-serif",
      backgroundColor: undefined,
    }),
    [baseProps]
  );

  const [activeFontFamily, setActiveFontFamily] = useState<string>("Inter, sans-serif");
  const [activeFontSize, setActiveFontSize] = useState<number>(14);
  const [activeColor, setActiveColor] = useState<string>("#1e293b");
  const [activeHighlight, setActiveHighlight] = useState<string>("");
  const [activeBold, setActiveBold] = useState<boolean>(false);
  const [activeItalic, setActiveItalic] = useState<boolean>(false);
  const [activeUnderline, setActiveUnderline] = useState<boolean>(false);
  const [activeAlign, setActiveAlign] = useState<"left" | "center" | "right">("left");

  const groupedFields = useMemo(() => {
    const acc = SUPPORTED_DATA_FIELDS.reduce((res, field) => {
      res[field.category] = res[field.category] || [];
      res[field.category].push(field);
      return res;
    }, {} as Record<string, { key: string; label: string; category: string }[]>);

    if (placeholders && placeholders.length > 0) {
      acc["Custom Dynamic Placeholders"] = placeholders.map((p) => ({
        key: p.key,
        label: p.label || p.key,
        category: "Custom Dynamic Placeholders",
      }));
    }
    return acc;
  }, [placeholders]);

  // Populate editor content when opened
  useEffect(() => {
    if (!isTextFormatterOpen || !targetComponent) return;
    setActiveFontFamily(defaultStyle.fontFamily);
    setActiveFontSize(defaultStyle.fontSize);
    setActiveColor(defaultStyle.color);
    setActiveBold(defaultStyle.fontWeight === "bold");
    setActiveItalic(defaultStyle.fontStyle === "italic");
    setActiveUnderline(defaultStyle.textDecoration === "underline");
    setActiveHighlight("");
    setActiveAlign((baseProps.align as any) || "left");

    setTimeout(() => {
      const el = editorRef.current;
      if (!el) return;
      const runs: RichTextRun[] =
        Array.isArray(baseProps.richRuns) && baseProps.richRuns.length > 0
          ? baseProps.richRuns
          : [
              {
                text: baseProps.content || "",
                color: defaultStyle.color,
                fontSize: defaultStyle.fontSize,
                fontWeight: defaultStyle.fontWeight,
                fontStyle: defaultStyle.fontStyle,
                textDecoration: defaultStyle.textDecoration,
                fontFamily: defaultStyle.fontFamily,
              },
            ];
      el.innerHTML = runsToEditableHtml(runs);
      el.focus();
    }, 20);
  }, [isTextFormatterOpen, targetComponent?.id]);

  if (!isTextFormatterOpen || !targetComponent || targetComponent.type !== "text") {
    return null;
  }

  const saveSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const inspectActiveCaretStyle = () => {
    saveSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current) return;
    let node: Node | null = sel.anchorNode;
    if (node && node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    if (!node || !(node instanceof HTMLElement) || !editorRef.current.contains(node)) return;

    const computed = window.getComputedStyle(node);
    setActiveColor(rgbToHex(computed.color));
    const parsedSize = parseFloat(computed.fontSize);
    if (!Number.isNaN(parsedSize)) setActiveFontSize(Math.round(parsedSize));
    setActiveBold(
      computed.fontWeight === "bold" || parseInt(computed.fontWeight, 10) >= 600
    );
    setActiveItalic(computed.fontStyle === "italic");
    setActiveUnderline(computed.textDecorationLine.includes("underline"));
  };

  const getEffectiveStyleFromNode = (node: Node): RunStyleState => {
    const chain: HTMLElement[] = [];
    let cur: Node | null = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    while (cur && cur !== editorRef.current && cur instanceof HTMLElement) {
      chain.unshift(cur);
      cur = cur.parentElement;
    }
    return chain.reduce((acc, el) => normalizeStyleObject(el, acc), { ...defaultStyle });
  };

  const applyStyleToSelection = (patch: Partial<RunStyleState>) => {
    const el = editorRef.current;
    if (!el) return;

    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }

    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    // Collapsed cursor: insert a styled zero-width-space span so user can type in this style
    if (range.collapsed) {
      const curStyle = getEffectiveStyleFromNode(range.startContainer);
      const nextStyle = { ...curStyle, ...patch };
      const span = document.createElement("span");
      span.dataset.richRun = "1";
      span.style.color = nextStyle.color;
      span.style.fontSize = `${nextStyle.fontSize}px`;
      span.style.fontWeight = nextStyle.fontWeight;
      span.style.fontStyle = nextStyle.fontStyle;
      span.style.textDecoration = nextStyle.textDecoration;
      span.style.fontFamily = nextStyle.fontFamily;
      if (nextStyle.backgroundColor) span.style.backgroundColor = nextStyle.backgroundColor;
      const zwsp = document.createTextNode("\u200B");
      span.appendChild(zwsp);
      range.insertNode(span);

      const newRange = document.createRange();
      newRange.setStart(zwsp, 1);
      newRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(newRange);
      savedRangeRef.current = newRange.cloneRange();
      el.focus();
      return;
    }

    // Non-collapsed selection: split boundary text nodes cleanly so only selected text is affected
    if (range.startContainer.nodeType === Node.TEXT_NODE) {
      const startText = range.startContainer as Text;
      if (range.startOffset > 0 && range.startOffset < startText.length) {
        const splitRight = startText.splitText(range.startOffset);
        range.setStart(splitRight, 0);
      }
    }
    if (range.endContainer.nodeType === Node.TEXT_NODE) {
      const endText = range.endContainer as Text;
      if (range.endOffset > 0 && range.endOffset < endText.length) {
        endText.splitText(range.endOffset);
        range.setEnd(endText, endText.length);
      }
    }

    // Collect all Text nodes intersecting the range
    const walker = document.createTreeWalker(
      range.commonAncestorContainer.nodeType === Node.TEXT_NODE
        ? range.commonAncestorContainer.parentNode || el
        : range.commonAncestorContainer,
      NodeFilter.SHOW_TEXT
    );

    const textNodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      if (
        current.nodeType === Node.TEXT_NODE &&
        range.intersectsNode(current) &&
        (current.textContent || "").length > 0
      ) {
        textNodes.push(current as Text);
      }
      current = walker.nextNode();
    }

    const wrappedSpans: HTMLElement[] = [];
    for (const tNode of textNodes) {
      const inherited = getEffectiveStyleFromNode(tNode);
      const updated: RunStyleState = { ...inherited, ...patch };
      const parent = tNode.parentElement;

      if (
        parent &&
        parent !== el &&
        parent.dataset.richRun === "1" &&
        parent.childNodes.length === 1
      ) {
        parent.style.color = updated.color;
        parent.style.fontSize = `${updated.fontSize}px`;
        parent.style.fontWeight = updated.fontWeight;
        parent.style.fontStyle = updated.fontStyle;
        parent.style.textDecoration = updated.textDecoration;
        parent.style.fontFamily = updated.fontFamily;
        parent.style.backgroundColor = updated.backgroundColor || "transparent";
        wrappedSpans.push(parent);
      } else {
        const span = document.createElement("span");
        span.dataset.richRun = "1";
        span.style.color = updated.color;
        span.style.fontSize = `${updated.fontSize}px`;
        span.style.fontWeight = updated.fontWeight;
        span.style.fontStyle = updated.fontStyle;
        span.style.textDecoration = updated.textDecoration;
        span.style.fontFamily = updated.fontFamily;
        if (updated.backgroundColor) {
          span.style.backgroundColor = updated.backgroundColor;
        }
        tNode.parentNode?.insertBefore(span, tNode);
        span.appendChild(tNode);
        wrappedSpans.push(span);
      }
    }

    if (wrappedSpans.length > 0) {
      const nextRange = document.createRange();
      nextRange.setStartBefore(wrappedSpans[0]);
      nextRange.setEndAfter(wrappedSpans[wrappedSpans.length - 1]);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    }
    el.focus();
  };

  const handleInsertToken = (tokenKey: string) => {
    if (!tokenKey || !editorRef.current) return;
    const el = editorRef.current;
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }

    const span = document.createElement("span");
    span.dataset.richRun = "1";
    span.style.color = activeColor;
    span.style.fontSize = `${activeFontSize}px`;
    span.style.fontWeight = activeBold ? "bold" : "normal";
    span.style.fontStyle = activeItalic ? "italic" : "normal";
    span.style.textDecoration = activeUnderline ? "underline" : "none";
    span.style.fontFamily = activeFontFamily;
    span.textContent = `{{ ${tokenKey} }}`;

    if (sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      range.insertNode(span);
      const after = document.createRange();
      after.setStartAfter(span);
      after.collapse(true);
      sel.removeAllRanges();
      sel.addRange(after);
      savedRangeRef.current = after.cloneRange();
    } else {
      el.appendChild(span);
    }
    el.focus();
  };

  const handleClearFormatting = () => {
    const el = editorRef.current;
    if (!el) return;
    const plain = el.innerText;
    el.innerHTML = runsToEditableHtml([
      {
        text: plain,
        color: defaultStyle.color,
        fontSize: defaultStyle.fontSize,
        fontWeight: "normal",
        fontStyle: "normal",
        textDecoration: "none",
        fontFamily: defaultStyle.fontFamily,
      },
    ]);
  };

  const handleApplyAndSave = () => {
    const el = editorRef.current;
    if (!el) return;

    const runs = serializeDomToRuns(el, defaultStyle);
    const plainContent = runs.map((r) => r.text).join("");

    const propUpdates = {
      content: plainContent,
      richRuns: runs,
      align: activeAlign,
    };

    if (topSelected?.type === "group" && editingGroupChildId) {
      updateGroupChild(topSelected.id, editingGroupChildId, {
        properties: {
          ...(targetComponent.properties || {}),
          ...propUpdates,
        },
      });
    } else {
      updateComponent(targetComponent.id, {
        properties: {
          ...(targetComponent.properties || {}),
          ...propUpdates,
        },
      });
    }

    setIsTextFormatterOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-700/30 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between bg-slate-900 border-b border-slate-800 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-400">
              <FiType className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                Word-Style Rich Text Formatter
              </h2>
              <p className="text-xs text-slate-300">
                Highlight any word or individual letter to apply different colors, font sizes, styles &amp; tokens
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleApplyAndSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-500 transition-colors"
            >
              <FiCheck className="w-3.5 h-3.5" />
              <span>Apply to Text Box</span>
            </button>
            <button
              type="button"
              onClick={() => setIsTextFormatterOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Formatting Toolbar (MS Word Ribbon Style) */}
        <div className="bg-slate-100 border-b border-slate-200 px-5 py-3 space-y-2.5 select-none">
          <div className="flex flex-wrap items-center gap-2">
            {/* Font Family */}
            <select
              value={activeFontFamily}
              onMouseDown={saveSelection}
              onChange={(e) => {
                setActiveFontFamily(e.target.value);
                applyStyleToSelection({ fontFamily: e.target.value });
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              title="Font Family"
            >
              <option value="Inter, sans-serif">Inter (Clean Sans)</option>
              <option value="Arial, sans-serif">Arial</option>
              <option value="'Times New Roman', serif">Times New Roman</option>
              <option value="'Courier New', monospace">Courier New</option>
              <option value="Georgia, serif">Georgia</option>
              <option value="'Kalam', cursive, sans-serif">Kalam (Handwriting)</option>
            </select>

            {/* Font Size Preset & Custom */}
            <div className="flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden">
              <select
                value={FONT_SIZE_PRESETS.includes(activeFontSize) ? activeFontSize : ""}
                onMouseDown={saveSelection}
                onChange={(e) => {
                  const sz = parseInt(e.target.value, 10) || 14;
                  setActiveFontSize(sz);
                  applyStyleToSelection({ fontSize: sz });
                }}
                className="px-2 py-1.5 text-xs font-semibold text-slate-700 bg-white focus:outline-none border-r border-slate-200"
                title="Font Size Preset"
              >
                <option value="" disabled>
                  Size
                </option>
                {FONT_SIZE_PRESETS.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} px
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={6}
                max={96}
                value={activeFontSize}
                onMouseDown={saveSelection}
                onChange={(e) => {
                  const sz = Math.max(6, Math.min(96, parseInt(e.target.value, 10) || 12));
                  setActiveFontSize(sz);
                  applyStyleToSelection({ fontSize: sz });
                }}
                className="w-12 px-1.5 py-1.5 text-xs font-mono text-slate-700 focus:outline-none"
                title="Custom Font Size (px)"
              />
            </div>

            <div className="h-6 w-px bg-slate-300 mx-0.5" />

            {/* Bold / Italic / Underline */}
            <div className="flex items-center rounded-lg border border-slate-300 bg-white p-0.5 gap-0.5">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const next = !activeBold;
                  setActiveBold(next);
                  applyStyleToSelection({ fontWeight: next ? "bold" : "normal" });
                }}
                className={`p-1.5 rounded text-xs transition-colors ${
                  activeBold ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
                title="Bold"
              >
                <FiBold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const next = !activeItalic;
                  setActiveItalic(next);
                  applyStyleToSelection({ fontStyle: next ? "italic" : "normal" });
                }}
                className={`p-1.5 rounded text-xs transition-colors ${
                  activeItalic ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
                title="Italic"
              >
                <FiItalic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const next = !activeUnderline;
                  setActiveUnderline(next);
                  applyStyleToSelection({ textDecoration: next ? "underline" : "none" });
                }}
                className={`p-1.5 rounded text-xs transition-colors ${
                  activeUnderline ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
                title="Underline"
              >
                <FiUnderline className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="h-6 w-px bg-slate-300 mx-0.5" />

            {/* Text Alignment */}
            <div className="flex items-center rounded-lg border border-slate-300 bg-white p-0.5 gap-0.5">
              {(["left", "center", "right"] as const).map((al) => {
                const Icon =
                  al === "left"
                    ? FiAlignLeft
                    : al === "center"
                    ? FiAlignCenter
                    : FiAlignRight;
                return (
                  <button
                    key={al}
                    type="button"
                    onClick={() => setActiveAlign(al)}
                    className={`p-1.5 rounded text-xs transition-colors ${
                      activeAlign === al
                        ? "bg-blue-600 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                    title={`Align ${al}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            <div className="h-6 w-px bg-slate-300 mx-0.5" />

            {/* Token Inserter */}
            <select
              onMouseDown={saveSelection}
              onChange={(e) => {
                handleInsertToken(e.target.value);
                e.target.value = "";
              }}
              className="rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 focus:outline-none max-w-[200px]"
              title="Insert Dynamic Patient Token at cursor"
            >
              <option value="">+ Insert Dynamic Token</option>
              {Object.entries(groupedFields).map(([cat, fields]) => (
                <optgroup key={cat} label={cat}>
                  {fields.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label} ({f.key})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <button
              type="button"
              onClick={handleClearFormatting}
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
              title="Reset formatting to default"
            >
              <FiRotateCcw className="w-3.5 h-3.5" />
              <span>Clear Format</span>
            </button>
          </div>

          {/* Row 2: Text Color Swatches & Highlight */}
          <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-200/80 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600">Font Color:</span>
              <input
                type="color"
                value={activeColor}
                onMouseDown={saveSelection}
                onChange={(e) => {
                  setActiveColor(e.target.value);
                  applyStyleToSelection({ color: e.target.value });
                }}
                className="h-6 w-7 rounded border border-slate-300 cursor-pointer bg-white"
                title="Custom Font Color"
              />
              <div className="flex items-center gap-1">
                {QUICK_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setActiveColor(hex);
                      applyStyleToSelection({ color: hex });
                    }}
                    className={`w-5 h-5 rounded border transition-transform hover:scale-110 ${
                      activeColor.toLowerCase() === hex.toLowerCase()
                        ? "ring-2 ring-blue-500 border-white"
                        : "border-slate-300"
                    }`}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>

            <div className="h-5 w-px bg-slate-300" />

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600">Highlight:</span>
              {HIGHLIGHT_COLORS.map((hl) => (
                <button
                  key={hl.label}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setActiveHighlight(hl.value);
                    applyStyleToSelection({ backgroundColor: hl.value || undefined });
                  }}
                  className={`px-2 py-0.5 rounded border text-[10px] font-medium transition-colors ${
                    activeHighlight === hl.value
                      ? "border-blue-600 ring-1 ring-blue-500"
                      : "border-slate-300"
                  }`}
                  style={{ backgroundColor: hl.value || "#ffffff" }}
                >
                  {hl.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Editable Canvas Box */}
        <div className="flex-1 overflow-y-auto bg-slate-200/80 p-6 flex flex-col items-center">
          <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-300 shadow-lg p-6">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-3 pb-2 border-b border-slate-100">
              <span>
                Box Width: {Math.round(targetComponent.dimensions.width)} mm × Height:{" "}
                {Math.round(targetComponent.dimensions.height)} mm
              </span>
              <span>Select any word or letter above and format it independently</span>
            </div>

            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onMouseUp={inspectActiveCaretStyle}
              onKeyUp={inspectActiveCaretStyle}
              onBlur={saveSelection}
              className="min-h-[180px] w-full rounded-lg border border-dashed border-slate-300 p-4 focus:border-blue-500 focus:outline-none bg-white leading-relaxed"
              style={{
                textAlign: activeAlign,
                fontFamily: defaultStyle.fontFamily,
                fontSize: `${defaultStyle.fontSize}px`,
                color: defaultStyle.color,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
