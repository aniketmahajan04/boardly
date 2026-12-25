import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import rough from "roughjs";
import type { RoughCanvas } from "roughjs/bin/canvas";
import { TooltipProvider } from "../../components/ui/tooltip";
import { PropertiesPanel } from "./PropertiesPanel";
import { Toolbar } from "./Toolbar";
import { ZoomControls } from "./ZoomControls";
import {
  clampZoom,
  useCanvasInteraction,
} from "./hooks/useCanvasInteraction";
import {
  DEFAULT_STROKE_TOKEN,
  TEXT_LINE_HEIGHT,
  createColorResolver,
  getTextFontFamily,
  getTextFontSize,
  readThemeCanvasColors,
  renderCanvasScene,
  resolveFillForMode,
  getFillMode,
} from "./render/drawElement";
import type {
  CanvasProps,
  ElementDto,
  ElementStyle,
  ToolType,
  Viewport,
} from "./types";

const ZOOM_STEP = 1.15;
const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };

const DEFAULT_STYLE: Omit<ElementStyle, "seed"> = {
  stroke: DEFAULT_STROKE_TOKEN,
  strokeWidth: 4,
  fill: null,
  opacity: 1,
  sketchy: false,
};

interface LocalHistoryEntry {
  undoTo: ElementDto | null;
  redoTo: ElementDto;
}

/**
 * Controlled Excalidraw-like whiteboard surface with theme-aware rendering,
 * floating chrome, and pointer-driven draw / select / resize / erase.
 */
