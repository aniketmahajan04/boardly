import { Link } from "react-router-dom";
import { ModeToggle } from "../components/mode-toggle";
import { Button } from "../components/ui/button";
import { Canvas, useCanvasElements } from "../modules/canvas";

/**
 * Full-viewport whiteboard playground wired to the controlled Canvas API
 * and local undo/redo via useCanvasElements (no networking).
 */
export default function CanvasPage() {
  const {
    elements,
    commitElement,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useCanvasElements();

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" className="font-semibold">
            <Link to="/">Boardly</Link>
          </Button>
          <span className="hidden text-sm text-muted-foreground sm:inline">
            Whiteboard
          </span>
        </div>
        <ModeToggle />
      </header>

      <main className="relative min-h-0 flex-1">
        <Canvas
          elements={elements}
          onElementCommit={commitElement}
          onUndo={undo}
          onRedo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
        />
      </main>
    </div>
  );
}
