import { create } from "zustand";
import { DEFAULT_BACKGROUND, DEFAULT_STYLE } from "../constants";
import type {
  ElementStyle,
  SketchElement,
  TextElement,
  ToolType,
} from "../types";

type StoreState = {
  //persistent => saved and shared
  elements: SketchElement[];
  scrollX: number;
  scrollY: number;
  zoom: number;
  viewBackgroundColor: string;
  currentStyle: ElementStyle; // style for the next element drawn
  setCurrentStyle: (patch: Partial<ElementStyle>) => void;

  // never saved
  activeTool: ToolType;
  selectedElementIds: Record<string, true>;
  draggingElement: SketchElement | null; // the shape which is being drawn now
  isPanning: boolean; // a pan drag is in progress (drives the grabbing cursor)
  isSpaceHeld: boolean; // Space is down (temporary hand tool)
  erasingIds: Record<string, true>; // elements currently faded by the eraser
  editingText: { element: TextElement; isNew: boolean; text: string } | null;

  //actions
  setTool: (tool: ToolType) => void;
  setCamera: (camera: {
    scrollX: number;
    scrollY: number;
    zoom: number;
  }) => void;
  addElement: (el: SketchElement) => void;
  updateElement: (id: string, patch: Partial<SketchElement>) => void;
  setElements: (elements: SketchElement[]) => void;
  setDraggingElement: (el: SketchElement | null) => void;
  setSelected: (ids: Record<string, true>) => void;
  deleteSelected: () => void;
  setPanning: (v: boolean) => void;
  setSpaceHeld: (v: boolean) => void;
  setErasingIds: (ids: Record<string, true>) => void;
  deleteByIds: (ids: Record<string, true>) => void;
  setEditingText: (v: StoreState["editingText"]) => void;
};

export const useStore = create<StoreState>((set) => ({
  elements: [],
  scrollX: 0,
  scrollY: 0,
  zoom: 1,
  viewBackgroundColor: DEFAULT_BACKGROUND,
  currentStyle: DEFAULT_STYLE,
  setCurrentStyle: (patch) =>
    set((s) => ({ currentStyle: { ...s.currentStyle, ...patch } })),

  activeTool: "select",
  selectedElementIds: {},
  draggingElement: null,
  isPanning: false,
  isSpaceHeld: false,
  erasingIds: {},
  editingText: null,

  setTool: (tool) => set({ activeTool: tool }),
  setCamera: (camera) => set(camera),
  addElement: (el) => set((s) => ({ elements: [...s.elements, el] })),
  updateElement: (id, patch) =>
    set((s) => ({
      elements: s.elements.map((el) =>
        el.id === id ? ({ ...el, ...patch } as SketchElement) : el,
      ),
    })),

  setElements: (elements) => set({ elements }),

  setDraggingElement: (el) => set({ draggingElement: el }),

  setSelected: (ids) => set({ selectedElementIds: ids }),
  deleteSelected: () =>
    set((s) => {
      if (Object.keys(s.selectedElementIds).length === 0) return s; // no-op
      return {
        elements: s.elements.map((el) =>
          s.selectedElementIds[el.id] ? { ...el, isDeleted: true } : el,
        ),
        selectedElementIds: {},
      };
    }),
  setErasingIds: (ids) => set({ erasingIds: ids }),

  deleteByIds: (ids) =>
    set((s) => {
      if (Object.keys(ids).length === 0) return s; // no-op, no history entry
      const selected = { ...s.selectedElementIds };
      for (const id of Object.keys(ids)) delete selected[id];
      return {
        elements: s.elements.map((el) =>
          ids[el.id] ? { ...el, isDeleted: true } : el,
        ),
        selectedElementIds: selected,
      };
    }),
  setPanning: (v) => set({ isPanning: v }),
  setSpaceHeld: (v) => set({ isSpaceHeld: v }),
  setEditingText: (v) => set({ editingText: v }),
}));
