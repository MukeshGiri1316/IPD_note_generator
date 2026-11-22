import { create } from "zustand";
import { TemplateComponentData, TemplatePageData } from "@/types/template-builder";

export interface TemplateBuilderState {
  // Template metadata
  templateId: string;
  name: string;
  description: string;
  category: string;
  status: string;
  currentVersion: number;

  // Pages & components
  pages: TemplatePageData[];
  currentPageIndex: number;
  selectedComponentId: string | null;

  // Viewport & Tools
  zoom: number; // 0.5 to 1.5
  gridSnap: boolean;
  gridSizeMm: number; // default 5mm

  // Save & Autosave status
  saveStatus: "saved" | "saving" | "unsaved" | "error";
  lastSavedAt: Date | null;
  errorMessage: string | null;

  // History for Undo / Redo
  history: TemplatePageData[][];
  future: TemplatePageData[][];

  // Modals
  isAssetPickerOpen: boolean;
  assetPickerCallback: ((asset: { id: string; secureUrl: string; name: string }) => void) | null;
  isPreviewOpen: boolean;

  // Actions
  initTemplate: (template: any) => void;
  setTemplateMeta: (meta: { name?: string; description?: string; category?: string; status?: string }) => void;
  setCurrentPageIndex: (index: number) => void;
  addPage: () => void;
  removePage: (index: number) => void;
  selectComponent: (id: string | null) => void;
  addComponent: (type: string, initialProps?: Partial<TemplateComponentData>) => void;
  updateComponent: (id: string, updates: Partial<TemplateComponentData>, recordHistory?: boolean) => void;
  deleteComponent: (id: string) => void;
  duplicateComponent: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  setZoom: (zoom: number) => void;
  setGridSnap: (snap: boolean) => void;
  undo: () => void;
  redo: () => void;
  setSaveStatus: (status: "saved" | "saving" | "unsaved" | "error", errorMsg?: string | null) => void;
  openAssetPicker: (callback: (asset: { id: string; secureUrl: string; name: string }) => void) => void;
  closeAssetPicker: () => void;
  setIsPreviewOpen: (open: boolean) => void;
}

const MAX_HISTORY = 30;

function deepClonePages(pages: TemplatePageData[]): TemplatePageData[] {
  return JSON.parse(JSON.stringify(pages));
}

