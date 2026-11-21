import {
  ArrowRight,
  Circle,
  Diamond,
  Eraser,
  Hand,
  Minus,
  MousePointer2,
  Pencil,
  Square,
  Type,
} from "lucide-react";
import type { ReactNode } from "react";
import { useStore } from "../store/useStore";
import type { ToolType } from "../types";
import { ToolButton } from "./ToolButton";

const SIZE = 18;

const TOOLS: {
  tool: ToolType;
  label: string;
  shortcut: string;
  icon: ReactNode;
}[] = [
  {
    tool: "select",
    label: "Select",
    shortcut: "v",
    icon: <MousePointer2 size={SIZE} />,
  },
  {
    tool: "hand",
    label: "Hand (pan)",
    shortcut: "h",
    icon: <Hand size={SIZE} />,
  },
  {
    tool: "rectangle",
    label: "Rectangle",
    shortcut: "r",
    icon: <Square size={SIZE} />,
  },
  {
    tool: "diamond",
    label: "Diamond",
    shortcut: "d",
    icon: <Diamond size={SIZE} />,
  },
  {
    tool: "ellipse",
    label: "Ellipse",
    shortcut: "o",
    icon: <Circle size={SIZE} />,
  },
  {
    tool: "arrow",
    label: "Arrow",
    shortcut: "a",
    icon: <ArrowRight size={SIZE} />,
  },
  { tool: "line", label: "Line", shortcut: "l", icon: <Minus size={SIZE} /> },
  {
    tool: "freedraw",
    label: "Pencil",
    shortcut: "p",
    icon: <Pencil size={SIZE} />,
  },
  { tool: "text", label: "Text", shortcut: "t", icon: <Type size={SIZE} /> },
  {
    tool: "eraser",
    label: "Eraser",
    shortcut: "e",
    icon: <Eraser size={SIZE} />,
  },
];

export function Toolbar() {
  const activeTool = useStore((s) => s.activeTool);
  const setTool = useStore((s) => s.setTool);

  return (
    <div className="fixed left-1/2 top-4 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl bg-neutral-800/90 p-1 shadow-lg backdrop-blur">
      {TOOLS.map((t) => (
        <ToolButton
          key={t.tool}
          icon={t.icon}
          label={t.label}
          shortcut={t.shortcut}
          active={activeTool === t.tool}
          onClick={() => setTool(t.tool)}
        />
      ))}
    </div>
  );
}
