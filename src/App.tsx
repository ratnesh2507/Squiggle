import { Canvas } from "./canvas/Canvas";
import { Toolbar } from "./components/Toolbar";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";

export default function App() {
  useKeyboardShortcuts();

  return (
    <>
      <Canvas />
      <Toolbar />
    </>
  );
}