export function Canvas({
  elements,
  onElementCommit,
  readOnly = false,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const draftRef = useRef<ElementDto | null>(null);
  const pendingCommitsRef = useRef<Map<string, ElementDto>>(new Map());
  const eraserHoverIdRef = useRef<string | null>(null);
  const roughRef = useRef<RoughCanvas | null>(null);
  const colorResolverRef = useRef(createColorResolver(null));
  const themeColorsRef = useRef(readThemeCanvasColors(colorResolverRef.current));
  const rafRef = useRef<number | null>(null);
  const paintFrameRef = useRef<() => void>(() => undefined);
  const needsRedrawRef = useRef(true);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const localHistoryRef = useRef<{
    undo: LocalHistoryEntry[];
    redo: LocalHistoryEntry[];
  }>({ undo: [], redo: [] });

  const [tool, setTool] = useState<ToolType>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [textEditor, setTextEditor] = useState<ElementDto | null>(null);
  const [viewport, setViewport] = useState<Viewport>(DEFAULT_VIEWPORT);
  const [activeStyle, setActiveStyle] =
    useState<Omit<ElementStyle, "seed">>(DEFAULT_STYLE);
  const [cursor, setCursor] = useState("default");
  const [localCanUndo, setLocalCanUndo] = useState(false);
  const [localCanRedo, setLocalCanRedo] = useState(false);

  const usesExternalHistory = typeof onUndo === "function";

  const requestRedraw = useCallback(() => {
    needsRedrawRef.current = true;
  }, []);
  // The canvas uses an inline cursor for hover feedback, which overrides the
  // toolbar's CSS cursor class. Update it on tool switches as well as pointer
  // movement so the cursor changes immediately when a tool is selected.
  useEffect(() => {
    if (readOnly) {
      setCursor("default");
    } else if (tool === "eraser") {
      setCursor('url("/cursors/eraser.png") 4 20, crosshair');
    } else if (tool === "text") {
      setCursor("text");
    } else {
      setCursor(tool === "select" ? "default" : "crosshair");
    }
    eraserHoverIdRef.current = null;
    requestRedraw();
  }, [readOnly, requestRedraw, tool]);


  const syncLocalHistoryFlags = useCallback(() => {
    if (usesExternalHistory) return;
    setLocalCanUndo(localHistoryRef.current.undo.length > 0);
    setLocalCanRedo(localHistoryRef.current.redo.length > 0);
  }, [usesExternalHistory]);

  const recordLocalHistory = useCallback(
    (before: ElementDto | null, after: ElementDto) => {
      if (usesExternalHistory) return;
      localHistoryRef.current.undo.push({ undoTo: before, redoTo: after });
      if (localHistoryRef.current.undo.length > 100) {
        localHistoryRef.current.undo.shift();
      }
      localHistoryRef.current.redo = [];
      syncLocalHistoryFlags();
    },
    [syncLocalHistoryFlags, usesExternalHistory],
  );

  const findWorkingElement = useCallback(
    (id: string): ElementDto | null => {
      const pending = pendingCommitsRef.current.get(id);
      const base = elements.find((el) => el.id === id) ?? null;
      if (pending && (!base || pending.version >= base.version)) {
        return pending;
      }
      return base;
    },
    [elements],
  );

  const handleInternalUndo = useCallback(() => {
    const entry = localHistoryRef.current.undo.pop();
    if (!entry) return;

    const current = findWorkingElement(entry.redoTo.id);
    const nextVersion = (current?.version ?? entry.redoTo.version) + 1;
    const restored: ElementDto =
      entry.undoTo === null
        ? {
          ...(current ?? entry.redoTo),
          deleted: true,
          version: nextVersion,
          updatedAt: Date.now(),
        }
        : {
          ...entry.undoTo,
          version: nextVersion,
          updatedAt: Date.now(),
        };

    pendingCommitsRef.current.set(restored.id, restored);
    localHistoryRef.current.redo.push(entry);
    syncLocalHistoryFlags();
    if (selectedId === restored.id && restored.deleted) {
      setSelectedId(null);
    }
    onElementCommit(restored, true);
    requestRedraw();
  }, [
    findWorkingElement,
    onElementCommit,
    requestRedraw,
    selectedId,
    syncLocalHistoryFlags,
  ]);

  const handleInternalRedo = useCallback(() => {
    const entry = localHistoryRef.current.redo.pop();
    if (!entry) return;

    const current = findWorkingElement(entry.redoTo.id);
    const nextVersion = (current?.version ?? entry.redoTo.version) + 1;
    const reapplied: ElementDto = {
      ...entry.redoTo,
      version: nextVersion,
      updatedAt: Date.now(),
    };

    pendingCommitsRef.current.set(reapplied.id, reapplied);
    localHistoryRef.current.undo.push(entry);
    syncLocalHistoryFlags();
    onElementCommit(reapplied, true);
    requestRedraw();
  }, [findWorkingElement, onElementCommit, requestRedraw, syncLocalHistoryFlags]);

  const handleUndo = usesExternalHistory ? onUndo! : handleInternalUndo;
  const handleRedo = usesExternalHistory
    ? (onRedo ?? (() => undefined))
    : handleInternalRedo;
  const undoAvailable = usesExternalHistory
    ? Boolean(canUndo)
    : localCanUndo;
  const redoAvailable = usesExternalHistory
    ? Boolean(canRedo)
    : localCanRedo;

  // Drop pending overlays once the controlled props catch up to the same version.
  useEffect(() => {
    for (const [id, pending] of pendingCommitsRef.current) {
      const current = elements.find((el) => el.id === id);
      if (current && current.version >= pending.version) {
        pendingCommitsRef.current.delete(id);
      }
    }
    requestRedraw();
  }, [elements, requestRedraw]);

  useEffect(() => {
    requestRedraw();
  }, [viewport, selectedId, tool, requestRedraw]);

  const syncStyleFromElement = useCallback((style: ElementStyle) => {
    setActiveStyle({
      stroke: style.stroke,
      strokeWidth: style.strokeWidth,
      fill: style.fill,
      opacity: style.opacity,
      sketchy: style.sketchy,
    });
  }, []);

  const paintFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const { width, height, dpr } = sizeRef.current;
    if (width <= 0 || height <= 0) return;

    if (!roughRef.current) {
      roughRef.current = rough.canvas(canvas);
    }

    const pending = pendingCommitsRef.current;
    const draft = draftRef.current;
    const seen = new Set<string>();
    const scene: ElementDto[] = [];

    for (const el of elements) {
      seen.add(el.id);
      const overlay = pending.get(el.id);
      if (draft && draft.id === el.id) {
        scene.push(draft);
      } else if (overlay && overlay.version >= el.version) {
        scene.push(overlay);
      } else {
        scene.push(el);
      }
    }

    for (const [id, overlay] of pending) {
      if (!seen.has(id) && (!draft || draft.id !== id)) {
        scene.push(overlay);
      }
    }

    if (draft && !seen.has(draft.id) && !pending.has(draft.id)) {
      scene.push(draft);
    } else if (draft && pending.has(draft.id) && !seen.has(draft.id)) {
      // Prefer live draft over a stale pending snapshot while drawing.
      const idx = scene.findIndex((el) => el.id === draft.id);
      if (idx >= 0) scene[idx] = draft;
    }

    renderCanvasScene({
      ctx,
      rc: roughRef.current,
      widthCss: width,
      heightCss: height,
      dpr,
      viewport,
      elements: textEditor ? scene.filter((el) => el.id !== textEditor.id) : scene,
      selectedId,
      eraserHoverId: eraserHoverIdRef.current,
      themeColors: themeColorsRef.current,
      resolveColor: colorResolverRef.current.resolve,
    });
  }, [elements, selectedId, textEditor, viewport]);

  // Keep the animation loop stable while always painting the latest scene.
  useEffect(() => {
    paintFrameRef.current = paintFrame;
    requestRedraw();
  }, [paintFrame, requestRedraw]);

  // Retina-aware canvas sizing + continuous dirty-flag RAF loop.
  useLayoutEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    colorResolverRef.current = createColorResolver(container);
    themeColorsRef.current = readThemeCanvasColors(colorResolverRef.current);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));

      sizeRef.current = { width, height, dpr };
      const pixelWidth = Math.floor(width * dpr);
      const pixelHeight = Math.floor(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      roughRef.current = rough.canvas(canvas);
      needsRedrawRef.current = true;
    };

    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const loop = () => {
      if (needsRedrawRef.current) {
        needsRedrawRef.current = false;
        paintFrameRef.current();
      }
      rafRef.current = window.requestAnimationFrame(loop);
    };
    rafRef.current = window.requestAnimationFrame(loop);

    return () => {
      ro.disconnect();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // Invalidate resolved colors immediately when light/dark theme tokens change.
  useEffect(() => {
    const root = document.documentElement;
    const refreshTheme = () => {
      colorResolverRef.current.invalidate();
      themeColorsRef.current = readThemeCanvasColors(colorResolverRef.current);
      // Keep default ink token in sync when the user hasn't overridden stroke.
      setActiveStyle((prev) =>
        prev.stroke === DEFAULT_STROKE_TOKEN
          ? { ...prev, stroke: DEFAULT_STROKE_TOKEN }
          : prev,
      );
      requestRedraw();
    };

    const mo = new MutationObserver(refreshTheme);
    mo.observe(root, { attributes: true, attributeFilter: ["class", "style"] });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", refreshTheme);

    let active = true;
    document.fonts?.ready.then(() => {
      if (active) requestRedraw();
    });

    return () => {
      active = false;
      mo.disconnect();
      media.removeEventListener("change", refreshTheme);
    };
  }, [requestRedraw]);

  const interaction = useCanvasInteraction({
    canvasRef,
    elements,
    tool,
    setTool,
    activeStyle,
    syncStyleFromElement,
    selectedId,
    setSelectedId,
    viewport,
    setViewport,
    onElementCommit,
    isEditingText: Boolean(textEditor),
    onTextFinish: () => finishTextEditor(true),
    onTextStart: (element) => {
      // Commit any existing non-empty text editor before opening a new one.
      if (textEditor) {
        const previous = draftRef.current?.id === textEditor.id
          ? draftRef.current
          : textEditor;
        if (previous.text?.trim()) {
          const committed: ElementDto = {
            ...previous,
            version: 1,
            updatedAt: Date.now(),
          };
          pendingCommitsRef.current.set(committed.id, committed);
          recordLocalHistory(null, committed);
          onElementCommit(committed, true);
        }
      }
      draftRef.current = element;
      setTextEditor(element);
    },
    onUndo: handleUndo,
    onRedo: handleRedo,
    recordLocalHistory,
    readOnly,
    draftRef,
    pendingCommitsRef,
    eraserHoverIdRef,
    requestRedraw,
    onCursorChange: setCursor,
  });

  const updateTextEditor = (text: string) => {
    if (!textEditor) return;
    const fontSize = Math.max(16, textEditor.style.strokeWidth * 4);
    const lines = text.split("\n");
    const updated: ElementDto = {
      ...textEditor,
      text,
      w: Math.max(...lines.map((line) => line.length), 1) * fontSize * 0.62,
      h: lines.length * fontSize * TEXT_LINE_HEIGHT,
    };
    draftRef.current = updated;
    setTextEditor(updated);
    requestRedraw();
  };

  const finishTextEditor = (commit: boolean) => {
    if (!textEditor) return;
    const edited = draftRef.current?.id === textEditor.id
      ? draftRef.current
      : textEditor;
    draftRef.current = null;
    setTextEditor(null);
    if (commit && edited.text?.trim()) {
      const finalElement: ElementDto = {
        ...edited,
        version: 1,
        updatedAt: Date.now(),
      };
      pendingCommitsRef.current.set(finalElement.id, finalElement);
      recordLocalHistory(null, finalElement);
      onElementCommit(finalElement, true);
      setSelectedId(finalElement.id);
    }
    setTool("select");
    requestRedraw();
  };

  useLayoutEffect(() => {
    if (textEditor) textInputRef.current?.focus();
  }, [textEditor?.id]);

  const selectedElement = useMemo(() => {
    if (!selectedId) return null;
    return findWorkingElement(selectedId);
  }, [findWorkingElement, selectedId]);

  const panelVisible =
    !readOnly &&
    (tool !== "select" && tool !== "eraser"
      ? true
      : Boolean(selectedElement && !selectedElement.deleted));

  const panelStyle = selectedElement?.style
    ? {
      stroke: selectedElement.style.stroke,
      strokeWidth: selectedElement.style.strokeWidth,
      fill: selectedElement.style.fill,
      opacity: selectedElement.style.opacity,
      sketchy: selectedElement.style.sketchy,
    }
    : activeStyle;

  const isTextTarget =
    tool === "text" ||
    Boolean(textEditor) ||
    selectedElement?.type === "text";

  const activeTextFontSize =
    selectedElement?.type === "text"
      ? getTextFontSize(selectedElement)
      : textEditor
        ? getTextFontSize(textEditor)
        : undefined;

  const supportsFill =
    tool === "rect" ||
    tool === "ellipse" ||
    selectedElement?.type === "rect" ||
    selectedElement?.type === "ellipse";

  const applyStylePatch = useCallback(
    (patch: Partial<ElementStyle>, done: boolean) => {
      setActiveStyle((prev) => {
        const next = { ...prev, ...patch };
        // Keep soft fills tied to the active stroke token when stroke changes.
        if (patch.stroke !== undefined && next.fill) {
          next.fill = resolveFillForMode(getFillMode(next.fill), next.stroke);
        }
        return next;
      });

      if (!selectedId) {
        requestRedraw();
        return;
      }

      const current = findWorkingElement(selectedId);
      if (!current || current.deleted) return;

      let nextFill = patch.fill !== undefined ? patch.fill : current.style.fill;
      const nextStroke = patch.stroke ?? current.style.stroke;
      if (patch.stroke !== undefined && nextFill) {
        nextFill = resolveFillForMode(getFillMode(nextFill), nextStroke);
      }

      const updated: ElementDto = {
        ...current,
        style: {
          ...current.style,
          ...patch,
          stroke: nextStroke,
          fill: nextFill,
        },
        version: current.version + 1,
        updatedAt: Date.now(),
      };

      // Update text box bounds immediately when a SM / MD / XL size preset is chosen.
      if (current.type === "text" && patch.strokeWidth !== undefined) {
        const fontSize = Math.max(16, patch.strokeWidth * 4);
        const lines = (current.text ?? "").split("\n");
        updated.w = Math.max(...lines.map((line) => line.length), 1) * fontSize * 0.62;
        updated.h = lines.length * fontSize * TEXT_LINE_HEIGHT;
      }

      if (done) {
        pendingCommitsRef.current.set(updated.id, updated);
        recordLocalHistory(current, updated);
      } else {
        draftRef.current = updated;
      }

      onElementCommit(updated, done);
      if (done) {
        draftRef.current = null;
      }
      requestRedraw();
    },
    [
      findWorkingElement,
      onElementCommit,
      recordLocalHistory,
      requestRedraw,
      selectedId,
    ],
  );

  const handleToggleSketchy = useCallback(() => {
    applyStylePatch({ sketchy: !activeStyle.sketchy }, true);
  }, [activeStyle.sketchy, applyStylePatch]);

  const zoomAroundCenter = useCallback(
    (nextZoom: number) => {
      const { width, height } = sizeRef.current;
      const cx = width / 2;
      const cy = height / 2;
      setViewport((prev) => {
        const zoom = clampZoom(nextZoom);
        const ratio = zoom / prev.zoom;
        return {
          x: cx - (cx - prev.x) * ratio,
          y: cy - (cy - prev.y) * ratio,
          zoom,
        };
      });
    },
    [],
  );

  return (
    <TooltipProvider delay={250}>
      <div
        ref={containerRef}
        className="relative h-full w-full min-h-0 overflow-hidden bg-background text-foreground touch-none"
      // className={cn(
      //   "relative h-full w-full min-h-0 overflow-hidden bg-background text-foreground touch-none",
      //   readOnly ? "cursor-default" : TOOL_CURSOR_CLASS[tool],
      // )}
      >
        <canvas
          ref={canvasRef}
          aria-label="Whiteboard canvas"
          role="img"
          className="absolute inset-0 block h-full w-full touch-none"
          style={{ cursor }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={interaction.onPointerDown}
          onPointerMove={interaction.onPointerMove}
          onPointerUp={interaction.onPointerUp}
          onPointerCancel={interaction.onPointerCancel}
        />

        {textEditor && (
          <textarea
            ref={textInputRef}
            aria-label="Text element"
            onPointerDown={(event) => event.stopPropagation()}
            value={textEditor.text ?? ""}
            onChange={(event) => updateTextEditor(event.target.value)}
            onBlur={() => finishTextEditor(true)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                finishTextEditor(false);
              }
            }}
            className="absolute z-10 resize-none overflow-hidden border border-primary/50 bg-transparent p-0 outline-none"
            style={{
              left: viewport.x + textEditor.x * viewport.zoom,
              top: viewport.y + textEditor.y * viewport.zoom,
              width: Math.max(80, textEditor.w * viewport.zoom + 4),
              height: Math.max(32, textEditor.h * viewport.zoom + 4),
              color: textEditor.style.stroke,
              caretColor: textEditor.style.stroke,
              fontSize: `${getTextFontSize(textEditor) * viewport.zoom}px`,
              lineHeight: TEXT_LINE_HEIGHT,
              fontFamily: getTextFontFamily(textEditor.style.sketchy),
              whiteSpace: "pre",
            }}
          />
        )}

        <Toolbar
          tool={tool}
          onToolChange={setTool}
          sketchy={activeStyle.sketchy}
          onToggleSketchy={handleToggleSketchy}
          readOnly={readOnly}
        />

        <PropertiesPanel
          visible={panelVisible}
          style={panelStyle}
          supportsFill={supportsFill}
          isTextTarget={isTextTarget}
          activeTextFontSize={activeTextFontSize}
          onStyleChange={applyStylePatch}
        />

        <ZoomControls
          zoom={viewport.zoom}
          canUndo={undoAvailable}
          canRedo={redoAvailable}
          readOnly={readOnly}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onZoomIn={() => zoomAroundCenter(viewport.zoom * ZOOM_STEP)}
          onZoomOut={() => zoomAroundCenter(viewport.zoom / ZOOM_STEP)}
          onResetZoom={() =>
            setViewport((prev) => ({ ...prev, zoom: 1, x: 0, y: 0 }))
          }
        />
      </div>
    </TooltipProvider>
  );
}
