import { Canvas } from "./canvas/Canvas";
import { ScrollBackButton } from "./components/ScrollBackButton";
import { Toolbar } from "./components/Toolbar";
import { UndoRedoButtons } from "./components/UndoRedoButtons";
import { ZoomControls } from "./components/ZoomControls";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { TextEditor } from "./components/TextEditor";
import { MainMenu } from "./components/MainMenu";
import { useAutosave } from "./hooks/useAutosave";
import { useWheelGuard } from "./hooks/useWheelGuard";
import { LoadFromLinkDialog } from "./components/LoadFromLinkDialog";
import { ShareButton } from "./components/ShareButton";
import { Toast } from "./components/Toast";
import {
  CommandPalette,
  CommandPaletteButton,
} from "./components/CommandPalette";
import { StylePanel } from "./components/StylePanel";

export default function App() {
  useKeyboardShortcuts();
  useAutosave();
  useWheelGuard();

  return (
    <>
      <Canvas />
      <Toolbar />
      <MainMenu />
      <ShareButton />
      <StylePanel />
      <CommandPaletteButton />
      <CommandPalette />
      <Toast />
      <LoadFromLinkDialog />
      <div className="fixed bottom-4 left-4 z-10 flex items-center gap-2">
        <ZoomControls />
        <UndoRedoButtons />
      </div>
      <ScrollBackButton />
      <TextEditor />
    </>
  );
}
