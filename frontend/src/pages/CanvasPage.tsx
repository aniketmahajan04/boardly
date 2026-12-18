import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ModeToggle } from "../components/mode-toggle";
import { Button } from "../components/ui/button";
import { Canvas, useCanvasElements, type ElementDto } from "../modules/canvas";
import { drawingsService, type DrawingDetails } from "../services/drawings";

/**
 * Full-viewport whiteboard backed by the HTTP drawings API.
 */
export default function CanvasPage() {
  const [drawingId, setDrawingId] = useState<string | null>(null);
  const [initialElements, setInitialElements] = useState<ElementDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const elementsRef = useRef<ElementDto[]>([]);
  const loadPromiseRef = useRef<Promise<DrawingDetails> | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!loadPromiseRef.current) {
      loadPromiseRef.current = (async () => {
        const drawings = await drawingsService.list();
        const summary =
          drawings[0] ?? (await drawingsService.create("My canvas"));
        return drawingsService.get(summary.id);
      })();
    }
    loadPromiseRef.current
      .then((drawing) => {
        if (!cancelled) {
          setDrawingId(drawing.id);
          elementsRef.current = drawing.elements ?? [];
          setInitialElements(drawing.elements ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Could not load your canvas. Check your sign-in and backend connection.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loadError) {
    return (
      <div className="flex h-dvh items-center justify-center text-destructive">
        {loadError}
      </div>
    );
  }
  if (!drawingId || initialElements === null) {
    return (
      <div className="flex h-dvh items-center justify-center text-muted-foreground">
        Loading canvas…
      </div>
    );
  }

  return (
    <LoadedCanvas
      drawingId={drawingId}
      initialElements={initialElements}
      elementsRef={elementsRef}
    />
  );
}

function LoadedCanvas({
  drawingId,
  initialElements,
  elementsRef,
}: {
  drawingId: string;
  initialElements: ElementDto[];
  elementsRef: React.MutableRefObject<ElementDto[]>;
}) {
  const { elements, commitElement, undo, redo, canUndo, canRedo } =
    useCanvasElements(initialElements);
  const saveQueueRef = useRef(Promise.resolve());
  elementsRef.current = elements;

  const handleCommit = useCallback(
    (element: ElementDto, done: boolean) => {
      commitElement(element, done);
      if (done) {
        const next = elementsRef.current.slice();
        const index = next.findIndex((item) => item.id === element.id);
        if (index === -1) next.push(element);
        else if (element.version >= next[index].version) next[index] = element;
        elementsRef.current = next;
        saveQueueRef.current = saveQueueRef.current
          .catch(() => undefined)
          .then(() => drawingsService.saveElements(drawingId, next))
          .then(() => undefined)
          .catch(() => undefined);
      }
    },
    [commitElement, drawingId, elementsRef],
  );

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
          onElementCommit={handleCommit}
          onUndo={undo}
          onRedo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
        />
      </main>
    </div>
  );
}
