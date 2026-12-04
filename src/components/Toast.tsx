import { dismissToast, useUI } from "../store/ui";

export function Toast() {
  const toast = useUI((s) => s.toast);
  if (!toast) return null;
  const { message, action } = toast;

  return (
    <div
      role="status"
      className="fixed left-1/2 top-20 z-40 flex -translate-x-1/2 items-center gap-4 rounded-lg bg-neutral-800 px-4 py-2 text-sm text-neutral-100 shadow-lg"
    >
      <span>{message}</span>
      {action && (
        <button
          onClick={() => {
            dismissToast();
            action.run();
          }}
          className="rounded-md bg-indigo-400/20 px-2.5 py-1 font-medium text-indigo-200 hover:bg-indigo-400/30"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
