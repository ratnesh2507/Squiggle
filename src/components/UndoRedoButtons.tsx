import { Redo2, Undo2 } from "lucide-react";
import { isIdle } from "../canvas/pointerHandlers";
import { redo, undo, useHistory } from "../store/history";

export function UndoRedoButtons() {
  const canUndo = useHistory((h) => h.past.length > 0);
  const canRedo = useHistory((h) => h.future.length > 0);

  const btn =
    "flex h-9 w-9 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/10 disabled:cursor-not-allowed disabled:text-neutral-600 disabled:hover:bg-transparent";

  return (
    <div className="flex items-center gap-1 rounded-xl bg-neutral-800/90 p-1 shadow-lg backdrop-blur">
      <button
        className={btn}
        aria-label="Undo"
        title="Undo — Ctrl+Z"
        disabled={!canUndo}
        onClick={() => isIdle() && undo()}
      >
        <Undo2 size={16} />
      </button>
      <button
        className={btn}
        aria-label="Redo"
        title="Redo — Ctrl+Shift+Z"
        disabled={!canRedo}
        onClick={() => isIdle() && redo()}
      >
        <Redo2 size={16} />
      </button>
    </div>
  );
}
