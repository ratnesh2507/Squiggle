import { create } from "zustand";
import type { SketchElement } from "../types";
import { useStore } from "./useStore";

const MAX_HISTORY = 100;

type HistoryState = {
  past: SketchElement[][];
  present: SketchElement[]; // last saved elements
  future: SketchElement[][];
};

// A tiny independent store to handle undo redo buttons
export const useHistory = create<HistoryState>(() => ({
  past: [],
  present: [],
  future: [],
}));

export function commitHistory() {
  const elements = useStore.getState().elements;
  const h = useHistory.getState();
  if (elements === h.present) return;
  useHistory.setState({
    past: [...h.past, h.present].slice(-MAX_HISTORY),
    present: elements,
    future: [], // a new action invalidates anything done earlier
  });
}

// Start fresh from the given elements (for loading a saved or shared board)
export function resetHistory(elements: SketchElement[]) {
  useHistory.setState({ past: [], present: elements, future: [] });
}

function applyElements(elements: SketchElement[]) {
  const s = useStore.getState();

  // Keep only selected ids that still exist in store state
  const live = new Set(
    elements.filter((el) => !el.isDeleted).map((el) => el.id),
  );
  const selected: Record<string, true> = {};
  for (const id of Object.keys(s.selectedElementIds)) {
    if (live.has(id)) selected[id] = true;
  }

  useStore.setState({ elements, selectedElementIds: selected });
}
export function undo() {
  const h = useHistory.getState();
  if (h.past.length === 0) return;

  const previous = h.past[h.past.length - 1];
  useHistory.setState({
    past: h.past.slice(0, -1),
    present: previous,
    future: [h.present, ...h.future],
  });
  applyElements(previous);
}

export function redo() {
  const h = useHistory.getState();
  if (h.future.length === 0) return;

  const next = h.future[0];
  useHistory.setState({
    past: [...h.past, h.present],
    present: next,
    future: h.future.slice(1),
  });
  applyElements(next);
}