export const useTemplateBuilderStore = create<TemplateBuilderState>((set, get) => ({
  templateId: "",
  name: "Untitled Template",
  description: "",
  category: "GENERAL",
  status: "DRAFT",
  currentVersion: 1,

  pages: [
    {
      pageNumber: 1,
      width: 210,
      height: 297,
      background: "#ffffff",
      components: [],
    },
  ],
  currentPageIndex: 0,
  selectedComponentId: null,

  zoom: 1,
  gridSnap: true,
  gridSizeMm: 5,

  saveStatus: "saved",
  lastSavedAt: null,
  errorMessage: null,

  history: [],
  future: [],

  isAssetPickerOpen: false,
  assetPickerCallback: null,
  isPreviewOpen: false,

  initTemplate: (template) => {
    const rawPages = template.pages && template.pages.length > 0 ? template.pages : [
      {
        pageNumber: 1,
        width: 210,
        height: 297,
        background: "#ffffff",
        components: [],
      },
    ];

    const formattedPages: TemplatePageData[] = rawPages.map((p: any, idx: number) => ({
      id: p.id,
      pageNumber: p.pageNumber || idx + 1,
      width: p.width || 210,
      height: p.height || 297,
      background: p.background || "#ffffff",
      metadata: p.metadata,
      components: (p.components || []).map((c: any, cIdx: number) => ({
        id: c.id || `comp-${Date.now()}-${cIdx}`,
        pageId: p.id,
        type: c.type || "text",
        name: c.name || undefined,
        position: c.position || { x: 10, y: 10 },
        dimensions: c.dimensions || { width: 50, height: 20 },
        properties: c.properties || {},
        dataBinding: c.dataBinding || undefined,
        assetId: c.assetId || undefined,
        asset: c.asset || undefined,
        zIndex: c.zIndex ?? cIdx,
      })),
    }));

    set({
      templateId: template.id || "",
      name: template.name || "Untitled Template",
      description: template.description || "",
      category: template.category || "GENERAL",
      status: template.status || "DRAFT",
      currentVersion: template.currentVersion || 1,
      pages: formattedPages,
      currentPageIndex: 0,
      selectedComponentId: null,
      history: [],
      future: [],
      saveStatus: "saved",
      lastSavedAt: new Date(),
    });
  },

  setTemplateMeta: (meta) => {
    set((state) => ({
      ...state,
      ...meta,
      saveStatus: "unsaved",
    }));
  },

  setCurrentPageIndex: (index) => {
    const { pages } = get();
    if (index >= 0 && index < pages.length) {
      set({ currentPageIndex: index, selectedComponentId: null });
    }
  },

  addPage: () => {
    const { pages, history } = get();
    const newPageNumber = pages.length + 1;
    const newPage: TemplatePageData = {
      pageNumber: newPageNumber,
      width: 210,
      height: 297,
      background: "#ffffff",
      components: [],
    };

    const nextPages = [...pages, newPage];

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      currentPageIndex: pages.length,
      selectedComponentId: null,
      saveStatus: "unsaved",
    });
  },

  removePage: (index) => {
    const { pages, history } = get();
    if (pages.length <= 1) return; // Keep at least one page

    const nextPages = pages
      .filter((_, idx) => idx !== index)
      .map((p, idx) => ({ ...p, pageNumber: idx + 1 }));

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      currentPageIndex: Math.min(index, nextPages.length - 1),
      selectedComponentId: null,
      saveStatus: "unsaved",
    });
  },

  selectComponent: (id) => {
    set({ selectedComponentId: id });
  },

  addComponent: (type, initialProps) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const id = `comp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const maxZ = page.components.reduce((max: number, c: TemplateComponentData) => Math.max(max, c.zIndex), 0);

    let defaultDimensions = { width: 60, height: 20 };
    let defaultProperties: Record<string, any> = {};

    switch (type) {
      case "text":
        defaultDimensions = { width: 80, height: 15 };
        defaultProperties = {
          content: "Enter text here...",
          fontFamily: "Inter, sans-serif",
          fontSize: 14,
          fontWeight: "normal",
          color: "#1e293b",
          align: "left",
        };
        break;
      case "image":
        defaultDimensions = { width: 50, height: 50 };
        defaultProperties = {
          url: "",
          fit: "contain",
          opacity: 1,
        };
        break;
      case "signature":
        defaultDimensions = { width: 50, height: 25 };
        defaultProperties = {
          label: "Doctor Signature",
          showLabel: true,
          fontFamily: "Inter, sans-serif",
          fontSize: 12,
          color: "#475569",
        };
        break;
      case "line":
        defaultDimensions = { width: 80, height: 2 };
        defaultProperties = {
          strokeColor: "#94a3b8",
          strokeWidth: 1,
          strokeStyle: "solid",
        };
        break;
      case "rectangle":
        defaultDimensions = { width: 60, height: 40 };
        defaultProperties = {
          backgroundColor: "#f8fafc",
          borderColor: "#cbd5e1",
          borderWidth: 1,
          borderRadius: 0,
        };
        break;
      case "circle":
        defaultDimensions = { width: 40, height: 40 };
        defaultProperties = {
          backgroundColor: "#f1f5f9",
          borderColor: "#94a3b8",
          borderWidth: 1,
        };
        break;
      case "table":
        defaultDimensions = { width: 180, height: 40 };
        defaultProperties = {
          showHeader: true,
          headers: ["Item / Description", "Dosage / Value", "Remarks"],
          rows: [
            [
              { type: "text", content: "Sample Item 1", align: "left" },
              { type: "text", content: "1 Tab - BD", align: "center" },
              { type: "text", content: "After meals", align: "left" },
            ],
            [
              { type: "text", content: "Sample Item 2", align: "left" },
              { type: "text", content: "5 ml - TDS", align: "center" },
              { type: "text", content: "SOS", align: "left" },
            ],
          ],
          borderColor: "#94a3b8",
          borderWidth: 0.5,
          borderStyle: "solid",
          borderRadius: 2,
          cellPadding: 2,
          headerBg: "#f1f5f9",
          headerColor: "#0f172a",
          fontSize: 10,
        };
        break;
    }

    const newComponent: TemplateComponentData = {
      id,
      pageId: page.id || `page-${currentPageIndex + 1}`,
      type: type as any,
      name: `${type.charAt(0).toUpperCase() + type.slice(1)} ${page.components.length + 1}`,
      position: { x: 20, y: 30 + (page.components.length % 8) * 10 },
      dimensions: defaultDimensions,
      properties: defaultProperties,
      zIndex: maxZ + 1,
      ...initialProps,
    };

    const nextPages = deepClonePages(pages);
    nextPages[currentPageIndex].components.push(newComponent);

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentId: id,
      saveStatus: "unsaved",
    });
  },

  updateComponent: (id, updates, recordHistory = true) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const compIndex = page.components.findIndex((c: TemplateComponentData) => c.id === id);
    if (compIndex === -1) return;

    const nextPages = deepClonePages(pages);
    const current = nextPages[currentPageIndex].components[compIndex];

    nextPages[currentPageIndex].components[compIndex] = {
      ...current,
      ...updates,
      properties: {
        ...current.properties,
        ...(updates.properties || {}),
      },
      position: {
        ...current.position,
        ...(updates.position || {}),
      },
      dimensions: {
        ...current.dimensions,
        ...(updates.dimensions || {}),
      },
      dataBinding: updates.dataBinding !== undefined ? updates.dataBinding : current.dataBinding,
    };

    if (recordHistory) {
      set({
        history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
        future: [],
        pages: nextPages,
        saveStatus: "unsaved",
      });
    } else {
      set({
        pages: nextPages,
        saveStatus: "unsaved",
      });
    }
  },

  deleteComponent: (id) => {
    const { pages, currentPageIndex, history, selectedComponentId } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const nextPages = deepClonePages(pages);
    nextPages[currentPageIndex].components = nextPages[currentPageIndex].components.filter((c: TemplateComponentData) => c.id !== id);

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentId: selectedComponentId === id ? null : selectedComponentId,
      saveStatus: "unsaved",
    });
  },

  duplicateComponent: (id) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const comp = page.components.find((c: TemplateComponentData) => c.id === id);
    if (!comp) return;

    const newId = `comp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const duplicated: TemplateComponentData = {
      ...JSON.parse(JSON.stringify(comp)),
      id: newId,
      name: `${comp.name || comp.type} (Copy)`,
      position: {
        x: comp.position.x + 5,
        y: comp.position.y + 5,
      },
      zIndex: comp.zIndex + 1,
    };

    const nextPages = deepClonePages(pages);
    nextPages[currentPageIndex].components.push(duplicated);

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentId: newId,
      saveStatus: "unsaved",
    });
  },

  bringForward: (id) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const nextPages = deepClonePages(pages);
    const components = nextPages[currentPageIndex].components;
    const comp = components.find((c: TemplateComponentData) => c.id === id);
    if (!comp) return;

    comp.zIndex += 1;

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      saveStatus: "unsaved",
    });
  },

  sendBackward: (id) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const nextPages = deepClonePages(pages);
    const components = nextPages[currentPageIndex].components;
    const comp = components.find((c: TemplateComponentData) => c.id === id);
    if (!comp || comp.zIndex <= 0) return;

    comp.zIndex = Math.max(0, comp.zIndex - 1);

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      saveStatus: "unsaved",
    });
  },

  setZoom: (zoom) => {
    set({ zoom: Math.max(0.4, Math.min(1.6, zoom)) });
  },

  setGridSnap: (snap) => {
    set({ gridSnap: snap });
  },

  undo: () => {
    const { history, future, pages } = get();
    if (history.length === 0) return;

    const previous = history[history.length - 1];
    const newHistory = history.slice(0, -1);

    set({
      history: newHistory,
      future: [deepClonePages(pages), ...future],
      pages: deepClonePages(previous),
      selectedComponentId: null,
      saveStatus: "unsaved",
    });
  },

  redo: () => {
    const { history, future, pages } = get();
    if (future.length === 0) return;

    const next = future[0];
    const newFuture = future.slice(1);

    set({
      history: [...history, deepClonePages(pages)],
      future: newFuture,
      pages: deepClonePages(next),
      selectedComponentId: null,
      saveStatus: "unsaved",
    });
  },

  setSaveStatus: (status, errorMsg = null) => {
    set({
      saveStatus: status,
      lastSavedAt: status === "saved" ? new Date() : get().lastSavedAt,
      errorMessage: errorMsg,
    });
  },

  openAssetPicker: (callback) => {
    set({
      isAssetPickerOpen: true,
      assetPickerCallback: callback,
    });
  },

  closeAssetPicker: () => {
    set({
      isAssetPickerOpen: false,
      assetPickerCallback: null,
    });
  },

  setIsPreviewOpen: (open) => {
    set({ isPreviewOpen: open });
  },
}));
