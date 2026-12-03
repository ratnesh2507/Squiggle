import { TriangleAlert } from "lucide-react";
import { saveToDisk } from "../export/exportJson";
import { exportPng } from "../export/exportPng";
import { clearShareHash, loadScene } from "../share/sharedLink";
import { useUI } from "../store/ui";
import { Modal } from "./Modal";

export function LoadFromLinkDialog() {
  const incoming = useUI((s) => s.incoming);
  const linkError = useUI((s) => s.linkError);

  if (linkError) {
    const dismiss = () => {
      useUI.getState().setLinkError(null);
      clearShareHash();
    };
    return (
      <Modal title="Couldn't load this link" onClose={dismiss}>
        <p className="mb-2 text-neutral-200">{linkError}</p>
        <p className="mb-6 text-sm text-neutral-400">
          Your current board hasn't been changed.
        </p>
        <div className="flex justify-end">
          <button
            autoFocus
            onClick={dismiss}
            className="rounded-lg bg-neutral-700 px-5 py-2 text-sm font-medium text-neutral-100 hover:bg-neutral-600"
          >
            OK
          </button>
        </div>
      </Modal>
    );
  }

  if (!incoming) return null;

  const fromLink = incoming.source === "link";

  const cancel = () => {
    useUI.getState().setIncoming(null);
    clearShareHash();
  };
  const replace = () => {
    useUI.getState().setIncoming(null);
    loadScene(incoming.scene, incoming.source);
  };

  const backupButton =
    "w-full rounded-lg border border-neutral-600 px-4 py-2.5 text-sm font-medium text-neutral-200 hover:bg-white/10";

  return (
    <Modal title={fromLink ? "Load from link" : "Open file"} onClose={cancel}>
      <div className="mb-8 flex items-center gap-5 rounded-lg bg-red-200 p-5 text-red-950">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-900 text-red-100">
          <TriangleAlert size={22} />
        </div>
        <p className="flex-1 text-sm">
          {fromLink ? "Loading external drawing" : "Opening this file"} will{" "}
          <strong>replace your existing content</strong>.
          <br />
          You can back up your drawing first by using one of the options below.
        </p>
        <button
          onClick={replace}
          className="shrink-0 rounded-lg bg-red-900 px-4 py-2.5 text-sm font-semibold text-red-50 hover:bg-red-800"
        >
          Replace my content
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="text-center">
          <h3 className="mb-1 font-semibold text-neutral-100">
            Export as image
          </h3>
          <p className="mb-4 text-sm text-neutral-400">
            Export your current drawing as a PNG image.
          </p>
          <button className={backupButton} onClick={() => void exportPng()}>
            Export as image
          </button>
        </div>
        <div className="text-center">
          <h3 className="mb-1 font-semibold text-neutral-100">Save to disk</h3>
          <p className="mb-4 text-sm text-neutral-400">
            Save your current drawing to a file you can open later.
          </p>
          <button className={backupButton} onClick={saveToDisk}>
            Save to disk
          </button>
        </div>
      </div>

      <div className="mt-8 flex justify-end">
        <button
          autoFocus
          onClick={cancel}
          className="rounded-lg bg-neutral-700 px-5 py-2 text-sm font-medium text-neutral-100 hover:bg-neutral-600"
        >
          Cancel
        </button>
      </div>
    </Modal>
  );
}
