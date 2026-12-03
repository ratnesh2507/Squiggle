import { useMemo, type MouseEvent, type ReactNode } from "react";
import { commitHistory } from "../store/history";
import {
  applyStyle,
  styleApplies,
  styleAppliesToType,
  type StyleKey,
} from "../store/style";
import { useStore } from "../store/useStore";
import type { ElementStyle, SketchElement, ToolType } from "../types";
import { debounce } from "../utils/debounce";

const DRAWING_TOOLS: ToolType[] = [
  "rectangle",
  "diamond",
  "ellipse",
  "arrow",
  "line",
  "freedraw",
  "text",
];

const STROKE_COLORS = ["#e3e3e3", "#ff8383", "#69db7c", "#74c0fc", "#ffc078"];
const FILL_COLORS = ["transparent", "#ff8383", "#69db7c", "#74c0fc", "#ffc078"];
const WIDTHS = [
  { v: 1, label: "Thin" },
  { v: 2, label: "Bold" },
  { v: 4, label: "Extra bold" },
];
const ROUGHNESS = [
  { v: 0, label: "Architect", d: "M2 8H26" },
  { v: 1, label: "Artist", d: "M2 8Q8 4 14 8T26 8" },
  { v: 2, label: "Cartoonist", d: "M2 8Q6 1 10 8T18 8T26 8" },
];

// slider / color-picker drags fire many changes: merge them into one undo step
const commitSoon = debounce(commitHistory, 400);

function change(patch: Partial<ElementStyle>, continuous = false) {
  applyStyle(patch);
  if (continuous) commitSoon();
  else commitHistory();
}

// keeps keyboard focus where it was, so shortcuts keep working after a click
const keepFocus = (e: MouseEvent) => e.preventDefault();

// The value shared by everything affected, or null when they differ
function getValue<K extends StyleKey>(
  key: K,
  selected: SketchElement[],
  useSelection: boolean,
  current: ElementStyle,
): ElementStyle[K] | null {
  if (!useSelection) return current[key];
  const values = selected
    .filter((el) => styleApplies(el, key))
    .map((el) => el[key] as ElementStyle[K]);
  if (values.length === 0) return current[key];
  return values.every((v) => v === values[0]) ? values[0] : null;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-xs text-neutral-400">{title}</div>
      {children}
    </div>
  );
}

const ring = "border-indigo-300 ring-2 ring-indigo-300/60";

function Swatch({
  color,
  active,
  onClick,
}: {
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  const transparent = color === "transparent";
  return (
    <button
      type="button"
      title={transparent ? "Transparent" : color}
      aria-label={transparent ? "Transparent" : color}
      aria-pressed={active}
      onMouseDown={keepFocus}
      onClick={onClick}
      className={`h-7 w-7 rounded-md border ${active ? ring : "border-neutral-600"}`}
      style={
        transparent
          ? {
              backgroundImage:
                "linear-gradient(135deg, transparent 45%, #f87171 45%, #f87171 55%, transparent 55%)",
            }
          : { backgroundColor: color }
      }
    />
  );
}

function ColorRow({
  palette,
  value,
  onPick,
}: {
  palette: string[];
  value: string | null;
  onPick: (color: string, continuous: boolean) => void;
}) {
  const custom = value !== null && !palette.includes(value);
  const hex = value && /^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff";

  return (
    <div className="flex flex-wrap gap-1.5">
      {palette.map((c) => (
        <Swatch
          key={c}
          color={c}
          active={value === c}
          onClick={() => onPick(c, false)}
        />
      ))}
      <label
        title="Custom color"
        className={`relative h-7 w-7 cursor-pointer overflow-hidden rounded-md border ${
          custom ? ring : "border-neutral-600"
        }`}
        style={{
          background: custom
            ? hex
            : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
        }}
      >
        <input
          type="color"
          value={hex}
          onChange={(e) => onPick(e.target.value, true)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

function OptionButton({
  active,
  title,
  onClick,
  children,
}: {
  active: boolean;
  title: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onMouseDown={keepFocus}
      onClick={onClick}
      className={`flex h-8 flex-1 items-center justify-center rounded-md ${
        active
          ? "bg-indigo-500/30 text-indigo-200"
          : "bg-white/5 text-neutral-300 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}

export function StylePanel() {
  const elements = useStore((s) => s.elements);
  const selectedIds = useStore((s) => s.selectedElementIds);
  const tool = useStore((s) => s.activeTool);
  const current = useStore((s) => s.currentStyle);
  const editing = useStore((s) => s.editingText);

  const selected = useMemo(
    () => elements.filter((el) => !el.isDeleted && selectedIds[el.id]),
    [elements, selectedIds],
  );

  const useSelection = tool === "select";
  const show =
    !editing &&
    (DRAWING_TOOLS.includes(tool) || (useSelection && selected.length > 0));
  if (!show) return null;

  const types = (
    useSelection ? selected.map((el) => el.type) : [tool]
  ) as SketchElement["type"][];
  const has = (key: StyleKey) => types.some((t) => styleAppliesToType(t, key));

  const stroke = getValue("strokeColor", selected, useSelection, current);
  const fill = getValue("backgroundColor", selected, useSelection, current);
  const width = getValue("strokeWidth", selected, useSelection, current);
  const rough = getValue("roughness", selected, useSelection, current);
  const opacity = getValue("opacity", selected, useSelection, current);

  return (
    <div className="fixed left-4 top-20 z-10 max-h-[calc(100vh-11rem)] w-56 space-y-3.5 overflow-auto rounded-xl bg-neutral-800/95 p-3 shadow-lg backdrop-blur">
      <Section title="Stroke">
        <ColorRow
          palette={STROKE_COLORS}
          value={stroke}
          onPick={(c, cont) => change({ strokeColor: c }, cont)}
        />
      </Section>

      {has("backgroundColor") && (
        <Section title="Background">
          <ColorRow
            palette={FILL_COLORS}
            value={fill}
            onPick={(c, cont) => change({ backgroundColor: c }, cont)}
          />
        </Section>
      )}

      {has("strokeWidth") && (
        <Section title="Stroke width">
          <div className="flex gap-1.5">
            {WIDTHS.map((w) => (
              <OptionButton
                key={w.v}
                title={w.label}
                active={width === w.v}
                onClick={() => change({ strokeWidth: w.v })}
              >
                <span
                  className="block w-6 rounded-full bg-current"
                  style={{ height: Math.max(1, w.v * 1.5) }}
                />
              </OptionButton>
            ))}
          </div>
        </Section>
      )}

      {has("roughness") && (
        <Section title="Sloppiness">
          <div className="flex gap-1.5">
            {ROUGHNESS.map((r) => (
              <OptionButton
                key={r.v}
                title={r.label}
                active={rough === r.v}
                onClick={() => change({ roughness: r.v })}
              >
                <svg
                  width="28"
                  height="16"
                  viewBox="0 0 28 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                >
                  <path d={r.d} />
                </svg>
              </OptionButton>
            ))}
          </div>
        </Section>
      )}

      <Section title={`Opacity · ${opacity ?? "mixed"}`}>
        <input
          type="range"
          min={0}
          max={100}
          step={10}
          value={opacity ?? 100}
          onChange={(e) => change({ opacity: Number(e.target.value) }, true)}
          className="w-full accent-indigo-300"
        />
      </Section>
    </div>
  );
}
