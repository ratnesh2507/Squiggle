import type { ReactNode } from "react";

type Props = {
  icon: ReactNode;
  label: string;
  shortcut?: string;
  active: boolean;
  onClick: () => void;
};

export function ToolButton({ icon, label, shortcut, active, onClick }: Props) {
  return (
    <button
      onClick={onClick}
      title={shortcut ? `${label}-${shortcut.toUpperCase()}` : label}
      aria-label={label}
      aria-pressed={active}
      className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
        active
          ? "bg-indigo-500/30 text-indigo-200"
          : "text-neutral-300 hover:bg-white/10"
      }`}
    >
      {icon}
      {shortcut && (
        <span className="absolute bottom-0.5 right-1 text-[9px] uppercase text-neutral-500">
          {shortcut}
        </span>
      )}
    </button>
  );
}
