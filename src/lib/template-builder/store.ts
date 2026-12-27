import { create } from "zustand";
import { DynamicTokenDTO, TemplateComponentData, TemplatePageData, TemplatePlaceholder } from "@/types/template-builder";
import type { RunStyleState } from "@/lib/template-builder/rich-text";

export interface TemplateBuilderState {
  // Template metadata
  templateId: string;
  name: string;
  description: string;
  category: string;
  status: string;
  currentVersion: number;
  placeholders: TemplatePlaceholder[];
  availableTokens: DynamicTokenDTO[];
  tokensLoading: boolean;

  // Pages & components
  pages: TemplatePageData[];
  currentPageIndex: number;
  selectedComponentId: string | null;
  selectedComponentIds: string[];
  editingGroupChildId: string | null;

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

  // Modals & Right Panel UI
  isAssetPickerOpen: boolean;
  assetPickerCallback: ((asset: { id: string; secureUrl: string; name: string }) => void) | null;
  isPreviewOpen: boolean;
  isPlaceholderModalOpen: boolean;
  isSaveComponentModalOpen: boolean;
  isPageSettingsOpen: boolean;
  isCardBoxModalOpen: boolean;
  isInspectorOpen: boolean;
  inlineEditingTextId: string | null;
  activeCaretStyle: Partial<RunStyleState> | null;

