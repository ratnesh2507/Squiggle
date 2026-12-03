import { Keyboard } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getCommands, type Command } from "../commands/commands";
import { useUI } from "../store/ui";

const MAC = /Mac|iPhone|iPad/i.test(navigator.platform);
const MAC_KEYS: Record<string, string> = { Ctrl: "⌘", Alt: "⌥", Shift: "⇧" };
const showKey = (k: string) => (MAC ? (MAC_KEYS[k] ?? k) : k);

const close = () => useUI.getState().setPaletteOpen(false);

function runCommand(c: Command) {
  close(); // close first: some commands open another dialog
  c.run?.();
}

type Row = Command & { ok: boolean };

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="flex shrink-0 gap-1">
      {keys.map((k) => (
        <kbd
          key={k}
          className="rounded bg-indigo-400/20 px-1.5 py-0.5 text-[11px] font-medium text-indigo-200"
        >
          {showKey(k)}
        </kbd>
      ))}
    </span>
  );
}

function PaletteDialog() {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const byKeyboard = useRef(false);

  // evaluated once on open: nothing can change while the palette is up
  const rows = useMemo<Row[]>(
    () =>
      getCommands().map((c) => ({
        ...c,
        ok: !!c.run && (c.enabled ? c.enabled() : true),
      })),
    [],
  );

  const matches = useMemo(() => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return rows;
    return rows.filter((r) => {
      const hay =
        `${r.label} ${r.section} ${r.keywords ?? ""} ${(r.keys ?? []).join(" ")}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [rows, query]);

  const selectable = useMemo(() => matches.filter((r) => r.ok), [matches]);

  // keep the highlighted row valid as the search results change
  const active = selectable.some((r) => r.id === activeId)
    ? activeId
    : (selectable[0]?.id ?? null);

  useEffect(() => {
    const move = (dir: 1 | -1) => {
      if (selectable.length === 0) return;
      const i = selectable.findIndex((r) => r.id === active);
      const next =
        selectable[(i + dir + selectable.length) % selectable.length];
      byKeyboard.current = true;
      setActiveId(next.id);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "/")) {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        move(1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        move(-1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const row = selectable.find((r) => r.id === active);
        if (row) runCommand(row);
      } else if (e.key === "Tab") {
        e.preventDefault(); // keep focus in the search box
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectable, active]);

  // scroll only for keyboard moves, so hovering never makes the list jump
  useEffect(() => {
    if (!byKeyboard.current || !active) return;
    byKeyboard.current = false;
    listRef.current
      ?.querySelector(`[data-id="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const hint = "flex items-center gap-1.5";
  const cap =
    "rounded bg-indigo-400/20 px-1.5 py-0.5 text-[11px] text-indigo-200";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="flex max-h-[70vh] w-full max-w-2xl flex-col rounded-2xl bg-neutral-900 shadow-2xl"
      >
        <div className="p-5 pb-3">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands and shortcuts"
            spellCheck={false}
            className="w-full rounded-lg border border-neutral-600 bg-neutral-800 px-4 py-3 text-neutral-100 outline-none placeholder:text-neutral-500 focus:border-indigo-300"
          />
          <div className="mt-3 flex justify-center gap-5 text-xs text-neutral-400">
            <span className={hint}>
              <kbd className={cap}>↑↓</kbd> Select
            </span>
            <span className={hint}>
              <kbd className={cap}>↵</kbd> Confirm
            </span>
            <span className={hint}>
              <kbd className={cap}>Esc</kbd> Close
            </span>
          </div>
        </div>

        <div ref={listRef} className="overflow-auto px-3 pb-3">
          {matches.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-neutral-500">
              No matching commands
            </p>
          )}
          {matches.map((r, i) => (
            <div key={r.id}>
              {(i === 0 || matches[i - 1].section !== r.section) && (
                <h3 className="px-3 pb-1 pt-4 text-sm font-semibold text-neutral-400">
                  {r.section}
                </h3>
              )}
              <button
                type="button"
                data-id={r.id}
                disabled={!r.ok}
                onMouseMove={() => {
                  if (r.ok && active !== r.id) setActiveId(r.id);
                }}
                onClick={() => runCommand(r)}
                className={`flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left text-sm ${
                  active === r.id
                    ? "bg-white/10 text-neutral-50"
                    : !r.run
                      ? "cursor-default text-neutral-400"
                      : "text-neutral-200"
                } ${r.run && !r.ok ? "cursor-not-allowed opacity-40" : ""}`}
              >
                <span>{r.label}</span>
                {r.keys && <Keys keys={r.keys} />}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  return open ? <PaletteDialog /> : null; // mounts fresh each time, so the search resets
}

export function CommandPaletteButton() {
  return (
    <button
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => useUI.getState().setPaletteOpen(true)}
      aria-label="Command palette"
      title="Commands and shortcuts — Ctrl+K"
      className="fixed bottom-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-800/90 text-neutral-300 shadow-lg backdrop-blur hover:bg-neutral-700/90"
    >
      <Keyboard size={18} />
    </button>
  );
}
