import { RichTextRun } from "@/types/template-builder";

export interface RunStyleState {
  color: string;
  fontSize: number;
  fontWeight: "normal" | "bold";
  fontStyle: "normal" | "italic";
  textDecoration: "none" | "underline" | "line-through";
  fontFamily: string;
  backgroundColor?: string;
}

export const FONT_SIZE_PRESETS = [7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48];

export interface FontCatalogOption {
  label: string;
  value: string;
  category: "HANDWRITING" | "SYSTEMATIC";
  file?: string;
}

export const BUILT_IN_HANDWRITING_FONTS: FontCatalogOption[] = [
  {
    label: "Kalam (Doctor Script)",
    value: "'Kalam', cursive, sans-serif",
    category: "HANDWRITING",
    file: "public/fonts/Kalam-Regular.woff2",
  },
  {
    label: "Caveat (Natural Cursive Pen)",
    value: "'Caveat', cursive, sans-serif",
    category: "HANDWRITING",
    file: "public/fonts/Caveat-Regular.woff2",
  },
  {
    label: "Patrick Hand (Neat Ballpoint Print)",
    value: "'Patrick Hand', cursive, sans-serif",
    category: "HANDWRITING",
    file: "public/fonts/PatrickHand-Regular.woff2",
  },
  {
    label: "Indie Flower (Relaxed Rough Pen)",
    value: "'Indie Flower', cursive, sans-serif",
    category: "HANDWRITING",
    file: "public/fonts/IndieFlower-Regular.woff2",
  },
];

export const BUILT_IN_SYSTEMATIC_FONTS: FontCatalogOption[] = [
  { label: "Inter", value: "Inter, sans-serif", category: "SYSTEMATIC" },
  { label: "Arial", value: "Arial, sans-serif", category: "SYSTEMATIC" },
  { label: "Times New Roman", value: "'Times New Roman', serif", category: "SYSTEMATIC" },
  { label: "Georgia", value: "Georgia, serif", category: "SYSTEMATIC" },
  { label: "Courier New", value: "'Courier New', monospace", category: "SYSTEMATIC" },
];

export const FONT_FAMILY_OPTIONS: { label: string; value: string }[] = [
  ...BUILT_IN_SYSTEMATIC_FONTS.map((f) => ({ label: f.label, value: f.value })),
  ...BUILT_IN_HANDWRITING_FONTS.map((f) => ({ label: `${f.label} [Handwriting]`, value: f.value })),
];

export function isHandwritingFontName(fontFamily?: string | null): boolean {
  if (!fontFamily) return false;
  const lower = fontFamily.toLowerCase();
  return (
    lower.includes("kalam") ||
    lower.includes("caveat") ||
    lower.includes("patrick hand") ||
    lower.includes("indie flower") ||
    lower.includes("cursive")
  );
}

export const QUICK_COLORS = [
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

export const HIGHLIGHT_COLORS = [
  { label: "None", value: "" },
  { label: "Yellow", value: "#fef08a" },
  { label: "Blue", value: "#dbeafe" },
  { label: "Green", value: "#dcfce7" },
  { label: "Red", value: "#fee2e2" },
  { label: "Slate", value: "#e2e8f0" },
];

export function escapeRichHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function rgbToHex(color: string): string {
  if (!color) return "#1e293b";
  if (color.startsWith("#")) return color;
  const match = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!match) return color;
  const r = parseInt(match[1], 10).toString(16).padStart(2, "0");
  const g = parseInt(match[2], 10).toString(16).padStart(2, "0");
  const b = parseInt(match[3], 10).toString(16).padStart(2, "0");
  return `#${r}${g}${b}`;
}

export function normalizeStyleObject(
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
      st.fontWeight === "bold" || parseInt(st.fontWeight, 10) >= 600 ? "bold" : "normal";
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
  if (
    st.backgroundColor &&
    st.backgroundColor !== "transparent" &&
    st.backgroundColor !== "rgba(0, 0, 0, 0)"
  ) {
    next.backgroundColor = rgbToHex(st.backgroundColor);
  } else if (st.backgroundColor === "transparent") {
    next.backgroundColor = undefined;
  }

  return next;
}