  // Actions
  initTemplate: (template: any) => void;
  setTemplateMeta: (meta: { name?: string; description?: string; category?: string; status?: string; currentVersion?: number }) => void;
  setAvailableTokens: (tokens: DynamicTokenDTO[]) => void;
  fetchAvailableTokens: (templateId?: string) => Promise<void>;
  addPlaceholder: (placeholder: TemplatePlaceholder) => void;
  updatePlaceholder: (key: string, updates: Partial<TemplatePlaceholder>) => void;
  deletePlaceholder: (key: string) => void;
  setCurrentPageIndex: (index: number) => void;
  updateCurrentPageSettings: (
    updates: {
      width?: number;
      height?: number;
      background?: string;
      metadata?: Record<string, any>;
    },
    applyToAllPages?: boolean
  ) => void;
  addPage: () => void;
  removePage: (index: number) => void;
  selectComponent: (id: string | null, openInspector?: boolean) => void;
  setIsInspectorOpen: (open: boolean) => void;
  toggleSelectComponent: (id: string) => void;
  selectMultipleComponents: (ids: string[]) => void;
  setEditingGroupChildId: (childId: string | null) => void;
  addComponent: (type: string, initialProps?: Partial<TemplateComponentData>) => void;
  addCompositeComponent: (componentData: Partial<TemplateComponentData> | Partial<TemplateComponentData>[]) => void;
  updateComponent: (id: string, updates: Partial<TemplateComponentData>, recordHistory?: boolean) => void;
  updateGroupChild: (groupId: string, childId: string, updates: Partial<TemplateComponentData>, recordHistory?: boolean) => void;
  deleteComponent: (id: string) => void;
  deleteSelectedComponents: () => void;
  duplicateComponent: (id: string) => void;
  groupSelectedComponents: (groupName?: string) => void;
  ungroupComponent: (groupId: string) => void;
  alignSelectedComponents: (alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  setZoom: (zoom: number) => void;
  setGridSnap: (snap: boolean) => void;
  setGridSizeMm: (sizeMm: number) => void;
  undo: () => void;
  redo: () => void;
  setSaveStatus: (status: "saved" | "saving" | "unsaved" | "error", errorMsg?: string | null) => void;
  openAssetPicker: (callback: (asset: { id: string; secureUrl: string; name: string }) => void) => void;
  closeAssetPicker: () => void;
  setIsPreviewOpen: (open: boolean) => void;
  setIsPlaceholderModalOpen: (open: boolean) => void;
  setIsSaveComponentModalOpen: (open: boolean) => void;
  setIsPageSettingsOpen: (open: boolean) => void;
  setIsCardBoxModalOpen: (open: boolean) => void;
  setInlineEditingTextId: (id: string | null) => void;
  setActiveCaretStyle: (style: Partial<RunStyleState> | null) => void;
}

const MAX_HISTORY = 30;

function deepClonePages(pages: TemplatePageData[]): TemplatePageData[] {
  return JSON.parse(JSON.stringify(pages));
}

function generateCompId(): string {
  return `comp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
}

function cloneComponentWithFreshIds(comp: Partial<TemplateComponentData>, pageId?: string): TemplateComponentData {
  const cloned = JSON.parse(JSON.stringify(comp));
  const newId = generateCompId();
  if ((cloned.type === "group" || cloned.type === "card") && Array.isArray(cloned.properties?.children)) {
    cloned.properties.children = cloned.properties.children.map((child: Partial<TemplateComponentData>) =>
      cloneComponentWithFreshIds(child, pageId)
    );
  }
  return {
    ...cloned,
    id: newId,
    pageId: pageId || cloned.pageId,
    type: (cloned.type || "rectangle") as any,
    name: cloned.name || "Component",
    position: cloned.position || { x: 10, y: 20 },
    dimensions: cloned.dimensions || { width: 50, height: 20 },
    properties: cloned.properties || {},
    zIndex: cloned.zIndex ?? 0,
  };
}

export const useTemplateBuilderStore = create<TemplateBuilderState>((set, get) => ({
  templateId: "",
  name: "Untitled Template",
  description: "",
  category: "GENERAL",
  status: "DRAFT",
  currentVersion: 1,
  placeholders: [],
  availableTokens: [],
  tokensLoading: false,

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
  selectedComponentIds: [],
  editingGroupChildId: null,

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
  isPlaceholderModalOpen: false,
  isSaveComponentModalOpen: false,
  isPageSettingsOpen: false,
  isCardBoxModalOpen: false,
  isInspectorOpen: false,
  inlineEditingTextId: null,
  activeCaretStyle: null,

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

    let parsedPlaceholders: TemplatePlaceholder[] = [];
    if (Array.isArray(template.placeholders)) {
      parsedPlaceholders = template.placeholders;
    } else if (template.placeholders && typeof template.placeholders === "object") {
      parsedPlaceholders = Object.entries(template.placeholders).map(([key, val]: [string, any]) => ({
        key,
        label: typeof val === "string" ? val : val?.label || key,
        fallback: typeof val === "object" ? val?.fallback || "" : "",
        category: typeof val === "object" ? val?.category || "Custom" : "Custom",
        type: typeof val === "object" ? val?.type || "text" : "text",
      }));
    }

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
      placeholders: parsedPlaceholders,
      pages: formattedPages,
      currentPageIndex: 0,
      selectedComponentId: null,
      selectedComponentIds: [],
      editingGroupChildId: null,
      history: [],
      future: [],
      saveStatus: "saved",
      lastSavedAt: new Date(),
    });
  },

  setAvailableTokens: (tokens) => set({ availableTokens: tokens }),

  fetchAvailableTokens: async (overrideTemplateId) => {
    const targetId = overrideTemplateId || get().templateId;
    if (!targetId) return;
    set({ tokensLoading: true });
    try {
      const res = await fetch(
        `/api/admin/tokens?templateId=${encodeURIComponent(targetId)}&includeGlobal=true&all=true`
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.tokens)) {
          set({ availableTokens: data.tokens });
        }
      }
    } catch {
      // Keep fallback placeholders/SUPPORTED_DATA_FIELDS silently
    } finally {
      set({ tokensLoading: false });
    }
  },

  addPlaceholder: (placeholder) => {
    const { placeholders } = get();
    const existingIdx = placeholders.findIndex((p) => p.key === placeholder.key);
    let nextPlaceholders: TemplatePlaceholder[];
    if (existingIdx >= 0) {
      nextPlaceholders = [...placeholders];
      nextPlaceholders[existingIdx] = { ...nextPlaceholders[existingIdx], ...placeholder };
    } else {
      nextPlaceholders = [...placeholders, placeholder];
    }
    set({ placeholders: nextPlaceholders, saveStatus: "unsaved" });
  },

  updatePlaceholder: (key, updates) => {
    const { placeholders } = get();
    const nextPlaceholders = placeholders.map((p) => (p.key === key ? { ...p, ...updates } : p));
    set({ placeholders: nextPlaceholders, saveStatus: "unsaved" });
  },

  deletePlaceholder: (key) => {
    const { placeholders } = get();
    set({ placeholders: placeholders.filter((p) => p.key !== key), saveStatus: "unsaved" });
  },

  setIsPlaceholderModalOpen: (open) => set({ isPlaceholderModalOpen: open }),
  setIsSaveComponentModalOpen: (open) => set({ isSaveComponentModalOpen: open }),
  setIsPageSettingsOpen: (open) => set({ isPageSettingsOpen: open }),
  setIsCardBoxModalOpen: (open) => set({ isCardBoxModalOpen: open }),
  setIsInspectorOpen: (open) => set({ isInspectorOpen: open }),
  setInlineEditingTextId: (id) => set({ inlineEditingTextId: id, ...(id ? {} : { activeCaretStyle: null }) }),
  setActiveCaretStyle: (style) => set({ activeCaretStyle: style }),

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
      set({
        currentPageIndex: index,
        selectedComponentId: null,
        selectedComponentIds: [],
        editingGroupChildId: null,
      });
    }
  },

  updateCurrentPageSettings: (updates, applyToAllPages = false) => {
    const { pages, currentPageIndex, history } = get();
    const currentPage = pages[currentPageIndex];
    if (!currentPage) return;

    const nextPages = deepClonePages(pages);
    const applyToIndex = (idx: number) => {
      const target = nextPages[idx];
      if (!target) return;
      if (updates.width !== undefined) target.width = Math.max(50, Math.min(600, updates.width));
      if (updates.height !== undefined) target.height = Math.max(50, Math.min(800, updates.height));
      if (updates.background !== undefined) target.background = updates.background;
      if (updates.metadata !== undefined) {
        target.metadata = {
          ...(target.metadata || {}),
          ...updates.metadata,
        };
      }
    };

    if (applyToAllPages) {
      for (let i = 0; i < nextPages.length; i++) {
        applyToIndex(i);
      }
    } else {
      applyToIndex(currentPageIndex);
    }

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      saveStatus: "unsaved",
    });
  },

  addPage: () => {
    const { pages, currentPageIndex, history } = get();
    const activePage = pages[currentPageIndex];
    const newPageNumber = pages.length + 1;
    const newPage: TemplatePageData = {
      pageNumber: newPageNumber,
      width: activePage?.width || 210,
      height: activePage?.height || 297,
      background: activePage?.background || "#ffffff",
      metadata: activePage?.metadata ? JSON.parse(JSON.stringify(activePage.metadata)) : undefined,
      components: [],
    };

    const nextPages = [...pages, newPage];

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      currentPageIndex: pages.length,
      selectedComponentId: null,
      selectedComponentIds: [],
      editingGroupChildId: null,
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
      selectedComponentIds: [],
      editingGroupChildId: null,
      saveStatus: "unsaved",
    });
  },

  selectComponent: (id, openInspector) => {
    set({
      selectedComponentId: id,
      selectedComponentIds: id ? [id] : [],
      editingGroupChildId: null,
      isInspectorOpen: id ? (openInspector !== undefined ? openInspector : true) : false,
    });
  },

  toggleSelectComponent: (id) => {
    const { selectedComponentIds } = get();
    const exists = selectedComponentIds.includes(id);
    const nextIds = exists
      ? selectedComponentIds.filter((item) => item !== id)
      : [...selectedComponentIds, id];

    set({
      selectedComponentIds: nextIds,
      selectedComponentId: nextIds.length === 1 ? nextIds[0] : nextIds[nextIds.length - 1] || null,
      editingGroupChildId: null,
    });
  },

  selectMultipleComponents: (ids) => {
    const unique = Array.from(new Set(ids));
    set({
      selectedComponentIds: unique,
      selectedComponentId: unique.length === 1 ? unique[0] : unique[0] || null,
      editingGroupChildId: null,
    });
  },

  setEditingGroupChildId: (childId) => {
    set({ editingGroupChildId: childId });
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
          backgroundColor: "transparent",
          borderColor: "#cbd5e1",
          borderWidth: 1,
          borderRadius: 0,
        };
        break;
      case "circle":
        defaultDimensions = { width: 40, height: 40 };
        defaultProperties = {
          backgroundColor: "transparent",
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
          backgroundColor: "transparent",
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
      case "checkbox":
        defaultDimensions = { width: 55, height: 8 };
        defaultProperties = {
          label: "Checkbox Item",
          checked: false,
          boxStyle: "square",
          fontSize: 9.5,
          color: "#1e293b",
          backgroundColor: "transparent",
        };
        break;
      case "ruled-lines":
        defaultDimensions = { width: 190, height: 28 };
        defaultProperties = {
          title: "Chief Complaints:",
          lineCount: 4,
          lineSpacing: 6,
          lineStyle: "dotted",
          lineColor: "#64748b",
          lineWidth: 0.4,
          titleFontSize: 9.5,
          content: "",
          backgroundColor: "transparent",
        };
        break;
      case "card":
        defaultDimensions = { width: 185, height: 38 };
        defaultProperties = {
          backgroundColor: "transparent",
          showBorder: true,
          borderColor: "#cbd5e1",
          borderWidth: 0.5,
          borderStyle: "solid",
          borderRadius: 2,
          paddingTop: 2,
          paddingRight: 2,
          paddingBottom: 2,
          paddingLeft: 2,
          defaultColor: "#0f172a",
          defaultFontSize: 10,
          defaultFontFamily: "Inter, sans-serif",
          children: [],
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
      selectedComponentIds: [id],
      editingGroupChildId: null,
      saveStatus: "unsaved",
    });
  },

  addCompositeComponent: (componentData) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const maxZ = page.components.reduce((max: number, c: TemplateComponentData) => Math.max(max, c.zIndex), 0);
    const pageId = page.id || `page-${currentPageIndex + 1}`;
    const nextPages = deepClonePages(pages);

    // Handle array of components by packaging into a group if >1, or single item
    if (Array.isArray(componentData)) {
      if (componentData.length === 0) return;
      if (componentData.length === 1) {
        const compToAdd = cloneComponentWithFreshIds(componentData[0], pageId);
        compToAdd.zIndex = maxZ + 1;
        nextPages[currentPageIndex].components.push(compToAdd);
        set({
          history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
          future: [],
          pages: nextPages,
          selectedComponentId: compToAdd.id,
          selectedComponentIds: [compToAdd.id],
          editingGroupChildId: null,
          saveStatus: "unsaved",
        });
        return;
      }

      const items = componentData.map((c, idx) => {
        const cloned = cloneComponentWithFreshIds(c, pageId);
        cloned.zIndex = idx;
        return cloned;
      });
      const minX = Math.min(...items.map((c) => c.position.x));
      const minY = Math.min(...items.map((c) => c.position.y));
      const maxX = Math.max(...items.map((c) => c.position.x + c.dimensions.width));
      const maxY = Math.max(...items.map((c) => c.position.y + c.dimensions.height));

      const groupComp: TemplateComponentData = {
        id: generateCompId(),
        pageId,
        type: "group",
        name: "Grouped Component",
        position: { x: 10, y: 25 + (page.components.length % 5) * 10 },
        dimensions: {
          width: Math.max(10, Math.round((maxX - minX) * 10) / 10),
          height: Math.max(10, Math.round((maxY - minY) * 10) / 10),
        },
        properties: {
          children: items.map((c) => ({
            ...c,
            position: {
              x: Math.round((c.position.x - minX) * 10) / 10,
              y: Math.round((c.position.y - minY) * 10) / 10,
            },
          })),
        },
        zIndex: maxZ + 1,
      };
      nextPages[currentPageIndex].components.push(groupComp);
      set({
        history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
        future: [],
        pages: nextPages,
        selectedComponentId: groupComp.id,
        selectedComponentIds: [groupComp.id],
        editingGroupChildId: null,
        saveStatus: "unsaved",
      });
      return;
    }

    const compToAdd = cloneComponentWithFreshIds(componentData, pageId);
    compToAdd.position = componentData.position
      ? { ...componentData.position }
      : { x: 10, y: 30 + (page.components.length % 6) * 12 };
    compToAdd.zIndex = maxZ + 1;

    nextPages[currentPageIndex].components.push(compToAdd);

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentId: compToAdd.id,
      selectedComponentIds: [compToAdd.id],
      editingGroupChildId: null,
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

  updateGroupChild: (groupId, childId, updates, recordHistory = true) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const groupIndex = page.components.findIndex((c: TemplateComponentData) => c.id === groupId);
    if (groupIndex === -1) return;

    const nextPages = deepClonePages(pages);
    const group = nextPages[currentPageIndex].components[groupIndex];
    const children: TemplateComponentData[] = Array.isArray(group.properties?.children)
      ? group.properties.children
      : [];

    const childIdx = children.findIndex((c) => c.id === childId);
    if (childIdx === -1) return;

    const curChild = children[childIdx];
    children[childIdx] = {
      ...curChild,
      ...updates,
      properties: {
        ...(curChild.properties || {}),
        ...(updates.properties || {}),
      },
      position: {
        ...(curChild.position || { x: 0, y: 0 }),
        ...(updates.position || {}),
      },
      dimensions: {
        ...(curChild.dimensions || { width: 10, height: 10 }),
        ...(updates.dimensions || {}),
      },
      dataBinding: updates.dataBinding !== undefined ? updates.dataBinding : curChild.dataBinding,
    };

    group.properties = {
      ...group.properties,
      children,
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
    const { pages, currentPageIndex, history, selectedComponentId, selectedComponentIds } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const nextPages = deepClonePages(pages);
    nextPages[currentPageIndex].components = nextPages[currentPageIndex].components.filter((c: TemplateComponentData) => c.id !== id);

    const remainingIds = selectedComponentIds.filter((sId) => sId !== id);
    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentIds: remainingIds,
      selectedComponentId: selectedComponentId === id ? (remainingIds[0] || null) : selectedComponentId,
      editingGroupChildId: null,
      saveStatus: "unsaved",
    });
  },

  deleteSelectedComponents: () => {
    const { pages, currentPageIndex, history, selectedComponentIds, selectedComponentId } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const idsToDelete = selectedComponentIds.length > 0
      ? selectedComponentIds
      : selectedComponentId
      ? [selectedComponentId]
      : [];
    if (idsToDelete.length === 0) return;

    const nextPages = deepClonePages(pages);
    nextPages[currentPageIndex].components = nextPages[currentPageIndex].components.filter(
      (c: TemplateComponentData) => !idsToDelete.includes(c.id)
    );

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentId: null,
      selectedComponentIds: [],
      editingGroupChildId: null,
      saveStatus: "unsaved",
    });
  },

  duplicateComponent: (id) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const comp = page.components.find((c: TemplateComponentData) => c.id === id);
    if (!comp) return;

    const duplicated = cloneComponentWithFreshIds(comp, page.id);
    duplicated.name = `${comp.name || comp.type} (Copy)`;
    duplicated.position = {
      x: Math.round((comp.position.x + 5) * 10) / 10,
      y: Math.round((comp.position.y + 5) * 10) / 10,
    };
    duplicated.zIndex = comp.zIndex + 1;

    const nextPages = deepClonePages(pages);
    nextPages[currentPageIndex].components.push(duplicated);

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentId: duplicated.id,
      selectedComponentIds: [duplicated.id],
      editingGroupChildId: null,
      saveStatus: "unsaved",
    });
  },

  groupSelectedComponents: (groupName) => {
    const { pages, currentPageIndex, history, selectedComponentIds } = get();
    const page = pages[currentPageIndex];
    if (!page || selectedComponentIds.length < 2) return;

    const selectedComps = page.components
      .filter((c: TemplateComponentData) => selectedComponentIds.includes(c.id))
      .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

    if (selectedComps.length < 2) return;

    const minX = Math.min(...selectedComps.map((c) => c.position.x));
    const minY = Math.min(...selectedComps.map((c) => c.position.y));
    const maxX = Math.max(...selectedComps.map((c) => c.position.x + c.dimensions.width));
    const maxY = Math.max(...selectedComps.map((c) => c.position.y + c.dimensions.height));
    const maxZ = selectedComps.reduce((max, c) => Math.max(max, c.zIndex || 0), 0);

    const relativeChildren: TemplateComponentData[] = selectedComps.map((c, idx) => ({
      ...JSON.parse(JSON.stringify(c)),
      position: {
        x: Math.round((c.position.x - minX) * 10) / 10,
        y: Math.round((c.position.y - minY) * 10) / 10,
      },
      zIndex: idx,
    }));

    const groupId = generateCompId();
    const groupComp: TemplateComponentData = {
      id: groupId,
      pageId: page.id || `page-${currentPageIndex + 1}`,
      type: "group",
      name: groupName?.trim() || `Group (${selectedComps.length} items)`,
      position: {
        x: Math.round(minX * 10) / 10,
        y: Math.round(minY * 10) / 10,
      },
      dimensions: {
        width: Math.max(5, Math.round((maxX - minX) * 10) / 10),
        height: Math.max(5, Math.round((maxY - minY) * 10) / 10),
      },
      properties: {
        children: relativeChildren,
        showBorder: false,
        borderStyle: "none",
        borderWidth: 0,
        backgroundColor: "transparent",
      },
      zIndex: maxZ,
    };

    const nextPages = deepClonePages(pages);
    nextPages[currentPageIndex].components = nextPages[currentPageIndex].components.filter(
      (c: TemplateComponentData) => !selectedComponentIds.includes(c.id)
    );
    nextPages[currentPageIndex].components.push(groupComp);

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentId: groupId,
      selectedComponentIds: [groupId],
      editingGroupChildId: null,
      saveStatus: "unsaved",
    });
  },

  ungroupComponent: (groupId) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const group = page.components.find((c: TemplateComponentData) => c.id === groupId);
    if (!group || group.type !== "group") return;

    const children: TemplateComponentData[] = Array.isArray(group.properties?.children)
      ? group.properties.children
      : [];

    if (children.length === 0) return;

    const restoredChildren: TemplateComponentData[] = children.map((child, idx) => ({
      ...JSON.parse(JSON.stringify(child)),
      id: child.id || generateCompId(),
      pageId: group.pageId,
      position: {
        x: Math.max(0, Math.round((group.position.x + (child.position?.x || 0)) * 10) / 10),
        y: Math.max(0, Math.round((group.position.y + (child.position?.y || 0)) * 10) / 10),
      },
      zIndex: (group.zIndex || 0) + idx,
    }));

    const nextPages = deepClonePages(pages);
    nextPages[currentPageIndex].components = nextPages[currentPageIndex].components.filter(
      (c: TemplateComponentData) => c.id !== groupId
    );
    nextPages[currentPageIndex].components.push(...restoredChildren);

    const restoredIds = restoredChildren.map((c) => c.id);
    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      selectedComponentIds: restoredIds,
      selectedComponentId: restoredIds[0] || null,
      editingGroupChildId: null,
      saveStatus: "unsaved",
    });
  },

  alignSelectedComponents: (alignment) => {
    const { pages, currentPageIndex, history, selectedComponentIds } = get();
    const page = pages[currentPageIndex];
    if (!page || selectedComponentIds.length < 2) return;

    const nextPages = deepClonePages(pages);
    const targets = nextPages[currentPageIndex].components.filter((c) =>
      selectedComponentIds.includes(c.id)
    );
    if (targets.length < 2) return;

    const minX = Math.min(...targets.map((c) => c.position.x));
    const minY = Math.min(...targets.map((c) => c.position.y));
    const maxRight = Math.max(...targets.map((c) => c.position.x + c.dimensions.width));
    const maxBottom = Math.max(...targets.map((c) => c.position.y + c.dimensions.height));
    const centerX = (minX + maxRight) / 2;
    const centerY = (minY + maxBottom) / 2;

    for (const comp of targets) {
      if (alignment === "left") comp.position.x = Math.round(minX * 10) / 10;
      else if (alignment === "right") comp.position.x = Math.round((maxRight - comp.dimensions.width) * 10) / 10;
      else if (alignment === "center") comp.position.x = Math.round((centerX - comp.dimensions.width / 2) * 10) / 10;
      else if (alignment === "top") comp.position.y = Math.round(minY * 10) / 10;
      else if (alignment === "bottom") comp.position.y = Math.round((maxBottom - comp.dimensions.height) * 10) / 10;
      else if (alignment === "middle") comp.position.y = Math.round((centerY - comp.dimensions.height / 2) * 10) / 10;
    }

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      saveStatus: "unsaved",
    });
  },

      bringForward: (id) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const nextPages = deepClonePages(pages);
    const sorted = [...nextPages[currentPageIndex].components].sort(
      (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
    );
    const idx = sorted.findIndex((c) => c.id === id);
    if (idx === -1 || idx >= sorted.length - 1) return;

    [sorted[idx], sorted[idx + 1]] = [sorted[idx + 1], sorted[idx]];
    sorted.forEach((c, i) => {
      c.zIndex = i;
    });
    nextPages[currentPageIndex].components = sorted;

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
    const sorted = [...nextPages[currentPageIndex].components].sort(
      (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
    );
    const idx = sorted.findIndex((c) => c.id === id);
    if (idx <= 0) return;

    [sorted[idx], sorted[idx - 1]] = [sorted[idx - 1], sorted[idx]];
    sorted.forEach((c, i) => {
      c.zIndex = i;
    });
    nextPages[currentPageIndex].components = sorted;

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      saveStatus: "unsaved",
    });
  },

  bringToFront: (id) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const nextPages = deepClonePages(pages);
    const sorted = [...nextPages[currentPageIndex].components].sort(
      (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
    );
    const idx = sorted.findIndex((c) => c.id === id);
    if (idx === -1 || idx >= sorted.length - 1) return;

    const [item] = sorted.splice(idx, 1);
    sorted.push(item);
    sorted.forEach((c, i) => {
      c.zIndex = i;
    });
    nextPages[currentPageIndex].components = sorted;

    set({
      history: [...history.slice(-MAX_HISTORY), deepClonePages(pages)],
      future: [],
      pages: nextPages,
      saveStatus: "unsaved",
    });
  },

  sendToBack: (id) => {
    const { pages, currentPageIndex, history } = get();
    const page = pages[currentPageIndex];
    if (!page) return;

    const nextPages = deepClonePages(pages);
    const sorted = [...nextPages[currentPageIndex].components].sort(
      (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
    );
    const idx = sorted.findIndex((c) => c.id === id);
    if (idx <= 0) return;

    const [item] = sorted.splice(idx, 1);
    sorted.unshift(item);
    sorted.forEach((c, i) => {
      c.zIndex = i;
    });
    nextPages[currentPageIndex].components = sorted;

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

  setGridSizeMm: (sizeMm) => {
    set({ gridSizeMm: Math.max(1, Math.min(25, sizeMm)) });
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
      selectedComponentIds: [],
      editingGroupChildId: null,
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
      selectedComponentIds: [],
      editingGroupChildId: null,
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
