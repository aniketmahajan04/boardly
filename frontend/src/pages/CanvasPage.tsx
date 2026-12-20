import { useCallback, useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ModeToggle } from "../components/mode-toggle";
import { Button } from "../components/ui/button";
import { Canvas, useCanvasElements, type ElementDto } from "../modules/canvas";
import { createCollaborationClient } from "../modules/canvas/collaborationClient";
import { TOKEN_KEY } from "../services/api";
import { drawingsService } from "../services/drawings";

/**
 * Full-viewport whiteboard backed by the HTTP drawings API.
 */
export default function CanvasPage() {
  const { drawingId: requestedDrawingId } = useParams();
  const [drawingId, setDrawingId] = useState<string | null>(null);
  const [initialElements, setInitialElements] = useState<ElementDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const elementsRef = useRef<ElementDto[]>([]);
  useEffect(() => {
    let cancelled = false;
    setDrawingId(null);
    setInitialElements(null);
    setLoadError(null);
    (async () => {
      try {
        const drawing = requestedDrawingId
          ? await drawingsService.get(requestedDrawingId)
          : await (async () => {
              const drawings = await drawingsService.list();
              const summary =
                drawings[0] ?? (await drawingsService.create("My canvas"));
              return drawingsService.get(summary.id);
            })();
        if (!cancelled) {
          setDrawingId(drawing.id);
          elementsRef.current = drawing.elements ?? [];
          setInitialElements(drawing.elements ?? []);
        }
      } catch {
        if (!cancelled) {
          setLoadError(
            "Could not load this canvas. Check your access and backend connection.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [requestedDrawingId]);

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
  const {
    elements,
    commitElement,
    applyRemoteUpdate,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useCanvasElements(initialElements);
  const saveQueueRef = useRef(Promise.resolve());
  const collaborationRef = useRef<
    ReturnType<typeof createCollaborationClient> | null
  >(null);
  const [shareStatus, setShareStatus] = useState("Copy collaboration link");
  elementsRef.current = elements;

  useEffect(() => {
    const jwt = localStorage.getItem(TOKEN_KEY);
    if (!jwt) return;
    const backendUrl = import.meta.env.VITE_BACKEND_URL || window.location.origin;
    // SockJS requires an HTTP(S) endpoint URL and negotiates the WebSocket
    // transport itself. Passing ws(s) here fails before the STOMP connection.
    const wsUrl = `${backendUrl.replace(/\/$/, "")}/ws`;
    const client = createCollaborationClient({
      url: wsUrl,
      roomId: drawingId,
      jwt,
      onElements: (incoming) => {
        const merged = elementsRef.current.slice();
        for (const element of incoming) {
          const index = merged.findIndex((item) => item.id === element.id);
          if (index < 0) merged.push(element);
          else if (element.version > merged[index].version) merged[index] = element;
        }
        elementsRef.current = merged;
        applyRemoteUpdate(incoming);
      },
      onCursor: () => undefined,
    });
    collaborationRef.current = client;
    void client.activate();
    return () => {
      collaborationRef.current = null;
      void client.deactivate();
    };
  }, [applyRemoteUpdate, drawingId, elementsRef]);

  const handleShare = useCallback(async () => {
    try {
      await drawingsService.setPublic(drawingId, true);
      const link = `${window.location.origin}/canvas/${drawingId}`;
      await navigator.clipboard.writeText(link);
      setShareStatus("Link copied");
      window.setTimeout(() => setShareStatus("Copy collaboration link"), 2200);
    } catch {
      setShareStatus("Could not copy link");
      window.setTimeout(() => setShareStatus("Copy collaboration link"), 2200);
    }
  }, [drawingId]);

  const handleCommit = useCallback(
    (element: ElementDto, done: boolean) => {
      commitElement(element, done);
      if (done) {
        const next = elementsRef.current.slice();
        const index = next.findIndex((item) => item.id === element.id);
        if (index === -1) next.push(element);
        else if (element.version >= next[index].version) next[index] = element;
        elementsRef.current = next;
        const sentToCollaboration = collaborationRef.current?.publishElements([element]);
        if (!sentToCollaboration) {
          saveQueueRef.current = saveQueueRef.current
            .catch(() => undefined)
            .then(() => drawingsService.saveElements(drawingId, next))
            .then(() => undefined)
            .catch(() => undefined);
        }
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
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Copy className="mr-2 size-4" />
            {shareStatus}
          </Button>
          <ModeToggle />
        </div>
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
