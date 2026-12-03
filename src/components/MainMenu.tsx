import {
  Download,
  FolderOpen,
  Menu,
  Trash2,
  ImageDown,
  Keyboard,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { openFromDisk } from "../export/importJson";
import { saveToDisk } from "../export/exportJson";
import { clearCanvas } from "../store/scene";
import { exportPng } from "../export/exportPng";
import { openCommandPalette } from "../commands/commands";

export function MainMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = (
    icon: ReactNode,
    label: string,
    hint: string,
    action: () => void,
  ) => (
    <button
      onClick={() => {
        setOpen(false);
        action();
      }}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-neutral-200 hover:bg-white/10"
    >
      {icon}
      <span className="flex-1">{label}</span>
      <span className="text-xs text-neutral-500">{hint}</span>
    </button>
  );

  return (
    <div ref={ref} className="fixed left-4 top-4 z-20">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Menu"
        aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800/90 text-neutral-300 shadow-lg backdrop-blur hover:bg-neutral-700/90"
      >
        <Menu size={18} />
      </button>

      {open && (
        <div className="absolute left-0 top-12 w-60 rounded-xl bg-neutral-800 p-1 shadow-xl">
          {item(
            <Keyboard size={16} />,
            "Command palette",
            "Ctrl+K",
            openCommandPalette,
          )}
          <div className="my-1 h-px bg-white/10" />
          {item(<FolderOpen size={16} />, "Open", "Ctrl+O", openFromDisk)}
          {item(<Download size={16} />, "Save to disk", "Ctrl+S", saveToDisk)}
          {item(
            <ImageDown size={16} />,
            "Export as image",
            "",
            () => void exportPng(),
          )}
          <div className="my-1 h-px bg-white/10" />
          {item(<Trash2 size={16} />, "Clear canvas", "", clearCanvas)}
        </div>
      )}
    </div>
  );
}
