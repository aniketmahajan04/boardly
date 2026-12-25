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
import { Minimap } from "./Minimap";
import { PropertiesPanel } from "./PropertiesPanel";
import { Toolbar } from "./Toolbar";
import { ZoomControls } from "./ZoomControls";
import {
  clampZoom,
  useCanvasInteraction,
} from "./hooks/useCanvasInteraction";
import {
  DEFAULT_STICKY_FILL,
  DEFAULT_STROKE_TOKEN,
  STICKY_DEFAULT_SIZE,
  STICKY_PADDING,
  TEXT_LINE_HEIGHT,
  createColorResolver,
  getTextFontFamily,
  getTextFontSize,
  readThemeCanvasColors,
  renderCanvasScene,
  resolveFillForMode,
  getFillMode,
} from "./render/drawElement";
import { findTopElementAt } from "./geometry";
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
  const textEditorOriginRef = useRef<ElementDto | null>(null);
  const [viewport, setViewport] = useState<Viewport>(DEFAULT_VIEWPORT);
  const [activeStyle, setActiveStyle] =
    useState<Omit<ElementStyle, "seed">>(DEFAULT_STYLE);
  const [cursor, setCursor] = useState("default");
  const [showMinimap, setShowMinimap] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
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
      elements:
        textEditor && textEditor.type === "text"
          ? scene.filter((el) => el.id !== textEditor.id)
          : scene,
      selectedId,
      editingElementId: textEditor?.type === "sticky" ? textEditor.id : null,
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
      setCanvasSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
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

  const handleAddStickyNote = useCallback(() => {
    if (readOnly) return;
    const { width, height } = sizeRef.current;
    const centerWorldX = (width / 2 - viewport.x) / viewport.zoom;
    const centerWorldY = (height / 2 - viewport.y) / viewport.zoom;

    const note: ElementDto = {
      id: crypto.randomUUID(),
      type: "sticky",
      x: centerWorldX - STICKY_DEFAULT_SIZE.w / 2,
      y: centerWorldY - STICKY_DEFAULT_SIZE.h / 2,
      w: STICKY_DEFAULT_SIZE.w,
      h: STICKY_DEFAULT_SIZE.h,
      points: [],
      text: "",
      style: {
        ...activeStyle,
        fill: DEFAULT_STICKY_FILL,
        seed: rough.newSeed(),
      },
      version: 1,
      updatedAt: Date.now(),
      deleted: false,
    };

    pendingCommitsRef.current.set(note.id, note);
    recordLocalHistory(null, note);
    onElementCommit(note, true);
    setSelectedId(note.id);
    setTool("select");
    requestRedraw();
  }, [
    activeStyle,
    onElementCommit,
    readOnly,
    recordLocalHistory,
    requestRedraw,
    viewport,
  ]);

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
    onAddStickyNote: handleAddStickyNote,
    isEditingText: Boolean(textEditor),
    onTextFinish: () => finishTextEditor(true),
    onTextStart: (element) => {
      // Commit any existing non-empty text editor before opening a new one.
      if (textEditor) {
        const previous = draftRef.current?.id === textEditor.id
          ? draftRef.current
          : textEditor;
        if (previous.type === "sticky" || previous.text?.trim()) {
          const committed: ElementDto = {
            ...previous,
            version: (textEditorOriginRef.current?.version ?? previous.version) + 1,
            updatedAt: Date.now(),
          };
          pendingCommitsRef.current.set(committed.id, committed);
          recordLocalHistory(textEditorOriginRef.current, committed);
          onElementCommit(committed, true);
        }
      }
      textEditorOriginRef.current = null;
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
    if (textEditor.type === "sticky") {
      const updated: ElementDto = {
        ...textEditor,
        text,
      };
      draftRef.current = updated;
      setTextEditor(updated);
      requestRedraw();
      return;
    }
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
    const origin = textEditorOriginRef.current;
    textEditorOriginRef.current = null;
    draftRef.current = null;
    setTextEditor(null);

    if (commit && (edited.type === "sticky" || edited.text?.trim())) {
      const finalElement: ElementDto = {
        ...edited,
        version: origin ? origin.version + 1 : 1,
        updatedAt: Date.now(),
      };
      pendingCommitsRef.current.set(finalElement.id, finalElement);
      recordLocalHistory(origin, finalElement);
      onElementCommit(finalElement, true);
      setSelectedId(finalElement.id);
    }
    setTool("select");
    requestRedraw();
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (readOnly) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const worldPt: [number, number] = [
      (e.clientX - rect.left - viewport.x) / viewport.zoom,
      (e.clientY - rect.top - viewport.y) / viewport.zoom,
    ];
    const hit = findTopElementAt(elements, worldPt, viewport.zoom);
    if (hit && hit.type === "sticky") {
      textEditorOriginRef.current = hit;
      draftRef.current = hit;
      setSelectedId(hit.id);
      setTextEditor(hit);
      requestRedraw();
    }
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

  const isStickyTarget =
    selectedElement?.type === "sticky" || textEditor?.type === "sticky";

  const isTextTarget =
    tool === "text" ||
    textEditor?.type === "text" ||
    selectedElement?.type === "text";

  const activeTextFontSize =
    selectedElement?.type === "text"
      ? getTextFontSize(selectedElement)
      : textEditor?.type === "text"
        ? getTextFontSize(textEditor)
        : undefined;

  const supportsFill =
    tool === "rect" ||
    tool === "ellipse" ||
    tool === "triangle" ||
    selectedElement?.type === "rect" ||
    selectedElement?.type === "ellipse" ||
    selectedElement?.type === "triangle";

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
      if (current.type !== "sticky" && patch.stroke !== undefined && nextFill) {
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
          onDoubleClick={handleCanvasDoubleClick}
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
            className={
              textEditor.type === "sticky"
                ? "absolute z-10 resize-none overflow-hidden border-0 bg-transparent p-0 outline-none"
                : "absolute z-10 resize-none overflow-hidden border border-primary/50 bg-transparent p-0 outline-none"
            }
            style={{
              left:
                viewport.x +
                (textEditor.x + (textEditor.type === "sticky" ? STICKY_PADDING : 0)) *
                  viewport.zoom,
              top:
                viewport.y +
                (textEditor.y + (textEditor.type === "sticky" ? STICKY_PADDING : 0)) *
                  viewport.zoom,
              width:
                textEditor.type === "sticky"
                  ? Math.max(24, (textEditor.w - STICKY_PADDING * 2) * viewport.zoom)
                  : Math.max(80, textEditor.w * viewport.zoom + 4),
              height:
                textEditor.type === "sticky"
                  ? Math.max(24, (textEditor.h - STICKY_PADDING * 2) * viewport.zoom)
                  : Math.max(32, textEditor.h * viewport.zoom + 4),
              color: textEditor.style.stroke,
              caretColor: textEditor.style.stroke,
              fontSize: `${
                (textEditor.type === "sticky"
                  ? Math.max(16, textEditor.style.strokeWidth * 4)
                  : getTextFontSize(textEditor)) * viewport.zoom
              }px`,
              lineHeight: TEXT_LINE_HEIGHT,
              fontFamily: getTextFontFamily(textEditor.style.sketchy),
              whiteSpace: textEditor.type === "sticky" ? "pre-wrap" : "pre",
              overflowWrap: textEditor.type === "sticky" ? "break-word" : "normal",
            }}
          />
        )}

        <Toolbar
          tool={tool}
          onToolChange={setTool}
          onAddStickyNote={handleAddStickyNote}
          sketchy={activeStyle.sketchy}
          onToggleSketchy={handleToggleSketchy}
          readOnly={readOnly}
        />

        <PropertiesPanel
          visible={panelVisible}
          style={panelStyle}
          supportsFill={supportsFill}
          isTextTarget={isTextTarget}
          isStickyTarget={isStickyTarget}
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
          showMinimap={showMinimap}
          onToggleMinimap={() => setShowMinimap((prev) => !prev)}
        />

        {showMinimap && (
          <Minimap
            elements={elements}
            viewport={viewport}
            canvasSize={canvasSize}
            onPanTo={(worldX, worldY) => {
              setViewport((prev) => ({
                ...prev,
                x: canvasSize.width / 2 - worldX * prev.zoom,
                y: canvasSize.height / 2 - worldY * prev.zoom,
              }));
            }}
          />
        )}
      </div>
    </TooltipProvider>
  );
}
