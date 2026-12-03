import { useUI } from "../store/ui";

export function Toast() {
  const toast = useUI((s) => s.toast);
  if (!toast) return null;

  return (
    <div
      role="status"
      className="fixed left-1/2 top-20 z-40 -translate-x-1/2 rounded-lg bg-neutral-800 px-4 py-2 text-sm text-neutral-100 shadow-lg"
    >
      {toast}
    </div>
  );
}
