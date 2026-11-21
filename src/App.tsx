import { Canvas } from "./canvas/Canvas";
import { ScrollBackButton } from "./components/ScrollBackButton";
import { Toolbar } from "./components/Toolbar";
import { ZoomControls } from "./components/ZoomControls";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";

export default function App() {
  useKeyboardShortcuts();

  return (
    <>
      <Canvas />
      <Toolbar />
      <ZoomControls />
      <ScrollBackButton />
    </>
  );
}
