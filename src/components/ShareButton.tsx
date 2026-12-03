import { useMemo, useRef } from "react";
import { buildShareUrl } from "../share/encodeScene";
import { getScene, hasContent } from "../store/scene";
import { showToast, useUI } from "../store/ui";
import { Modal } from "./Modal";

const LONG_LINK = 8000; // many chat apps cut off links longer than this

function ShareDialog() {
  const close = () => useUI.getState().setShareOpen(false);
  const url = useMemo(() => buildShareUrl(getScene()), []); // computed once, when opened
  const inputRef = useRef<HTMLInputElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied");
      close();
    } catch {
      inputRef.current?.select();
      showToast("Press Ctrl+C to copy the link");
    }
  };

  return (
    <Modal title="Share your board" onClose={close}>
      <p className="mb-4 text-sm text-neutral-300">
        Anyone with this link can load a copy of your board. The drawing is
        stored inside the link itself, so nothing is uploaded anywhere.
      </p>

      <div className="flex gap-2">
        <input
          ref={inputRef}
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 rounded-lg border border-neutral-600 bg-neutral-800 px-3 py-2 text-sm text-neutral-200"
        />
        <button
          autoFocus
          onClick={() => void copy()}
          className="rounded-lg bg-indigo-300 px-5 py-2 text-sm font-semibold text-neutral-900 hover:bg-indigo-200"
        >
          Copy link
        </button>
      </div>

      <p className="mt-3 text-xs text-neutral-500">
        {url.length.toLocaleString()} characters
      </p>
      {url.length > LONG_LINK && (
        <p className="mt-2 text-sm text-amber-300">
          This link is long, and some apps may cut it off. For a big board, use
          Save to disk and send the file instead.
        </p>
      )}
    </Modal>
  );
}

export function ShareButton() {
  const shareOpen = useUI((s) => s.shareOpen);

  const onClick = () => {
    if (!hasContent()) {
      showToast("Draw something first, then share it");
      return;
    }
    useUI.getState().setShareOpen(true);
  };

  return (
    <>
      <button
        onClick={onClick}
        className="fixed right-4 top-4 z-20 rounded-xl bg-indigo-300 px-5 py-2.5 text-sm font-semibold text-neutral-900 shadow-lg hover:bg-indigo-200"
      >
        Share
      </button>
      {shareOpen && <ShareDialog />}
    </>
  );
}
