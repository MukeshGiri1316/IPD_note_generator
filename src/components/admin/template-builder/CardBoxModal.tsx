"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import {
  CardBoxProperties,
  RichTextRun,
  TemplateComponentData,
} from "@/types/template-builder";
import {
  FONT_SIZE_PRESETS,
  HIGHLIGHT_COLORS,
  QUICK_COLORS,
  RunStyleState,
  applyStylePatchToEditorSelection,
  insertTokenIntoRichEditor,
  rgbToHex,
  runsToEditableHtml,
  serializeDomToRuns,
} from "@/lib/template-builder/rich-text";
import { useAvailableFonts } from "@/lib/fonts/useAvailableFonts";
import TokenPicker from "./TokenPicker";
import {
  FiBox,
  FiCheck,
  FiX,
  FiType,
  FiSquare,
  FiCircle,
  FiMinus,
  FiImage,
  FiTrash2,
  FiCopy,
  FiArrowUp,
  FiArrowDown,
  FiLayers,
  FiRotateCcw,
  FiRotateCw,
  FiBold,
  FiItalic,
  FiUnderline,
  FiAlignLeft,
  FiAlignCenter,
  FiAlignRight,
  FiChevronDown,
  FiChevronRight,
  FiEdit3,
} from "react-icons/fi";

const MM_SCALE = 3.7795275591;
const MAX_HISTORY = 50;