export function serializeDomToRuns(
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

export function runsToEditableHtml(runs: RichTextRun[]): string {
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

      const htmlText = escapeRichHtml(r.text || "").replace(/\n/g, "<br>");
      return `<span data-rich-run="1" style="${styleParts}">${htmlText}</span>`;
    })
    .join("");
}

export function getEffectiveStyleFromNode(
  node: Node,
  editorRoot: HTMLElement,
  defaultStyle: RunStyleState
): RunStyleState {
  const chain: HTMLElement[] = [];
  let cur: Node | null = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  while (cur && cur !== editorRoot && cur instanceof HTMLElement) {
    chain.unshift(cur);
    cur = cur.parentElement;
  }
  return chain.reduce((acc, el) => normalizeStyleObject(el, acc), { ...defaultStyle });
}

export function applyStylePatchToEditorSelection(
  el: HTMLElement,
  savedRange: Range | null,
  defaultStyle: RunStyleState,
  patch: Partial<RunStyleState>
): Range | null {
  const sel = window.getSelection();
  if (savedRange && sel) {
    sel.removeAllRanges();
    sel.addRange(savedRange);
  }

  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.commonAncestorContainer)) return null;

  if (range.collapsed) {
    const curStyle = getEffectiveStyleFromNode(range.startContainer, el, defaultStyle);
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
    el.focus();
    return newRange.cloneRange();
  }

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
    const inherited = getEffectiveStyleFromNode(tNode, el, defaultStyle);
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

  let outRange: Range | null = null;
  if (wrappedSpans.length > 0) {
    const nextRange = document.createRange();
    nextRange.setStartBefore(wrappedSpans[0]);
    nextRange.setEndAfter(wrappedSpans[wrappedSpans.length - 1]);
    sel.removeAllRanges();
    sel.addRange(nextRange);
    outRange = nextRange.cloneRange();
  }
  el.focus();
  return outRange;
}

export function insertTokenIntoRichEditor(
  el: HTMLElement,
  savedRange: Range | null,
  tokenKey: string,
  activeStyle: RunStyleState
): Range | null {
  if (!tokenKey) return savedRange;
  const sel = window.getSelection();
  if (savedRange && sel) {
    sel.removeAllRanges();
    sel.addRange(savedRange);
  }

  const span = document.createElement("span");
  span.dataset.richRun = "1";
  span.style.color = activeStyle.color;
  span.style.fontSize = `${activeStyle.fontSize}px`;
  span.style.fontWeight = activeStyle.fontWeight;
  span.style.fontStyle = activeStyle.fontStyle;
  span.style.textDecoration = activeStyle.textDecoration;
  span.style.fontFamily = activeStyle.fontFamily;
  span.textContent = `{{ ${tokenKey} }}`;

  let nextRange: Range | null = null;
  if (sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer)) {
    const range = sel.getRangeAt(0);
    range.deleteContents();
    range.insertNode(span);
    const after = document.createRange();
    after.setStartAfter(span);
    after.collapse(true);
    sel.removeAllRanges();
    sel.addRange(after);
    nextRange = after.cloneRange();
  } else {
    el.appendChild(span);
  }
  el.focus();
  return nextRange;
}

export interface InlineRichEditorBridge {
  applyStylePatch: (patch: Partial<RunStyleState>) => void;
  insertToken: (tokenKey: string) => void;
  resetFormatting: () => void;
  saveSelection: () => void;
  commit: () => void;
}

let activeInlineRichBridge: InlineRichEditorBridge | null = null;

export function registerInlineRichBridge(bridge: InlineRichEditorBridge | null): void {
  activeInlineRichBridge = bridge;
}

export function getInlineRichBridge(): InlineRichEditorBridge | null {
  return activeInlineRichBridge;
}

