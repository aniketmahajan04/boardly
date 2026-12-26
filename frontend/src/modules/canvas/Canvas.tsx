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
import { TextEditorOverlay } from "./TextEditorOverlay";
import { Toolbar } from "./Toolbar";
import { ZoomControls } from "./ZoomControls";
import { findTopElementAt } from "./geometry";
import { clampZoom, useCanvasInteraction } from "./hooks/useCanvasInteraction";
import { useLocalHistory } from "./hooks/useLocalHistory";
import {
  DEFAULT_STICKY_FILL,
  DEFAULT_STROKE_TOKEN,
  STICKY_DEFAULT_SIZE,
  TEXT_LINE_HEIGHT,
  createColorResolver,
  getFillMode,
  getTextFontSize,
  readThemeCanvasColors,
  renderCanvasScene,
  resolveFillForMode,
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

/** Estimates the bounding box of a plain text element from its lines and font size. */
function measureTextBounds(text: string, strokeWidth: number): { w: number; h: number } {
  const fontSize = Math.max(16, strokeWidth * 4);
  const lines = text.split("\n");
  return {
    w: Math.max(...lines.map((line) => line.length), 1) * fontSize * 0.62,
    h: lines.length * fontSize * TEXT_LINE_HEIGHT,
  };
}

/** Merges controlled elements with optimistic pending commits and any active draft. */
function buildSceneElements(
  elements: readonly ElementDto[],
  pending: Map<string, ElementDto>,
  draft: ElementDto | null,
): ElementDto[] {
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

  if (draft && !seen.has(draft.id)) {
    const idx = scene.findIndex((el) => el.id === draft.id);
    if (idx >= 0) scene[idx] = draft;
    else scene.push(draft);
  }

  return scene;
}

/** Returns the default CSS cursor name for a given active tool. */
function getToolCursor(tool: ToolType, readOnly: boolean): string {
  if (readOnly) return "default";
  if (tool === "eraser") return 'url("/cursors/eraser.png") 4 20, crosshair';
  if (tool === "text") return "text";
  return tool === "select" ? "default" : "crosshair";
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
  const draftRef = useRef<ElementDto | null>(null);
  const pendingCommitsRef = useRef<Map<string, ElementDto>>(new Map());
  const eraserHoverIdRef = useRef<string | null>(null);
  const textEditorOriginRef = useRef<ElementDto | null>(null);
  const roughRef = useRef<RoughCanvas | null>(null);
  const colorResolverRef = useRef(createColorResolver(null));
  const themeColorsRef = useRef(readThemeCanvasColors(colorResolverRef.current));
  const rafRef = useRef<number | null>(null);
  const paintFrameRef = useRef<() => void>(() => undefined);
  const needsRedrawRef = useRef(true);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });

  const [tool, setTool] = useState<ToolType>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [textEditor, setTextEditor] = useState<ElementDto | null>(null);
  const [viewport, setViewport] = useState<Viewport>(DEFAULT_VIEWPORT);
  const [activeStyle, setActiveStyle] =
    useState<Omit<ElementStyle, "seed">>(DEFAULT_STYLE);
  const [cursor, setCursor] = useState("default");
  const [showMinimap, setShowMinimap] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  const requestRedraw = useCallback(() => {
    needsRedrawRef.current = true;
  }, []);

  const findWorkingElement = useCallback(
    (id: string): ElementDto | null => {
      const pending = pendingCommitsRef.current.get(id);
      const base = elements.find((el) => el.id === id) ?? null;
      if (pending && (!base || pending.version >= base.version)) return pending;
      return base;
    },
    [elements],
  );

  const {
    recordLocalHistory,
    handleUndo,
    handleRedo,
    undoAvailable,
    redoAvailable,
  } = useLocalHistory({
    findWorkingElement,
    pendingCommitsRef,
    selectedId,
    setSelectedId,
    onElementCommit,
    requestRedraw,
    externalUndo: onUndo,
    externalRedo: onRedo,
    externalCanUndo: canUndo,
    externalCanRedo: canRedo,
  });

  // Update inline cursor immediately whenever tool or readOnly state changes.
  useEffect(() => {
    setCursor(getToolCursor(tool, readOnly));
    eraserHoverIdRef.current = null;
    requestRedraw();
  }, [readOnly, requestRedraw, tool]);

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

    const scene = buildSceneElements(
      elements,
      pendingCommitsRef.current,
      draftRef.current,
    );

    renderCanvasScene({
      ctx,
      rc: roughRef.current,
      widthCss: width,
      heightCss: height,
      dpr,
      viewport,
      elements:
        textEditor?.type === "text"
          ? scene.filter((el) => el.id !== textEditor.id)
          : scene,
      selectedId,
      editingElementId: textEditor?.type === "sticky" ? textEditor.id : null,
      eraserHoverId: eraserHoverIdRef.current,
      themeColors: themeColorsRef.current,
      resolveColor: colorResolverRef.current.resolve,
    });
  }, [elements, selectedId, textEditor, viewport]);

  useEffect(() => {
    paintFrameRef.current = paintFrame;
    requestRedraw();
  }, [paintFrame, requestRedraw]);

  // Retina-aware canvas sizing and dirty-flag requestAnimationFrame loop.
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

  // Refresh resolved canvas colors when theme or webfonts change.
  useEffect(() => {
    const root = document.documentElement;
    const refreshTheme = () => {
      colorResolverRef.current.invalidate();
      themeColorsRef.current = readThemeCanvasColors(colorResolverRef.current);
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

  const finishTextEditor = useCallback(
    (commit: boolean) => {
      if (!textEditor) return;
      const edited =
        draftRef.current?.id === textEditor.id ? draftRef.current : textEditor;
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
    },
    [onElementCommit, recordLocalHistory, requestRedraw, textEditor],
  );

  const handleTextStart = useCallback(
    (element: ElementDto) => {
      if (textEditor) {
        const previous =
          draftRef.current?.id === textEditor.id ? draftRef.current : textEditor;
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
    [onElementCommit, recordLocalHistory, textEditor],
  );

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
    onTextStart: handleTextStart,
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

  const updateTextEditor = useCallback(
    (text: string) => {
      if (!textEditor) return;
      const updated: ElementDto =
        textEditor.type === "sticky"
          ? { ...textEditor, text }
          : {
              ...textEditor,
              text,
              ...measureTextBounds(text, textEditor.style.strokeWidth),
            };
      draftRef.current = updated;
      setTextEditor(updated);
      requestRedraw();
    },
    [requestRedraw, textEditor],
  );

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

  const selectedElement = useMemo(
    () => (selectedId ? findWorkingElement(selectedId) : null),
    [findWorkingElement, selectedId],
  );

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

      const nextStroke = patch.stroke ?? current.style.stroke;
      let nextFill = patch.fill !== undefined ? patch.fill : current.style.fill;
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

      if (current.type === "text" && patch.strokeWidth !== undefined) {
        const bounds = measureTextBounds(current.text ?? "", patch.strokeWidth);
        updated.w = bounds.w;
        updated.h = bounds.h;
      }

      if (done) {
        pendingCommitsRef.current.set(updated.id, updated);
        recordLocalHistory(current, updated);
      } else {
        draftRef.current = updated;
      }

      onElementCommit(updated, done);
      if (done) draftRef.current = null;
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

  const zoomAroundCenter = useCallback((nextZoom: number) => {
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
  }, []);

  return (
    <TooltipProvider delay={250}>
      <div
        ref={containerRef}
        className="relative h-full w-full min-h-0 overflow-hidden bg-background text-foreground touch-none"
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
          <TextEditorOverlay
            element={textEditor}
            viewport={viewport}
            onChange={updateTextEditor}
            onFinish={finishTextEditor}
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