function genChildId(): string {
  return `card-el-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
}

interface CardDraftState {
  cardWidth: number;
  cardHeight: number;
  backgroundColor: string;
  showBorder: boolean;
  borderColor: string;
  borderWidth: number;
  borderStyle: "solid" | "dashed" | "dotted" | "double" | "none";
  borderRadius: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  headerText: string;
  headerBg: string;
  headerColor: string;
  headerFontSize: number;
  accentColor: string;
  defaultColor: string;
  defaultFontSize: number;
  defaultFontFamily: string;
  children: TemplateComponentData[];
}

function cloneDraft(state: CardDraftState): CardDraftState {
  return {
    ...state,
    children: JSON.parse(JSON.stringify(state.children || [])),
  };
}

function createInitialDraft(cardComp?: TemplateComponentData): CardDraftState {
  const p: CardBoxProperties & Record<string, any> = cardComp?.properties || {};
  return {
    cardWidth: cardComp?.dimensions?.width || 185,
    cardHeight: cardComp?.dimensions?.height || 38,
    backgroundColor: p.backgroundColor || "transparent",
    showBorder: p.showBorder !== false,
    borderColor: p.borderColor || "#cbd5e1",
    borderWidth: p.borderWidth ?? 0.5,
    borderStyle: (p.borderStyle as any) || "solid",
    borderRadius: p.borderRadius ?? 2,
    paddingTop: p.paddingTop ?? p.padding ?? 2,
    paddingRight: p.paddingRight ?? p.padding ?? 2,
    paddingBottom: p.paddingBottom ?? p.padding ?? 2,
    paddingLeft: p.paddingLeft ?? p.padding ?? 2,
    headerText: p.headerText || "",
    headerBg: p.headerBg || "#1e293b",
    headerColor: p.headerColor || "#ffffff",
    headerFontSize: p.headerFontSize || 10,
    accentColor: p.accentColor || "",
    defaultColor: p.defaultColor || "#0f172a",
    defaultFontSize: p.defaultFontSize || 10,
    defaultFontFamily: p.defaultFontFamily || "Inter, sans-serif",
    children: Array.isArray(p.children) ? JSON.parse(JSON.stringify(p.children)) : [],
  };
}

export default function CardBoxModal() {
  const {
    isCardBoxModalOpen,
    setIsCardBoxModalOpen,
    pages,
    currentPageIndex,
    selectedComponentId,
    updateComponent,
    openAssetPicker,
  } = useTemplateBuilderStore();

  const currentPage = pages[currentPageIndex];
  const cardComp = currentPage?.components.find(
    (c: TemplateComponentData) => c.id === selectedComponentId && c.type === "card"
  );

  const [draft, setDraft] = useState<CardDraftState>(() => createInitialDraft());
  const draftRef = useRef<CardDraftState>(draft);
  draftRef.current = draft;

  const [past, setPast] = useState<CardDraftState[]>([]);
  const pastRef = useRef<CardDraftState[]>(past);
  pastRef.current = past;

  const [future, setFuture] = useState<CardDraftState[]>([]);
  const futureRef = useRef<CardDraftState[]>(future);
  futureRef.current = future;

  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [editingTextChildId, setEditingTextChildId] = useState<string | null>(null);
  const [rightCardSectionOpen, setRightCardSectionOpen] = useState<boolean>(true);
  const [showColorMenu, setShowColorMenu] = useState<boolean>(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState<boolean>(false);
  const { systematicFonts, handwritingFonts } = useAvailableFonts();

  // Active MS Word toolbar state (synced with caret or selected child)
  const [activeFontFamily, setActiveFontFamily] = useState<string>("Inter, sans-serif");
  const [activeFontSize, setActiveFontSize] = useState<number>(10);
  const [activeColor, setActiveColor] = useState<string>("#0f172a");
  const [activeHighlight, setActiveHighlight] = useState<string>("");
  const [activeBold, setActiveBold] = useState<boolean>(false);
  const [activeItalic, setActiveItalic] = useState<boolean>(false);
  const [activeUnderline, setActiveUnderline] = useState<boolean>(false);
  const [activeAlign, setActiveAlign] = useState<"left" | "center" | "right">("left");

  const inlineEditorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const interactionRef = useRef<{
    mode: "drag" | "resize";
    childId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    startSnapshot: CardDraftState;
    changed: boolean;
  } | null>(null);

  // Pure, StrictMode-safe history commit (no nested setState inside updaters)
  const applyDraftWithHistory = (updater: (prev: CardDraftState) => CardDraftState) => {
    const prev = draftRef.current;
    const next = updater(prev);
    const snapshot = cloneDraft(prev);
    draftRef.current = next;
    const nextPast = [...pastRef.current.slice(-(MAX_HISTORY - 1)), snapshot];
    pastRef.current = nextPast;
    futureRef.current = [];
    setPast(nextPast);
    setFuture([]);
    setDraft(next);
  };

  const handleUndo = () => {
    if (editingTextChildId) {
      commitInlineTextEditor(false);
      setEditingTextChildId(null);
    }
    const curPast = pastRef.current;
    if (curPast.length === 0) return;
    const previous = curPast[curPast.length - 1];
    const nextPast = curPast.slice(0, -1);
    const nextFuture = [cloneDraft(draftRef.current), ...futureRef.current.slice(0, MAX_HISTORY - 1)];
    const restored = cloneDraft(previous);
    pastRef.current = nextPast;
    futureRef.current = nextFuture;
    draftRef.current = restored;
    setPast(nextPast);
    setFuture(nextFuture);
    setDraft(restored);
  };

  const handleRedo = () => {
    if (editingTextChildId) {
      commitInlineTextEditor(false);
      setEditingTextChildId(null);
    }
    const curFuture = futureRef.current;
    if (curFuture.length === 0) return;
    const next = curFuture[0];
    const nextFuture = curFuture.slice(1);
    const nextPast = [...pastRef.current.slice(-(MAX_HISTORY - 1)), cloneDraft(draftRef.current)];
    const restored = cloneDraft(next);
    pastRef.current = nextPast;
    futureRef.current = nextFuture;
    draftRef.current = restored;
    setPast(nextPast);
    setFuture(nextFuture);
    setDraft(restored);
  };

  // Re-initialize state whenever modal opens for a card
  useEffect(() => {
    if (!isCardBoxModalOpen || !cardComp) return;
    const init = createInitialDraft(cardComp);
    setDraft(init);
    draftRef.current = init;
    pastRef.current = [];
    futureRef.current = [];
    setPast([]);
    setFuture([]);
    setSelectedChildId(init.children[0]?.id || null);
    setEditingTextChildId(null);
    setShowColorMenu(false);
    setShowHighlightMenu(false);
  }, [isCardBoxModalOpen, cardComp?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeChild = useMemo(
    () => draft.children.find((c) => c.id === selectedChildId) || null,
    [draft.children, selectedChildId]
  );

  // Sync top toolbar state when switching active child (unless actively editing inline spans)
  useEffect(() => {
    if (!activeChild) {
      setActiveFontFamily(draft.defaultFontFamily);
      setActiveFontSize(draft.defaultFontSize);
      setActiveColor(draft.defaultColor);
      setActiveBold(false);
      setActiveItalic(false);
      setActiveUnderline(false);
      setActiveAlign("left");
      return;
    }
    const cp = activeChild.properties || {};
    const inherit = cp.inheritParentStyle !== false;
    setActiveFontFamily(inherit ? draft.defaultFontFamily : cp.fontFamily || draft.defaultFontFamily);
    setActiveFontSize(inherit ? draft.defaultFontSize : cp.fontSize || draft.defaultFontSize);
    setActiveColor(inherit ? draft.defaultColor : cp.color || draft.defaultColor);
    setActiveBold(cp.fontWeight === "bold");
    setActiveItalic(cp.fontStyle === "italic");
    setActiveUnderline(cp.textDecoration === "underline");
    setActiveAlign((cp.align as any) || "left");
    setActiveHighlight("");
  }, [selectedChildId, activeChild?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts for Undo/Redo inside Card Box modal (when not typing inside native inputs)
  useEffect(() => {
    if (!isCardBoxModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (e.target as HTMLElement)?.tagName?.toUpperCase();
      const isNativeTextEdit =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        (e.target as HTMLElement)?.isContentEditable;
      if (isNativeTextEdit) return;

      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        e.key.toLowerCase() === "y" ||
        (e.key.toLowerCase() === "z" && e.shiftKey)
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCardBoxModalOpen, editingTextChildId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Populate inline contentEditable when entering text editing mode for a text child
  useEffect(() => {
    if (!editingTextChildId) return;
    const child = draftRef.current.children.find((c) => c.id === editingTextChildId);
    if (!child || child.type !== "text") return;

    const cp = child.properties || {};
    const inherit = cp.inheritParentStyle !== false;
    const baseStyle: RunStyleState = {
      color: inherit ? draftRef.current.defaultColor : cp.color || draftRef.current.defaultColor,
      fontSize: inherit ? draftRef.current.defaultFontSize : cp.fontSize || draftRef.current.defaultFontSize,
      fontWeight: cp.fontWeight === "bold" ? "bold" : "normal",
      fontStyle: cp.fontStyle === "italic" ? "italic" : "normal",
      textDecoration: (cp.textDecoration as any) || "none",
      fontFamily: inherit ? draftRef.current.defaultFontFamily : cp.fontFamily || draftRef.current.defaultFontFamily,
    };

    const timer = setTimeout(() => {
      const el = inlineEditorRef.current;
      if (!el) return;
      const runs: RichTextRun[] =
        Array.isArray(cp.richRuns) && cp.richRuns.length > 0
          ? cp.richRuns
          : cp.content
          ? [
              {
                text: cp.content,
                color: baseStyle.color,
                fontSize: baseStyle.fontSize,
                fontWeight: baseStyle.fontWeight,
                fontStyle: baseStyle.fontStyle,
                textDecoration: baseStyle.textDecoration,
                fontFamily: baseStyle.fontFamily,
              },
            ]
          : [];
      el.innerHTML = runsToEditableHtml(runs);
      el.focus();

      // Place caret at end
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
        savedRangeRef.current = range.cloneRange();
      }
    }, 10);

    return () => clearTimeout(timer);
  }, [editingTextChildId]);

  if (!isCardBoxModalOpen || !cardComp) return null;

  const getChildRunDefaults = (child: TemplateComponentData): RunStyleState => {
    const cp = child.properties || {};
    const inherit = cp.inheritParentStyle !== false;
    return {
      color: inherit ? draftRef.current.defaultColor : cp.color || draftRef.current.defaultColor,
      fontSize: inherit ? draftRef.current.defaultFontSize : cp.fontSize || draftRef.current.defaultFontSize,
      fontWeight: cp.fontWeight === "bold" ? "bold" : "normal",
      fontStyle: cp.fontStyle === "italic" ? "italic" : "normal",
      textDecoration: (cp.textDecoration as any) || "none",
      fontFamily: inherit ? draftRef.current.defaultFontFamily : cp.fontFamily || draftRef.current.defaultFontFamily,
    };
  };

  const commitInlineTextEditor = (recordHistory = true) => {
    const childId = editingTextChildId;
    const el = inlineEditorRef.current;
    if (!childId || !el) return;
    const child = draftRef.current.children.find((c) => c.id === childId);
    if (!child || child.type !== "text") return;

    const defaults = getChildRunDefaults(child);
    const runs = serializeDomToRuns(el, defaults);
    const plainContent = runs.map((r) => r.text).join("");

    const prevContent = child.properties?.content || "";
    const prevRunsJson = JSON.stringify(child.properties?.richRuns || []);
    const nextRunsJson = JSON.stringify(runs);

    if (plainContent === prevContent && prevRunsJson === nextRunsJson) {
      return;
    }

    const applyUpdate = (prev: CardDraftState): CardDraftState => ({
      ...prev,
      children: prev.children.map((c) =>
        c.id === childId
          ? {
              ...c,
              properties: {
                ...c.properties,
                content: plainContent,
                richRuns: runs,
              },
            }
          : c
      ),
    });

    if (recordHistory) {
      applyDraftWithHistory(applyUpdate);
    } else {
      setDraft(applyUpdate);
    }
  };

  const saveInlineSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !inlineEditorRef.current) return;
    const range = sel.getRangeAt(0);
    if (inlineEditorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const inspectInlineCaretStyle = () => {
    saveInlineSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !inlineEditorRef.current) return;
    let node: Node | null = sel.anchorNode;
    if (node && node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    if (!node || !(node instanceof HTMLElement) || !inlineEditorRef.current.contains(node)) return;

    const computed = window.getComputedStyle(node);
    setActiveColor(rgbToHex(computed.color));
    const parsedSize = parseFloat(computed.fontSize);
    if (!Number.isNaN(parsedSize)) setActiveFontSize(Math.round(parsedSize));
    setActiveBold(computed.fontWeight === "bold" || parseInt(computed.fontWeight, 10) >= 600);
    setActiveItalic(computed.fontStyle === "italic");
    setActiveUnderline(computed.textDecorationLine.includes("underline"));
  };

  const updateChild = (
    childId: string,
    updates: Partial<TemplateComponentData>,
    recordHistory = true
  ) => {
    const fn = (prev: CardDraftState): CardDraftState => ({
      ...prev,
      children: prev.children.map((c) => (c.id === childId ? { ...c, ...updates } : c)),
    });
    if (recordHistory) applyDraftWithHistory(fn);
    else setDraft(fn);
  };

  const updateChildProp = (
    childId: string,
    key: string,
    val: any,
    recordHistory = true
  ) => {
    const fn = (prev: CardDraftState): CardDraftState => ({
      ...prev,
      children: prev.children.map((c) =>
        c.id === childId ? { ...c, properties: { ...c.properties, [key]: val } } : c
      ),
    });
    if (recordHistory) applyDraftWithHistory(fn);
    else setDraft(fn);
  };

  const applyFormatToActive = (patch: Partial<RunStyleState> & { align?: "left" | "center" | "right" }) => {
    // Update UI toolbar toggles immediately
    if (patch.fontFamily !== undefined) setActiveFontFamily(patch.fontFamily);
    if (patch.fontSize !== undefined) setActiveFontSize(patch.fontSize);
    if (patch.color !== undefined) setActiveColor(patch.color);
    if (patch.fontWeight !== undefined) setActiveBold(patch.fontWeight === "bold");
    if (patch.fontStyle !== undefined) setActiveItalic(patch.fontStyle === "italic");
    if (patch.textDecoration !== undefined) setActiveUnderline(patch.textDecoration === "underline");
    if (patch.align !== undefined) setActiveAlign(patch.align);
    if ("backgroundColor" in patch) setActiveHighlight(patch.backgroundColor || "");

    // Case 1: Inline character/word selection editing inside a text box
    if (editingTextChildId && inlineEditorRef.current) {
      const child = draftRef.current.children.find((c) => c.id === editingTextChildId);
      if (child && child.type === "text") {
        if (patch.align !== undefined) {
          updateChildProp(child.id, "align", patch.align, true);
        }
        const defaults = getChildRunDefaults(child);
        const spanPatch: Partial<RunStyleState> = {};
        if (patch.fontFamily !== undefined) spanPatch.fontFamily = patch.fontFamily;
        if (patch.fontSize !== undefined) spanPatch.fontSize = patch.fontSize;
        if (patch.color !== undefined) spanPatch.color = patch.color;
        if (patch.fontWeight !== undefined) spanPatch.fontWeight = patch.fontWeight;
        if (patch.fontStyle !== undefined) spanPatch.fontStyle = patch.fontStyle;
        if (patch.textDecoration !== undefined) spanPatch.textDecoration = patch.textDecoration;
        if ("backgroundColor" in patch) spanPatch.backgroundColor = patch.backgroundColor;

        if (Object.keys(spanPatch).length > 0) {
          const nextRange = applyStylePatchToEditorSelection(
            inlineEditorRef.current,
            savedRangeRef.current,
            defaults,
            spanPatch
          );
          if (nextRange) savedRangeRef.current = nextRange;
          // Persist serialized runs cleanly so Undo/preview stay in sync
          const nextRuns = serializeDomToRuns(inlineEditorRef.current, defaults);
          const nextContent = nextRuns.map((r) => r.text).join("");
          applyDraftWithHistory((prev) => ({
            ...prev,
            children: prev.children.map((c) =>
              c.id === child.id
                ? {
                    ...c,
                    properties: {
                      ...c.properties,
                      inheritParentStyle:
                        patch.color !== undefined ||
                        patch.fontSize !== undefined ||
                        patch.fontFamily !== undefined
                          ? false
                          : c.properties?.inheritParentStyle,
                      content: nextContent,
                      richRuns: nextRuns,
                    },
                  }
                : c
            ),
          }));
        }
        return;
      }
    }

    // Case 2: Whole selected child element
    if (activeChild) {
      applyDraftWithHistory((prev) => ({
        ...prev,
        children: prev.children.map((c) => {
          if (c.id !== activeChild.id) return c;
          const cp = { ...c.properties };
          if (patch.fontFamily !== undefined) {
            cp.fontFamily = patch.fontFamily;
            cp.inheritParentStyle = false;
          }
          if (patch.fontSize !== undefined) {
            cp.fontSize = patch.fontSize;
            cp.inheritParentStyle = false;
          }
          if (patch.color !== undefined) {
            cp.color = patch.color;
            cp.inheritParentStyle = false;
          }
          if (patch.fontWeight !== undefined) cp.fontWeight = patch.fontWeight;
          if (patch.fontStyle !== undefined) cp.fontStyle = patch.fontStyle;
          if (patch.textDecoration !== undefined) {
            cp.textDecoration = patch.textDecoration === "underline" ? "underline" : "none";
          }
          if (patch.align !== undefined) cp.align = patch.align;

          // If child has richRuns, propagate whole-element change across its runs too
          if (Array.isArray(cp.richRuns) && cp.richRuns.length > 0) {
            cp.richRuns = cp.richRuns.map((r: RichTextRun) => ({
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
          return { ...c, properties: cp };
        }),
      }));
      return;
    }

    // Case 3: No child selected -> update Card default typography
    applyDraftWithHistory((prev) => ({
      ...prev,
      ...(patch.fontFamily !== undefined ? { defaultFontFamily: patch.fontFamily } : {}),
      ...(patch.fontSize !== undefined ? { defaultFontSize: patch.fontSize } : {}),
      ...(patch.color !== undefined ? { defaultColor: patch.color } : {}),
    }));
  };

  const handleInsertDynamicToken = (tokenKey: string) => {
    if (!tokenKey) return;

    // If actively editing a text box inline, insert at cursor cleanly
    if (editingTextChildId && inlineEditorRef.current) {
      const nextRange = insertTokenIntoRichEditor(
        inlineEditorRef.current,
        savedRangeRef.current,
        tokenKey,
        {
          color: activeColor,
          fontSize: activeFontSize,
          fontWeight: activeBold ? "bold" : "normal",
          fontStyle: activeItalic ? "italic" : "normal",
          textDecoration: activeUnderline ? "underline" : "none",
          fontFamily: activeFontFamily,
          backgroundColor: activeHighlight || undefined,
        }
      );
      if (nextRange) savedRangeRef.current = nextRange;

      const child = draftRef.current.children.find((c) => c.id === editingTextChildId);
      if (child) {
        const runs = serializeDomToRuns(inlineEditorRef.current, getChildRunDefaults(child));
        const plainContent = runs.map((r) => r.text).join("");
        applyDraftWithHistory((prev) => ({
          ...prev,
          children: prev.children.map((c) =>
            c.id === editingTextChildId
              ? { ...c, properties: { ...c.properties, content: plainContent, richRuns: runs } }
              : c
          ),
        }));
      }
      return;
    }

    // If a text child is selected (not actively focused), append token run cleanly
    if (activeChild && activeChild.type === "text") {
      const defaults = getChildRunDefaults(activeChild);
      const tokenRun: RichTextRun = {
        text: `${activeChild.properties?.content ? " " : ""}{{ ${tokenKey} }}`,
        color: defaults.color,
        fontSize: defaults.fontSize,
        fontWeight: defaults.fontWeight,
        fontStyle: defaults.fontStyle,
        textDecoration: defaults.textDecoration,
        fontFamily: defaults.fontFamily,
      };
      const existingRuns: RichTextRun[] =
        Array.isArray(activeChild.properties?.richRuns) && activeChild.properties.richRuns.length > 0
          ? activeChild.properties.richRuns
          : activeChild.properties?.content
          ? [{ text: activeChild.properties.content, ...defaults }]
          : [];
      const nextRuns = [...existingRuns, tokenRun];
      const nextContent = nextRuns.map((r) => r.text).join("");
      applyDraftWithHistory((prev) => ({
        ...prev,
        children: prev.children.map((c) =>
          c.id === activeChild.id
            ? { ...c, properties: { ...c.properties, content: nextContent, richRuns: nextRuns } }
            : c
        ),
      }));
      return;
    }

    // Otherwise insert a brand-new blank text box containing just that token and open it for editing
    const innerW = Math.max(10, draft.cardWidth - draft.paddingLeft - draft.paddingRight);
    const id = genChildId();
    const newText: TemplateComponentData = {
      id,
      type: "text",
      name: `Text ${draft.children.length + 1}`,
      position: { x: 0, y: Math.min(Math.max(0, draft.cardHeight - 10), (draft.children.length % 5) * 6) },
      dimensions: { width: Math.min(80, innerW), height: 8 },
      properties: {
        content: `{{ ${tokenKey} }}`,
        richRuns: [
          {
            text: `{{ ${tokenKey} }}`,
            color: draft.defaultColor,
            fontSize: draft.defaultFontSize,
            fontWeight: "normal",
            fontStyle: "normal",
            textDecoration: "none",
            fontFamily: draft.defaultFontFamily,
          },
        ],
        inheritParentStyle: true,
        fontWeight: "normal",
        align: "left",
      },
      zIndex: draft.children.length,
    };
    applyDraftWithHistory((prev) => ({
      ...prev,
      children: [...prev.children, newText],
    }));
    setSelectedChildId(id);
  };

  const addChildElement = (type: "text" | "rectangle" | "circle" | "line" | "image") => {
    if (editingTextChildId) {
      commitInlineTextEditor(true);
      setEditingTextChildId(null);
    }

    const id = genChildId();
    const innerW = Math.max(16, draft.cardWidth - draft.paddingLeft - draft.paddingRight);
    const innerH = Math.max(
      12,
      draft.cardHeight - (draft.headerText ? 7 : 0) - draft.paddingTop - draft.paddingBottom
    );
    const yOffset = Math.min(Math.max(0, innerH - 8), (draft.children.length % 5) * 5);
    let newChild: TemplateComponentData;

    if (type === "text") {
      // Blank text box — ZERO presets!
      newChild = {
        id,
        type: "text",
        name: `Text Box ${draft.children.length + 1}`,
        position: { x: 0, y: yOffset },
        dimensions: { width: Math.min(75, innerW), height: 8 },
        properties: {
          content: "",
          richRuns: [],
          inheritParentStyle: true,
          fontWeight: "normal",
          align: "left",
        },
        zIndex: draft.children.length,
      };
    } else if (type === "rectangle") {
      newChild = {
        id,
        type: "rectangle",
        name: `Box ${draft.children.length + 1}`,
        position: { x: 0, y: yOffset },
        dimensions: { width: Math.min(45, innerW), height: Math.min(14, innerH) },
        properties: {
          backgroundColor: "transparent",
          showBorder: true,
          borderColor: draft.borderColor || "#94a3b8",
          borderWidth: 0.4,
          borderStyle: "solid",
          borderRadius: 1,
          inheritParentStyle: true,
        },
        zIndex: draft.children.length,
      };
    } else if (type === "circle") {
      newChild = {
        id,
        type: "circle",
        name: `Circle ${draft.children.length + 1}`,
        position: { x: 2, y: yOffset },
        dimensions: { width: 14, height: 14 },
        properties: {
          backgroundColor: "transparent",
          showBorder: true,
          borderColor: draft.borderColor || "#64748b",
          borderWidth: 0.4,
          borderStyle: "solid",
          inheritParentStyle: true,
        },
        zIndex: draft.children.length,
      };
    } else if (type === "line") {
      newChild = {
        id,
        type: "line",
        name: `Divider ${draft.children.length + 1}`,
        position: { x: 0, y: Math.min(Math.max(1, innerH - 3), yOffset + 4) },
        dimensions: { width: Math.max(12, innerW), height: 2 },
        properties: {
          strokeColor: draft.borderColor || "#94a3b8",
          strokeWidth: 0.5,
          strokeStyle: "solid",
        },
        zIndex: draft.children.length,
      };
    } else {
      // Image inserts a clean highlighted box first; admin clicks Select from Library afterwards
      newChild = {
        id,
        type: "image",
        name: `Image Box ${draft.children.length + 1}`,
        position: { x: Math.max(0, innerW - 24), y: 0 },
        dimensions: { width: Math.min(22, innerW), height: Math.min(22, innerH) },
        properties: { url: "", fit: "contain", opacity: 1 },
        zIndex: draft.children.length,
      };
    }

    applyDraftWithHistory((prev) => ({
      ...prev,
      children: [...prev.children, newChild],
    }));
    setSelectedChildId(id);

    // Automatically open inline typing cursor when inserting a fresh blank text box
    if (type === "text") {
      setTimeout(() => setEditingTextChildId(id), 15);
    }
  };

  const triggerAssetPickForChild = (childId: string) => {
    openAssetPicker((asset) => {
      applyDraftWithHistory((prev) => ({
        ...prev,
        children: prev.children.map((c) =>
          c.id === childId
            ? {
                ...c,
                assetId: asset.id,
                asset: { id: asset.id, name: asset.name, secureUrl: asset.secureUrl },
                properties: { ...c.properties, url: asset.secureUrl },
              }
            : c
        ),
      }));
    });
  };

  const handleSaveCard = () => {
    if (editingTextChildId) {
      commitInlineTextEditor(false);
    }
    const latest = draftRef.current;
    // Normalize child zIndex sequentially before saving
    const normalizedChildren = [...latest.children]
      .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
      .map((c, idx) => ({ ...c, zIndex: idx }));

    updateComponent(cardComp.id, {
      dimensions: { width: latest.cardWidth, height: latest.cardHeight },
      properties: {
        ...cardComp.properties,
        backgroundColor: latest.backgroundColor,
        showBorder: latest.showBorder,
        borderColor: latest.borderColor,
        borderWidth: latest.borderWidth,
        borderStyle: latest.borderStyle,
        borderRadius: latest.borderRadius,
        paddingTop: latest.paddingTop,
        paddingRight: latest.paddingRight,
        paddingBottom: latest.paddingBottom,
        paddingLeft: latest.paddingLeft,
        headerText: latest.headerText,
        headerBg: latest.headerBg,
        headerColor: latest.headerColor,
        headerFontSize: latest.headerFontSize,
        accentColor: latest.accentColor || undefined,
        defaultColor: latest.defaultColor,
        defaultFontSize: latest.defaultFontSize,
        defaultFontFamily: latest.defaultFontFamily,
        children: normalizedChildren,
      },
    });
    setIsCardBoxModalOpen(false);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    const st = interactionRef.current;
    if (!st) return;
    const dxMm = (e.clientX - st.startX) / MM_SCALE;
    const dyMm = (e.clientY - st.startY) / MM_SCALE;
    if (Math.abs(dxMm) > 0.2 || Math.abs(dyMm) > 0.2) {
      st.changed = true;
    }

    if (st.mode === "drag") {
      const nextX = Math.max(0, Math.round((st.origX + dxMm) * 2) / 2);
      const nextY = Math.max(0, Math.round((st.origY + dyMm) * 2) / 2);
      updateChild(st.childId, { position: { x: nextX, y: nextY } }, false);
    } else {
      const nextW = Math.max(4, Math.round((st.origW + dxMm) * 2) / 2);
      const nextH = Math.max(2, Math.round((st.origH + dyMm) * 2) / 2);
      updateChild(st.childId, { dimensions: { width: nextW, height: nextH } }, false);
    }
  };

  const handleCanvasMouseUp = () => {
    const st = interactionRef.current;
    interactionRef.current = null;
    if (st && st.changed) {
      const nextPast = [...pastRef.current.slice(-(MAX_HISTORY - 1)), cloneDraft(st.startSnapshot)];
      pastRef.current = nextPast;
      futureRef.current = [];
      setPast(nextPast);
      setFuture([]);
    }
  };

  const moveChildLayer = (childId: string, dir: "up" | "down") => {
    applyDraftWithHistory((prev) => {
      const sorted = [...prev.children].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
      const idx = sorted.findIndex((c) => c.id === childId);
      if (idx === -1) return prev;
      const swapIdx = dir === "up" ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
      [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
      return {
        ...prev,
        children: sorted.map((c, i) => ({ ...c, zIndex: i })),
      };
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      onMouseMove={handleCanvasMouseMove}
      onMouseUp={handleCanvasMouseUp}
    >
      <div className="flex h-[94vh] w-full max-w-7xl flex-col rounded-2xl bg-surface shadow-2xl border border-border overflow-hidden">
        {/* Top Modal Brand Header */}
        <div className="flex items-center justify-between bg-brand px-5 py-3 text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-primary/30 border border-primary/40 flex items-center justify-center text-blue-200 shrink-0">
              <FiBox className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                Card Box Studio — {cardComp.name || "Card Label"}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Click elements to move/style, double-click text for MS Word character formatting, and click Apply when done.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Undo / Redo */}
            <div className="flex items-center rounded-lg bg-white/10 border border-white/15 p-0.5 mr-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={past.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-white hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none transition-colors"
                title="Undo (Ctrl+Z)"
              >
                <FiRotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={future.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-white hover:bg-white/15 disabled:opacity-35 disabled:pointer-events-none transition-colors"
                title="Redo (Ctrl+Y)"
              >
                <FiRotateCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Redo</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveCard}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover shadow transition-colors"
            >
              <FiCheck className="w-4 h-4" />
              <span>Apply Card to Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCardBoxModalOpen(false)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              title="Close without saving"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Horizontal MS Word-style Ribbon Toolbar (Single Top Bar — No Left Sidebar) */}
        <div className="bg-surface-muted/60 border-b border-border px-4 py-2 flex flex-wrap items-center gap-2 shrink-0 text-xs">
          {/* Insert Group */}
          <div className="flex items-center gap-1 pr-2.5 border-r border-border-strong">
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted mr-1 hidden md:inline">
              Insert
            </span>
            <button
              type="button"
              onClick={() => addChildElement("text")}
              className="inline-flex items-center gap-1 rounded-lg border border-primary/25 bg-primary-light/70 px-2.5 py-1.5 font-semibold text-primary-dark hover:bg-primary hover:text-white transition-colors"
              title="Insert blank text / dynamic token box"
            >
              <FiType className="w-3.5 h-3.5" />
              <span>Text</span>
            </button>
            <button
              type="button"
              onClick={() => addChildElement("rectangle")}
              className="inline-flex items-center gap-1 rounded-lg border border-border-strong bg-white px-2.5 py-1.5 font-semibold text-text-main hover:bg-surface-muted transition-colors"
              title="Insert rectangle box"
            >
              <FiSquare className="w-3.5 h-3.5" />
              <span>Box</span>
            </button>
            <button
              type="button"
              onClick={() => addChildElement("circle")}
              className="inline-flex items-center gap-1 rounded-lg border border-border-strong bg-white px-2.5 py-1.5 font-semibold text-text-main hover:bg-surface-muted transition-colors"
              title="Insert circle / badge"
            >
              <FiCircle className="w-3.5 h-3.5" />
              <span>Circle</span>
            </button>
            <button
              type="button"
              onClick={() => addChildElement("line")}
              className="inline-flex items-center gap-1 rounded-lg border border-border-strong bg-white px-2.5 py-1.5 font-semibold text-text-main hover:bg-surface-muted transition-colors"
              title="Insert divider line"
            >
              <FiMinus className="w-3.5 h-3.5" />
              <span>Line</span>
            </button>
            <button
              type="button"
              onClick={() => addChildElement("image")}
              className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1.5 font-semibold text-pink-700 hover:bg-pink-600 hover:text-white transition-colors"
              title="Insert image placeholder box"
            >
              <FiImage className="w-3.5 h-3.5" />
              <span>Image</span>
            </button>
          </div>

          {/* Font & Text Formatting Ribbon (MS Word style for letters/words & elements) */}
          <div className="flex flex-wrap items-center gap-1.5 pr-2.5 border-r border-border-strong">
            <select
              value={activeFontFamily}
              onMouseDown={saveInlineSelection}
              onChange={(e) => applyFormatToActive({ fontFamily: e.target.value })}
              className="rounded-lg border border-border-strong bg-white px-2 py-1 text-xs font-medium text-text-main max-w-[155px]"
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

            <div className="flex items-center rounded-lg border border-border-strong bg-white overflow-hidden">
              <select
                value={FONT_SIZE_PRESETS.includes(activeFontSize) ? activeFontSize : ""}
                onMouseDown={saveInlineSelection}
                onChange={(e) => {
                  const sz = parseInt(e.target.value, 10) || 10;
                  applyFormatToActive({ fontSize: sz });
                }}
                className="bg-transparent px-1.5 py-1 text-xs font-semibold text-text-main border-r border-border focus:outline-none"
                title="Preset Font Size (px)"
              >
                <option value="" disabled>--</option>
                {FONT_SIZE_PRESETS.map((sz) => (
                  <option key={sz} value={sz}>{sz}</option>
                ))}
              </select>
              <input
                type="number"
                min={6}
                max={72}
                value={activeFontSize}
                onMouseDown={saveInlineSelection}
                onChange={(e) => {
                  const sz = Math.max(6, Math.min(72, parseInt(e.target.value, 10) || 10));
                  applyFormatToActive({ fontSize: sz });
                }}
                className="w-11 px-1.5 py-1 text-xs font-mono text-text-main focus:outline-none"
                title="Exact Font Size (px)"
              />
            </div>

            {/* B / I / U */}
            <div className="flex items-center rounded-lg border border-border-strong bg-white p-0.5 gap-0.5">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormatToActive({ fontWeight: activeBold ? "normal" : "bold" });
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  activeBold ? "bg-primary text-white" : "text-text-body hover:bg-surface-muted"
                }`}
                title="Bold"
              >
                <FiBold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormatToActive({ fontStyle: activeItalic ? "normal" : "italic" });
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  activeItalic ? "bg-primary text-white" : "text-text-body hover:bg-surface-muted"
                }`}
                title="Italic"
              >
                <FiItalic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormatToActive({ textDecoration: activeUnderline ? "none" : "underline" });
                }}
                className={`p-1.5 rounded-md transition-colors ${
                  activeUnderline ? "bg-primary text-white" : "text-text-body hover:bg-surface-muted"
                }`}
                title="Underline"
              >
                <FiUnderline className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Text Color Dropdown + Color Picker */}
            <div className="relative">
              <div className="flex items-center rounded-lg border border-border-strong bg-white overflow-hidden">
                <input
                  type="color"
                  value={activeColor}
                  onMouseDown={saveInlineSelection}
                  onChange={(e) => applyFormatToActive({ color: e.target.value })}
                  className="h-7 w-7 cursor-pointer bg-white border-0 p-0.5"
                  title="Text Color"
                />
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    saveInlineSelection();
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
                <div className="absolute left-0 top-full mt-1 z-30 w-44 rounded-xl border border-border bg-white p-2 shadow-xl">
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
                          applyFormatToActive({ color: hex });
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

            {/* Highlight Color Dropdown */}
            <div className="relative">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  saveInlineSelection();
                  setShowColorMenu(false);
                  setShowHighlightMenu((v) => !v);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-border-strong bg-white px-2 py-1 text-xs font-medium text-text-main hover:bg-surface-muted"
                title="Text Highlight Color"
              >
                <span
                  className="w-3.5 h-3.5 rounded border border-border-strong"
                  style={{ backgroundColor: activeHighlight || "#ffffff" }}
                />
                <span className="hidden sm:inline">Highlight</span>
              </button>
              {showHighlightMenu && (
                <div className="absolute left-0 top-full mt-1 z-30 w-36 rounded-xl border border-border bg-white p-2 shadow-xl space-y-1">
                  <div className="text-[10px] font-bold uppercase text-text-muted">Highlight</div>
                  {HIGHLIGHT_COLORS.map((hl) => (
                    <button
                      key={hl.label}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyFormatToActive({ backgroundColor: hl.value || undefined });
                        setShowHighlightMenu(false);
                      }}
                      className="w-full flex items-center gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-surface-muted"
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

            {/* Alignment */}
            <div className="flex items-center rounded-lg border border-border-strong bg-white p-0.5 gap-0.5">
              {(["left", "center", "right"] as const).map((al) => {
                const Icon =
                  al === "left" ? FiAlignLeft : al === "center" ? FiAlignCenter : FiAlignRight;
                return (
                  <button
                    key={al}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyFormatToActive({ align: al });
                    }}
                    className={`p-1.5 rounded-md transition-colors ${
                      activeAlign === al ? "bg-primary text-white" : "text-text-body hover:bg-surface-muted"
                    }`}
                    title={`Align ${al}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Token Insertion + Active Image / Card Quick Status */}
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <div className="w-48">
              <TokenPicker
                mode="insert"
                compact
                buttonLabel="+ Insert Dynamic Token"
                onBeforeOpen={saveInlineSelection}
                onSelect={handleInsertDynamicToken}
              />
            </div>

            {activeChild?.type === "image" && (
              <button
                type="button"
                onClick={() => triggerAssetPickForChild(activeChild.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover shadow-2xs transition-colors"
              >
                <FiImage className="w-3.5 h-3.5" />
                <span>{activeChild.properties?.url ? "Change Image" : "Select Image from Library"}</span>
              </button>
            )}

            <span className="ml-auto text-[11px] text-text-muted flex items-center gap-1 shrink-0">
              <FiLayers className="w-3.5 h-3.5" />
              <span>{draft.children.length} grouped items</span>
            </span>
          </div>
        </div>

        {/* Main 2-Column Body: Live Canvas Workspace + Right Sidebar ONLY */}
        <div className="flex-1 flex overflow-hidden">
          {/* Center Visual Card Workspace */}
          <div
            className="flex-1 overflow-auto p-6 sm:p-10 flex flex-col items-center justify-center bg-surface-subtle/80"
            onMouseDown={() => {
              if (editingTextChildId) {
                commitInlineTextEditor(true);
                setEditingTextChildId(null);
              }
              setSelectedChildId(null);
              setShowColorMenu(false);
              setShowHighlightMenu(false);
            }}
          >
            {/* Workspace Hint Pill */}
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-text-muted bg-white/90 border border-border rounded-full px-3.5 py-1 shadow-2xs">
              <span>
                Card Size: <strong className="text-text-main">{draft.cardWidth}×{draft.cardHeight} mm</strong>
              </span>
              <span>•</span>
              <span>
                Padding:{" "}
                <strong className="text-text-main">
                  T{draft.paddingTop} R{draft.paddingRight} B{draft.paddingBottom} L{draft.paddingLeft} mm
                </strong>
              </span>
              {activeChild?.type === "text" && editingTextChildId !== activeChild.id && (
                <>
                  <span>•</span>
                  <button
                    type="button"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => setEditingTextChildId(activeChild.id)}
                    className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                  >
                    <FiEdit3 className="w-3 h-3" />
                    <span>Edit Text &amp; Highlight Words</span>
                  </button>
                </>
              )}
            </div>

            {/* Parent Card Canvas Preview */}
            <div
              className="relative shadow-xl select-none transition-all flex flex-col overflow-hidden"
              style={{
                width: `${draft.cardWidth * MM_SCALE}px`,
                height: `${draft.cardHeight * MM_SCALE}px`,
                backgroundColor:
                  draft.backgroundColor === "transparent" ? undefined : draft.backgroundColor,
                backgroundImage:
                  draft.backgroundColor === "transparent"
                    ? "linear-gradient(45deg, #f8fafc 25%, #ffffff 25%, #ffffff 50%, #f8fafc 50%, #f8fafc 75%, #ffffff 75%, #ffffff 100%)"
                    : undefined,
                backgroundSize:
                  draft.backgroundColor === "transparent" ? "16px 16px" : undefined,
                border:
                  draft.showBorder && draft.borderStyle !== "none" && draft.borderWidth > 0
                    ? `${Math.max(1, draft.borderWidth * MM_SCALE)}px ${draft.borderStyle} ${draft.borderColor}`
                    : "1px dashed #94a3b8",
                borderLeft: draft.accentColor
                  ? `${1.4 * MM_SCALE}px solid ${draft.accentColor}`
                  : undefined,
                borderRadius: `${draft.borderRadius * MM_SCALE}px`,
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                if (editingTextChildId) {
                  commitInlineTextEditor(true);
                  setEditingTextChildId(null);
                }
                setSelectedChildId(null);
              }}
            >
              {/* Optional Card Banner Header */}
              {draft.headerText && (
                <div
                  style={{
                    height: `${7 * MM_SCALE}px`,
                    flexShrink: 0,
                    backgroundColor: draft.headerBg,
                    color: draft.headerColor,
                    fontSize: `${draft.headerFontSize}px`,
                    fontFamily: draft.defaultFontFamily,
                    fontWeight: "bold",
                    display: "flex",
                    alignItems: "center",
                    padding: `0 ${3 * MM_SCALE}px`,
                  }}
                >
                  {draft.headerText}
                </div>
              )}

              {/* 4-Side Padded Inner Workspace */}
              <div
                className="flex-1 w-full box-border overflow-hidden"
                style={{
                  paddingTop: `${draft.paddingTop * MM_SCALE}px`,
                  paddingRight: `${draft.paddingRight * MM_SCALE}px`,
                  paddingBottom: `${draft.paddingBottom * MM_SCALE}px`,
                  paddingLeft: `${draft.paddingLeft * MM_SCALE}px`,
                }}
              >
                <div
                  className={`relative w-full h-full overflow-hidden ${
                    draft.paddingTop + draft.paddingRight + draft.paddingBottom + draft.paddingLeft > 0
                      ? "outline-1 outline-dashed outline-primary/30"
                      : ""
                  }`}
                >
                  {draft.children.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-xs text-text-muted text-center px-4">
                      Blank Card Box — Click <strong className="mx-1 text-text-main">Text</strong>,{" "}
                      <strong className="mx-1 text-text-main">Box</strong>, or{" "}
                      <strong className="mx-1 text-text-main">Image</strong> in the top toolbar to start designing.
                    </div>
                  )}

                  {[...draft.children]
                    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
                    .map((child) => {
                      const isSel = child.id === selectedChildId;
                      const isEditingText = child.id === editingTextChildId;
                      const cp = child.properties || {};
                      const inherit = cp.inheritParentStyle !== false;
                      const effectiveColor = inherit ? draft.defaultColor : cp.color || draft.defaultColor;
                      const effectiveFontSize = inherit
                        ? draft.defaultFontSize
                        : cp.fontSize || draft.defaultFontSize;
                      const effectiveFontFamily = inherit
                        ? draft.defaultFontFamily
                        : cp.fontFamily || draft.defaultFontFamily;
                      const hasRichRuns = Array.isArray(cp.richRuns) && cp.richRuns.length > 0;

                      return (
                        <div
                          key={child.id}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            if (isEditingText) return; // Allow selecting characters inside inline editor
                            if (editingTextChildId && editingTextChildId !== child.id) {
                              commitInlineTextEditor(true);
                              setEditingTextChildId(null);
                            }
                            setSelectedChildId(child.id);
                            interactionRef.current = {
                              mode: "drag",
                              childId: child.id,
                              startX: e.clientX,
                              startY: e.clientY,
                              origX: child.position.x,
                              origY: child.position.y,
                              origW: child.dimensions.width,
                              origH: child.dimensions.height,
                              startSnapshot: cloneDraft(draftRef.current),
                              changed: false,
                            };
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (child.type === "text") {
                              setSelectedChildId(child.id);
                              setEditingTextChildId(child.id);
                            } else if (child.type === "image") {
                              setSelectedChildId(child.id);
                              triggerAssetPickForChild(child.id);
                            }
                          }}
                          className={`group/item absolute transition-shadow ${
                            isEditingText
                              ? "cursor-text ring-2 ring-primary bg-white/85"
                              : isSel
                              ? child.type === "image"
                                ? "cursor-move ring-2 ring-pink-500 ring-offset-1 bg-pink-50/30"
                                : "cursor-move ring-2 ring-primary ring-offset-1"
                              : "cursor-move hover:ring-1 hover:ring-primary/60"
                          }`}
                          style={{
                            left: `${child.position.x * MM_SCALE}px`,
                            top: `${child.position.y * MM_SCALE}px`,
                            width: `${child.dimensions.width * MM_SCALE}px`,
                            height: `${child.dimensions.height * MM_SCALE}px`,
                            zIndex: (child.zIndex ?? 0) + (isEditingText ? 100 : 1),
                          }}
                        >
                          {child.type === "text" && (
                            isEditingText ? (
                              <div
                                ref={inlineEditorRef}
                                contentEditable
                                suppressContentEditableWarning
                                onMouseDown={(e) => e.stopPropagation()}
                                onMouseUp={inspectInlineCaretStyle}
                                onKeyUp={inspectInlineCaretStyle}
                                onBlur={saveInlineSelection}
                                className="w-full h-full outline-none overflow-y-auto px-0.5 leading-snug select-text"
                                style={{
                                  color: effectiveColor,
                                  fontSize: `${effectiveFontSize}px`,
                                  fontFamily: effectiveFontFamily,
                                  fontWeight: cp.fontWeight || "normal",
                                  fontStyle: cp.fontStyle || "normal",
                                  textAlign: cp.align || "left",
                                  whiteSpace: "pre-wrap",
                                  wordBreak: "break-word",
                                }}
                              />
                            ) : (
                              <div
                                className={`w-full h-full overflow-hidden leading-snug ${
                                  !cp.content && !hasRichRuns
                                    ? "border border-dashed border-primary/50 bg-primary-light/20 flex items-center px-1 text-text-muted italic"
                                    : ""
                                }`}
                                style={{
                                  color: effectiveColor,
                                  fontSize: `${effectiveFontSize}px`,
                                  fontFamily: effectiveFontFamily,
                                  fontWeight: cp.fontWeight || "normal",
                                  fontStyle: cp.fontStyle || "normal",
                                  textDecoration: cp.textDecoration || "none",
                                  textAlign: cp.align || "left",
                                  whiteSpace: "pre-wrap",
                                  wordBreak: "break-word",
                                  borderBottom: cp.hasDottedLine
                                    ? `1px dotted ${effectiveColor}`
                                    : undefined,
                                }}
                              >
                                {hasRichRuns ? (
                                  cp.richRuns!.map((run: RichTextRun, rIdx: number) => (
                                    <span
                                      key={rIdx}
                                      style={{
                                        color: run.color || effectiveColor,
                                        fontSize: `${run.fontSize || effectiveFontSize}px`,
                                        fontFamily: run.fontFamily || effectiveFontFamily,
                                        fontWeight: run.fontWeight || "normal",
                                        fontStyle: run.fontStyle || "normal",
                                        textDecoration: run.textDecoration || "none",
                                        backgroundColor: run.backgroundColor || "transparent",
                                      }}
                                    >
                                      {run.text}
                                    </span>
                                  ))
                                ) : cp.content ? (
                                  cp.content
                                ) : (
                                  <span style={{ fontSize: "10px" }}>
                                    Double-click to type or insert token...
                                  </span>
                                )}
                              </div>
                            )
                          )}

                          {child.type === "rectangle" && (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                backgroundColor: cp.backgroundColor || "transparent",
                                border:
                                  cp.showBorder !== false && cp.borderStyle !== "none"
                                    ? `${Math.max(1, (cp.borderWidth ?? 0.5) * MM_SCALE)}px ${cp.borderStyle || "solid"} ${cp.borderColor || draft.borderColor}`
                                    : "none",
                                borderRadius: `${(cp.borderRadius || 0) * MM_SCALE}px`,
                              }}
                            />
                          )}

                          {child.type === "circle" && (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                backgroundColor: cp.backgroundColor || "transparent",
                                border:
                                  cp.showBorder !== false && cp.borderStyle !== "none"
                                    ? `${Math.max(1, (cp.borderWidth ?? 0.5) * MM_SCALE)}px ${cp.borderStyle || "solid"} ${cp.borderColor || draft.borderColor}`
                                    : "none",
                                borderRadius: "50%",
                              }}
                            />
                          )}

                          {child.type === "line" && (
                            <div className="w-full h-full flex items-center">
                              <div
                                style={{
                                  width: "100%",
                                  borderTop: `${Math.max(1, (cp.strokeWidth ?? 0.5) * MM_SCALE)}px ${cp.strokeStyle || "solid"} ${cp.strokeColor || draft.borderColor}`,
                                }}
                              />
                            </div>
                          )}

                          {child.type === "image" && (
                            cp.url || child.asset?.secureUrl ? (
                              <img
                                src={cp.url || child.asset?.secureUrl}
                                alt={child.name || "Card Image"}
                                className="w-full h-full pointer-events-none"
                                style={{ objectFit: cp.fit || "contain", opacity: cp.opacity ?? 1 }}
                              />
                            ) : (
                              <div className="w-full h-full border-2 border-dashed border-pink-400 bg-pink-50/70 flex flex-col items-center justify-center gap-1 p-1 text-center">
                                <FiImage className="w-4 h-4 text-pink-600 shrink-0" />
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedChildId(child.id);
                                    triggerAssetPickForChild(child.id);
                                  }}
                                  className="rounded bg-pink-600 px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-pink-700 shadow-2xs"
                                >
                                  Select Image
                                </button>
                              </div>
                            )
                          )}

                          {/* Corner Resize Handle when Selected */}
                          {isSel && !isEditingText && (
                            <div
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                interactionRef.current = {
                                  mode: "resize",
                                  childId: child.id,
                                  startX: e.clientX,
                                  startY: e.clientY,
                                  origX: child.position.x,
                                  origY: child.position.y,
                                  origW: child.dimensions.width,
                                  origH: child.dimensions.height,
                                  startSnapshot: cloneDraft(draftRef.current),
                                  changed: false,
                                };
                              }}
                              className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-primary border-2 border-white shadow cursor-nwse-resize"
                              title="Drag to resize"
                            />
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar ONLY (No Left Sidebar) */}
          <aside className="w-80 bg-white border-l border-border flex flex-col overflow-y-auto divide-y divide-border text-xs">
            {/* Elements Layer List */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Elements inside Card ({draft.children.length})
                </span>
              </div>
              {draft.children.length === 0 ? (
                <p className="text-[11px] text-text-muted italic py-2">
                  No elements yet. Use the top Insert bar to add text, boxes, shapes, lines, or images.
                </p>
              ) : (
                <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                  {[...draft.children]
                    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0))
                    .map((ch, idx) => (
                      <div
                        key={ch.id}
                        onClick={() => {
                          if (editingTextChildId && editingTextChildId !== ch.id) {
                            commitInlineTextEditor(true);
                            setEditingTextChildId(null);
                          }
                          setSelectedChildId(ch.id);
                        }}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 cursor-pointer transition-colors ${
                          ch.id === selectedChildId
                            ? "border-primary bg-primary-light/70 text-primary-dark font-semibold"
                            : "border-border bg-surface-subtle hover:bg-surface-muted text-text-body"
                        }`}
                      >
                        <span className="truncate flex-1">{ch.name || `${ch.type} #${idx + 1}`}</span>
                        <div className="flex items-center gap-0.5 ml-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveChildLayer(ch.id, "up");
                            }}
                            className="p-1 text-text-muted hover:text-text-main"
                            title="Bring Forward"
                          >
                            <FiArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveChildLayer(ch.id, "down");
                            }}
                            className="p-1 text-text-muted hover:text-text-main"
                            title="Send Backward"
                          >
                            <FiArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const copy: TemplateComponentData = {
                                ...JSON.parse(JSON.stringify(ch)),
                                id: genChildId(),
                                name: `${ch.name || ch.type} Copy`,
                                position: { x: ch.position.x + 2, y: ch.position.y + 3 },
                                zIndex: draft.children.length,
                              };
                              applyDraftWithHistory((prev) => ({
                                ...prev,
                                children: [...prev.children, copy],
                              }));
                              setSelectedChildId(copy.id);
                            }}
                            className="p-1 text-text-muted hover:text-primary"
                            title="Duplicate"
                          >
                            <FiCopy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (editingTextChildId === ch.id) setEditingTextChildId(null);
                              applyDraftWithHistory((prev) => ({
                                ...prev,
                                children: prev.children.filter((item) => item.id !== ch.id),
                              }));
                              if (selectedChildId === ch.id) setSelectedChildId(null);
                            }}
                            className="p-1 text-text-muted hover:text-danger"
                            title="Remove"
                          >
                            <FiTrash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Active Element Inspector */}
            {activeChild ? (
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-text-main capitalize">
                    Edit {activeChild.type} Element
                  </span>
                  {activeChild.type === "text" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (editingTextChildId === activeChild.id) {
                          commitInlineTextEditor(true);
                          setEditingTextChildId(null);
                        } else {
                          setEditingTextChildId(activeChild.id);
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                        editingTextChildId === activeChild.id
                          ? "bg-primary text-white"
                          : "bg-primary-light text-primary-dark hover:bg-primary hover:text-white"
                      }`}
                    >
                      <FiEdit3 className="w-3 h-3" />
                      <span>{editingTextChildId === activeChild.id ? "Done Typing" : "Edit Text"}</span>
                    </button>
                  )}
                </div>

                <div>
                  <label className="text-[10px] text-text-muted block mb-0.5">Element Name</label>
                  <input
                    type="text"
                    value={activeChild.name || ""}
                    onChange={(e) => updateChild(activeChild.id, { name: e.target.value })}
                    className="w-full rounded-lg border border-border-strong px-2.5 py-1.5 text-text-main"
                  />
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  <div>
                    <label className="text-[10px] text-text-muted block">X mm</label>
                    <input
                      type="number"
                      step="0.5"
                      value={activeChild.position.x}
                      onChange={(e) =>
                        updateChild(activeChild.id, {
                          position: { ...activeChild.position, x: parseFloat(e.target.value) || 0 },
                        })
                      }
                      className="w-full rounded border border-border-strong px-1.5 py-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-text-muted block">Y mm</label>
                    <input
                      type="number"
                      step="0.5"
                      value={activeChild.position.y}
                      onChange={(e) =>
                        updateChild(activeChild.id, {
                          position: { ...activeChild.position, y: parseFloat(e.target.value) || 0 },
                        })
                      }
                      className="w-full rounded border border-border-strong px-1.5 py-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-text-muted block">W mm</label>
                    <input
                      type="number"
                      step="0.5"
                      value={activeChild.dimensions.width}
                      onChange={(e) =>
                        updateChild(activeChild.id, {
                          dimensions: {
                            ...activeChild.dimensions,
                            width: Math.max(2, parseFloat(e.target.value) || 10),
                          },
                        })
                      }
                      className="w-full rounded border border-border-strong px-1.5 py-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-text-muted block">H mm</label>
                    <input
                      type="number"
                      step="0.5"
                      value={activeChild.dimensions.height}
                      onChange={(e) =>
                        updateChild(activeChild.id, {
                          dimensions: {
                            ...activeChild.dimensions,
                            height: Math.max(1, parseFloat(e.target.value) || 6),
                          },
                        })
                      }
                      className="w-full rounded border border-border-strong px-1.5 py-1"
                    />
                  </div>
                </div>

                {/* Text Child Specific Options */}
                {activeChild.type === "text" && (
                  <div className="space-y-2.5 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-text-body font-medium">
                      <input
                        type="checkbox"
                        checked={activeChild.properties?.inheritParentStyle !== false}
                        onChange={(e) =>
                          updateChildProp(activeChild.id, "inheritParentStyle", e.target.checked)
                        }
                        className="rounded text-primary h-3.5 w-3.5"
                      />
                      <span>Inherit Parent Card Typography</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-text-body font-medium">
                      <input
                        type="checkbox"
                        checked={Boolean(activeChild.properties?.hasDottedLine)}
                        onChange={(e) =>
                          updateChildProp(activeChild.id, "hasDottedLine", e.target.checked)
                        }
                        className="rounded text-primary h-3.5 w-3.5"
                      />
                      <span>Show Dotted Bottom Line</span>
                    </label>
                    <div className="rounded-lg bg-surface-subtle border border-border p-2 text-[11px] text-text-muted leading-relaxed">
                      Tip: Double-click the text box on the card canvas, highlight any word or single letter, and use the top MS Word bar to mix colors, sizes, or styles.
                    </div>
                  </div>
                )}

                {/* Shape Child Controls */}
                {(activeChild.type === "rectangle" || activeChild.type === "circle") && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex items-center justify-between mb-0.5">
                          <label className="text-[10px] text-text-muted">Fill</label>
                          <button
                            type="button"
                            onClick={() => updateChildProp(activeChild.id, "backgroundColor", "transparent")}
                            className="text-[9px] text-primary hover:underline"
                          >
                            Transparent
                          </button>
                        </div>
                        <input
                          type="color"
                          value={
                            activeChild.properties?.backgroundColor &&
                            activeChild.properties.backgroundColor !== "transparent"
                              ? activeChild.properties.backgroundColor
                              : "#ffffff"
                          }
                          onChange={(e) =>
                            updateChildProp(activeChild.id, "backgroundColor", e.target.value)
                          }
                          className="h-7 w-full rounded border border-border-strong cursor-pointer bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-text-muted block mb-0.5">Border Color</label>
                        <input
                          type="color"
                          value={activeChild.properties?.borderColor || draft.borderColor}
                          onChange={(e) =>
                            updateChildProp(activeChild.id, "borderColor", e.target.value)
                          }
                          className="h-7 w-full rounded border border-border-strong cursor-pointer bg-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label className="text-[10px] text-text-muted block">Style</label>
                        <select
                          value={activeChild.properties?.borderStyle || "solid"}
                          onChange={(e) =>
                            updateChildProp(activeChild.id, "borderStyle", e.target.value)
                          }
                          className="w-full rounded border border-border-strong bg-white px-1 py-1 text-[11px]"
                        >
                          <option value="solid">Solid</option>
                          <option value="dashed">Dashed</option>
                          <option value="dotted">Dotted</option>
                          <option value="none">None</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-text-muted block">Width</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={activeChild.properties?.borderWidth ?? 0.5}
                          onChange={(e) =>
                            updateChildProp(
                              activeChild.id,
                              "borderWidth",
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="w-full rounded border border-border-strong px-1.5 py-1"
                        />
                      </div>
                      {activeChild.type === "rectangle" && (
                        <div>
                          <label className="text-[10px] text-text-muted block">Radius</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={activeChild.properties?.borderRadius ?? 1}
                            onChange={(e) =>
                              updateChildProp(
                                activeChild.id,
                                "borderRadius",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="w-full rounded border border-border-strong px-1.5 py-1"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Line Child Controls */}
                {activeChild.type === "line" && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <div>
                      <label className="text-[10px] text-text-muted block">Color</label>
                      <input
                        type="color"
                        value={activeChild.properties?.strokeColor || draft.borderColor}
                        onChange={(e) =>
                          updateChildProp(activeChild.id, "strokeColor", e.target.value)
                        }
                        className="h-7 w-full rounded border border-border-strong cursor-pointer bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-text-muted block">Thick</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        value={activeChild.properties?.strokeWidth ?? 0.5}
                        onChange={(e) =>
                          updateChildProp(
                            activeChild.id,
                            "strokeWidth",
                            parseFloat(e.target.value) || 0.5
                          )
                        }
                        className="w-full rounded border border-border-strong px-1.5 py-1"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-text-muted block">Style</label>
                      <select
                        value={activeChild.properties?.strokeStyle || "solid"}
                        onChange={(e) =>
                          updateChildProp(activeChild.id, "strokeStyle", e.target.value)
                        }
                        className="w-full rounded border border-border-strong bg-white px-1 py-1 text-[11px]"
                      >
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Image Child Controls */}
                {activeChild.type === "image" && (
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => triggerAssetPickForChild(activeChild.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary py-2 font-semibold text-white hover:bg-primary-hover shadow-2xs transition-colors"
                    >
                      <FiImage className="w-3.5 h-3.5" />
                      <span>
                        {activeChild.properties?.url || activeChild.asset?.secureUrl
                          ? "Change Image from Library"
                          : "Choose Image from Library"}
                      </span>
                    </button>
                    <div>
                      <label className="text-[10px] text-text-muted block mb-0.5">
                        Or Image URL
                      </label>
                      <input
                        type="text"
                        placeholder="https://..."
                        value={activeChild.properties?.url || activeChild.asset?.secureUrl || ""}
                        onChange={(e) => updateChildProp(activeChild.id, "url", e.target.value)}
                        className="w-full rounded border border-border-strong px-2 py-1 text-[11px]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-text-muted block">Fit</label>
                        <select
                          value={activeChild.properties?.fit || "contain"}
                          onChange={(e) => updateChildProp(activeChild.id, "fit", e.target.value)}
                          className="w-full rounded border border-border-strong bg-white px-1.5 py-1 text-[11px]"
                        >
                          <option value="contain">Contain</option>
                          <option value="cover">Cover</option>
                          <option value="fill">Stretch Fill</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-text-muted block">Opacity</label>
                        <input
                          type="number"
                          min={0.1}
                          max={1}
                          step={0.1}
                          value={activeChild.properties?.opacity ?? 1}
                          onChange={(e) =>
                            updateChildProp(
                              activeChild.id,
                              "opacity",
                              Math.min(1, Math.max(0.1, parseFloat(e.target.value) || 1))
                            )
                          }
                          className="w-full rounded border border-border-strong px-1.5 py-1"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 text-center text-text-muted text-[11px]">
                Select any element on the card canvas to inspect its position, size, or image/shape options.
              </div>
            )}

            {/* Parent Card Container Settings & 4-Side Padding */}
            <div className="p-4 space-y-3 bg-surface-subtle/40">
              <button
                type="button"
                onClick={() => setRightCardSectionOpen((v) => !v)}
                className="w-full flex items-center justify-between text-left"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                  Parent Card &amp; Padding
                </span>
                {rightCardSectionOpen ? (
                  <FiChevronDown className="w-3.5 h-3.5 text-text-muted" />
                ) : (
                  <FiChevronRight className="w-3.5 h-3.5 text-text-muted" />
                )}
              </button>

              {rightCardSectionOpen && (
                <div className="space-y-3 pt-1">
                  {/* Dimensions */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-text-muted block mb-0.5 text-[10px]">
                        Card Width (mm)
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={400}
                        value={draft.cardWidth}
                        onChange={(e) =>
                          applyDraftWithHistory((p) => ({
                            ...p,
                            cardWidth: Math.max(20, parseFloat(e.target.value) || 80),
                          }))
                        }
                        className="w-full rounded border border-border-strong bg-white px-2 py-1"
                      />
                    </div>
                    <div>
                      <label className="text-text-muted block mb-0.5 text-[10px]">
                        Card Height (mm)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={400}
                        value={draft.cardHeight}
                        onChange={(e) =>
                          applyDraftWithHistory((p) => ({
                            ...p,
                            cardHeight: Math.max(10, parseFloat(e.target.value) || 30),
                          }))
                        }
                        className="w-full rounded border border-border-strong bg-white px-2 py-1"
                      />
                    </div>
                  </div>

                  {/* 4-Side Card Padding */}
                  <div className="rounded-lg border border-border bg-white p-2.5 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      Card Padding (mm)
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { label: "Top", key: "paddingTop" },
                          { label: "Right", key: "paddingRight" },
                          { label: "Bottom", key: "paddingBottom" },
                          { label: "Left", key: "paddingLeft" },
                        ] as const
                      ).map((side) => (
                        <div key={side.key}>
                          <label className="text-[9px] text-text-muted block">{side.label}</label>
                          <input
                            type="number"
                            min={0}
                            max={40}
                            step={0.5}
                            value={draft[side.key]}
                            onChange={(e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              applyDraftWithHistory((p) => ({ ...p, [side.key]: val }));
                            }}
                            className="w-full rounded border border-border-strong px-1.5 py-1 text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Card Background & Border */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <label className="text-text-muted text-[10px]">Card Fill</label>
                        <button
                          type="button"
                          onClick={() =>
                            applyDraftWithHistory((p) => ({ ...p, backgroundColor: "transparent" }))
                          }
                          className="text-[9px] text-primary hover:underline"
                        >
                          Transparent
                        </button>
                      </div>
                      <input
                        type="color"
                        value={
                          draft.backgroundColor === "transparent" ? "#ffffff" : draft.backgroundColor
                        }
                        onChange={(e) =>
                          applyDraftWithHistory((p) => ({ ...p, backgroundColor: e.target.value }))
                        }
                        className="h-7 w-full rounded border border-border-strong bg-white cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="text-text-muted block mb-0.5 text-[10px]">
                        Border Color
                      </label>
                      <input
                        type="color"
                        value={draft.borderColor}
                        onChange={(e) =>
                          applyDraftWithHistory((p) => ({ ...p, borderColor: e.target.value }))
                        }
                        className="h-7 w-full rounded border border-border-strong bg-white cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="text-text-muted block mb-0.5 text-[10px]">Style</label>
                      <select
                        value={draft.borderStyle}
                        onChange={(e) =>
                          applyDraftWithHistory((p) => ({
                            ...p,
                            borderStyle: e.target.value as any,
                          }))
                        }
                        className="w-full rounded border border-border-strong bg-white px-1 py-1 text-[11px]"
                      >
                        <option value="solid">Solid</option>
                        <option value="dashed">Dashed</option>
                        <option value="dotted">Dotted</option>
                        <option value="none">None</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-text-muted block mb-0.5 text-[10px]">Width</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={draft.borderWidth}
                        onChange={(e) =>
                          applyDraftWithHistory((p) => ({
                            ...p,
                            borderWidth: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-border-strong bg-white px-1.5 py-1"
                      />
                    </div>
                    <div>
                      <label className="text-text-muted block mb-0.5 text-[10px]">Radius</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={draft.borderRadius}
                        onChange={(e) =>
                          applyDraftWithHistory((p) => ({
                            ...p,
                            borderRadius: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-border-strong bg-white px-1.5 py-1"
                      />
                    </div>
                  </div>

                  {/* Left Accent Bar */}
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <label className="text-text-muted text-[10px]">Left Accent Bar</label>
                      {draft.accentColor && (
                        <button
                          type="button"
                          onClick={() => applyDraftWithHistory((p) => ({ ...p, accentColor: "" }))}
                          className="text-[9px] text-danger hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="color"
                      value={draft.accentColor || "#2563eb"}
                      onChange={(e) =>
                        applyDraftWithHistory((p) => ({ ...p, accentColor: e.target.value }))
                      }
                      className="h-6 w-full rounded border border-border-strong bg-white cursor-pointer"
                    />
                  </div>

                  {/* Optional Banner Header */}
                  <div className="pt-2 border-t border-border space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
                      Optional Banner Title
                    </label>
                    <input
                      type="text"
                      value={draft.headerText}
                      onChange={(e) =>
                        applyDraftWithHistory((p) => ({ ...p, headerText: e.target.value }))
                      }
                      placeholder="Leave blank for no banner..."
                      className="w-full rounded border border-border-strong bg-white px-2 py-1"
                    />
                    {draft.headerText && (
                      <div className="grid grid-cols-3 gap-1.5">
                        <div>
                          <label className="text-[10px] text-text-muted block">Banner Bg</label>
                          <input
                            type="color"
                            value={draft.headerBg}
                            onChange={(e) =>
                              applyDraftWithHistory((p) => ({ ...p, headerBg: e.target.value }))
                            }
                            className="h-6 w-full rounded border border-border-strong cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-text-muted block">Text</label>
                          <input
                            type="color"
                            value={draft.headerColor}
                            onChange={(e) =>
                              applyDraftWithHistory((p) => ({ ...p, headerColor: e.target.value }))
                            }
                            className="h-6 w-full rounded border border-border-strong cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-text-muted block">Size px</label>
                          <input
                            type="number"
                            min={7}
                            max={20}
                            value={draft.headerFontSize}
                            onChange={(e) =>
                              applyDraftWithHistory((p) => ({
                                ...p,
                                headerFontSize: parseInt(e.target.value, 10) || 10,
                              }))
                            }
                            className="w-full rounded border border-border-strong bg-white px-1.5 py-0.5"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
