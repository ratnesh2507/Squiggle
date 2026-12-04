import { Component, type ErrorInfo, type ReactNode } from "react";
import { STORAGE_KEY } from "../constants";

type Props = { children: ReactNode };
type State = { error: Error | null };

// Last line of defence: if rendering the UI throws, show a way out instead of a blank page.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Squiggle crashed:", error, info.componentStack);
  }

  // The saved board is untouched by the crash: offer it as a file before anything else.
  private downloadBoard = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const url = URL.createObjectURL(
        new Blob([raw], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "squiggle-recovered.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      /* storage unavailable */
    }
  };

  render() {
    if (!this.state.error) return this.props.children;

    const button = "rounded-lg px-4 py-2 text-sm font-medium text-neutral-100";
    return (
      <div className="flex h-full min-h-screen items-center justify-center bg-neutral-950 p-6">
        <div
          role="alert"
          className="max-w-md rounded-2xl bg-neutral-900 p-6 text-neutral-200 shadow-2xl"
        >
          <h1 className="mb-2 text-lg font-semibold">Something went wrong</h1>
          <p className="mb-5 text-sm text-neutral-400">
            Squiggle hit an unexpected error. Your board is saved in this
            browser, so reloading should bring it back.
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              onClick={this.downloadBoard}
              className={`${button} bg-neutral-700 hover:bg-neutral-600`}
            >
              Download my board
            </button>
            <button
              autoFocus
              onClick={() => window.location.reload()}
              className={`${button} bg-indigo-600 hover:bg-indigo-500`}
            >
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
