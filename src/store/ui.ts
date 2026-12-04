import { create } from "zustand";
import type { Scene } from "../types";

export type LoadSource = "link" | "file";

export type Toast = {
  message: string;
  action?: { label: string; run: () => void }; // e.g. "Undo"
};

type UIState = {
  incoming: { scene: Scene; source: LoadSource } | null; // waiting for the user's choice
  linkError: string | null;
  shareOpen: boolean;
  toast: Toast | null;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  setIncoming: (v: UIState["incoming"]) => void;
  setLinkError: (v: string | null) => void;
  setShareOpen: (v: boolean) => void;
};

export const useUI = create<UIState>((set) => ({
  incoming: null,
  linkError: null,
  shareOpen: false,
  toast: null,
  paletteOpen: false,
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setIncoming: (incoming) => set({ incoming }),
  setLinkError: (linkError) => set({ linkError }),
  setShareOpen: (shareOpen) => set({ shareOpen }),
}));

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function showToast(
  message: string,
  ms = 3500,
  action?: Toast["action"],
) {
  clearTimeout(toastTimer);
  useUI.setState({ toast: { message, action } });
  toastTimer = setTimeout(() => useUI.setState({ toast: null }), ms);
}

export function dismissToast() {
  clearTimeout(toastTimer);
  useUI.setState({ toast: null });
}

export function isModalOpen() {
  const s = useUI.getState();
  return (
    s.incoming !== null || s.linkError !== null || s.shareOpen || s.paletteOpen
  );
}
