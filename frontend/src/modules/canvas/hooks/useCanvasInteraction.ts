import { useEffect, useLayoutEffect, useRef } from "react";
import rough from "roughjs";
import {
  findTopElementAt,
  getCursorForHandle,
  getElementBounds,
  hitTestHandle,
  resizeElement,
  translateElement,
} from "../geometry";
import type {
  Bounds,
  ElementDto,
  ElementStyle,
  HandleId,
  Pt,
  ToolType,
  Viewport,
} from "../types";

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 5;
const DRAG_COMMIT_INTERVAL_MS = 50;

/** Clamps zoom factor to supported bounds. */
export function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}

/** Converts screen CSS coordinates (relative to canvas top-left) to world space. */
function screenToWorld(sx: number, sy: number, viewport: Viewport): Pt {
  return [
    (sx - viewport.x) / viewport.zoom,
    (sy - viewport.y) / viewport.zoom,
  ];
}

/** Returns true when keyboard focus is inside a text input or editable control. */
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

type InteractionMode =
  | { kind: "idle" }
  | { kind: "panning"; startScreen: Pt; startViewport: Viewport }
  | {
      kind: "drawing";
      anchorWorld: Pt;
      emittedAny: boolean;
      version: number;
    }
  | {
      kind: "moving";
      startWorld: Pt;
      startEl: ElementDto;
      moved: boolean;
      version: number;
    }
  | {
      kind: "resizing";
      handle: HandleId;
      startEl: ElementDto;
      startBounds: Bounds;
      resized: boolean;
      version: number;
    }
  | { kind: "erasing"; erasedIds: Set<string> };

interface UseCanvasInteractionParams {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  elements: readonly ElementDto[];
  tool: ToolType;
  setTool: (tool: ToolType) => void;
  activeStyle: Omit<ElementStyle, "seed">;
  syncStyleFromElement: (style: ElementStyle) => void;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  viewport: Viewport;
  setViewport: React.Dispatch<React.SetStateAction<Viewport>>;
  onElementCommit: (el: ElementDto, done: boolean) => void;
  onTextStart: (element: ElementDto) => void;
  onAddStickyNote: () => void;
  isEditingText: boolean;
  onTextFinish: () => void;
  onUndo: () => void;
  onRedo: () => void;
  recordLocalHistory: (before: ElementDto | null, after: ElementDto) => void;
  readOnly: boolean;
  draftRef: React.MutableRefObject<ElementDto | null>;
  pendingCommitsRef: React.MutableRefObject<Map<string, ElementDto>>;
  eraserHoverIdRef: React.MutableRefObject<string | null>;
  requestRedraw: () => void;
  onCursorChange: (cursor: string) => void;
}

/**
 * Handles all pointer capture gestures (draw, select, move, resize, erase, pan, pinch),
 * wheel zooming, throttled 50ms element commits, and keyboard shortcuts.
 */
export function useCanvasInteraction(params: UseCanvasInteractionParams) {
  const {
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
    onTextStart,
    onAddStickyNote,
    isEditingText,
    onTextFinish,
    onUndo,
    onRedo,
    recordLocalHistory,
    readOnly,
    draftRef,
    pendingCommitsRef,
    eraserHoverIdRef,
    requestRedraw,
    onCursorChange,
  } = params;

  const modeRef = useRef<InteractionMode>({ kind: "idle" });
  const spacePressedRef = useRef(false);
  const lastEmitTimeRef = useRef(0);
  const activePointersRef = useRef<Map<number, Pt>>(new Map());
  const pinchStartRef = useRef<{ dist: number; mid: Pt; viewport: Viewport } | null>(
    null,
  );

  // Keep latest values in refs so native window/wheel listeners stay bound cleanly.
  const latestRef = useRef({
    elements,
    tool,
    activeStyle,
    selectedId,
    viewport,
    readOnly,
    onElementCommit,
    onTextStart,
    onAddStickyNote,
    isEditingText,
    onTextFinish,
    onUndo,
    onRedo,
    recordLocalHistory,
    setTool,
    setSelectedId,
    setViewport,
    syncStyleFromElement,
  });

  useLayoutEffect(() => {
    latestRef.current = {
      elements,
      tool,
      activeStyle,
      selectedId,
      viewport,
      readOnly,
      onElementCommit,
      onTextStart,
      onAddStickyNote,
      isEditingText,
      onTextFinish,
      onUndo,
      onRedo,
      recordLocalHistory,
      setTool,
      setSelectedId,
      setViewport,
      syncStyleFromElement,
    };
  });

  /** Returns the effective list of elements including any un-synced committed drafts. */
  const getWorkingElements = (): ElementDto[] => {
    const base = latestRef.current.elements;
    const pending = pendingCommitsRef.current;
    if (pending.size === 0) return base as ElementDto[];

    const seen = new Set<string>();
    const merged = base.map((el) => {
      seen.add(el.id);
      const p = pending.get(el.id);
      return p && p.version >= el.version ? p : el;
    });

    for (const [id, p] of pending) {
      if (!seen.has(id)) {
        merged.push(p);
      }
    }
    return merged;
  };

  /** Updates the mouse cursor based on current tool, Space pan state, and hover target. */
  const updateHoverCursor = (worldPt: Pt) => {
    if (spacePressedRef.current) {
      onCursorChange("grab");
      return;
    }

    const { tool: curTool, selectedId: curSel, viewport: curVp, readOnly: ro } =
      latestRef.current;

    if (ro || curTool !== "select") {
      if (eraserHoverIdRef.current !== null && curTool !== "eraser") {
        eraserHoverIdRef.current = null;
        requestRedraw();
      }

      if (curTool === "eraser" && !ro) {
        const hit = findTopElementAt(getWorkingElements(), worldPt, curVp.zoom);
        const nextHoverId = hit?.id ?? null;
        if (eraserHoverIdRef.current !== nextHoverId) {
          eraserHoverIdRef.current = nextHoverId;
          requestRedraw();
        }
        onCursorChange('url("/cursors/eraser.svg") 4 20, crosshair');
      } else if (curTool === "text" && !ro) {
        onCursorChange("text");
      } else {
        onCursorChange(curTool === "select" ? "default" : "crosshair");
      }
      return;
    }

    const working = getWorkingElements();
    if (curSel) {
      const selected = working.find((el) => el.id === curSel && !el.deleted);
      if (selected) {
        const handle = hitTestHandle(getElementBounds(selected), worldPt, curVp.zoom);
        if (handle) {
          onCursorChange(getCursorForHandle(handle));
          return;
        }
      }
    }

    const hovered = findTopElementAt(working, worldPt, curVp.zoom);
    onCursorChange(hovered ? "move" : "default");
  };

  /** Emits a `done=false` update at most once every ~50ms while dragging. */
  const maybeEmitDraft = (
    draft: ElementDto,
    bumpVersion: () => number,
    onEmitted?: () => void,
  ) => {
    const now = performance.now();
    if (now - lastEmitTimeRef.current < DRAG_COMMIT_INTERVAL_MS) return;

    lastEmitTimeRef.current = now;
    const nextVersion = bumpVersion();
    const stamped: ElementDto = {
      ...draft,
      version: nextVersion,
      updatedAt: Date.now(),
    };
    draftRef.current = stamped;
    onEmitted?.();
    latestRef.current.onElementCommit(stamped, false);
  };

  /** Soft-deletes a single element by setting `deleted: true` and bumping version. */
  const softDeleteElement = (el: ElementDto) => {
    if (el.deleted) return;
    const tombstone: ElementDto = {
      ...el,
      deleted: true,
      version: el.version + 1,
      updatedAt: Date.now(),
    };
    pendingCommitsRef.current.set(tombstone.id, tombstone);
    latestRef.current.recordLocalHistory(el, tombstone);
    latestRef.current.onElementCommit(tombstone, true);

    if (latestRef.current.selectedId === el.id) {
      latestRef.current.setSelectedId(null);
    }
    requestRedraw();
  };

  // Native wheel handler for smooth Ctrl/Cmd+wheel zoom and trackpad panning.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * 0.0025);
        latestRef.current.setViewport((prev) => {
          const nextZoom = clampZoom(prev.zoom * factor);
          const ratio = nextZoom / prev.zoom;
          return {
            x: sx - (sx - prev.x) * ratio,
            y: sy - (sy - prev.y) * ratio,
            zoom: nextZoom,
          };
        });
      } else {
        latestRef.current.setViewport((prev) => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };

    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [canvasRef]);

  // Global keyboard shortcuts (tools, delete, undo/redo, Space pan, Escape).
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;

      if (e.code === "Space") {
        // Leave Space functional when keyboard focus is explicitly on a UI button or slider.
        const active = document.activeElement;
        const isControlFocused =
          active instanceof HTMLElement &&
          active !== document.body &&
          active !== canvasRef.current &&
          (active.tagName === "BUTTON" ||
            active.getAttribute("role") === "slider" ||
            active.closest("[role='toolbar']") !== null);

        if (!isControlFocused) {
          e.preventDefault();
          if (!spacePressedRef.current) {
            spacePressedRef.current = true;
            if (modeRef.current.kind === "idle") {
              onCursorChange("grab");
            }
          }
        }
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === "z") {
        e.preventDefault();
        if (latestRef.current.readOnly) return;
        if (e.shiftKey) {
          latestRef.current.onRedo();
        } else {
          latestRef.current.onUndo();
        }
        return;
      }

      if (mod || e.altKey) return;

      if (key === "escape") {
        if (modeRef.current.kind !== "idle") {
          modeRef.current = { kind: "idle" };
          draftRef.current = null;
        }
        latestRef.current.setSelectedId(null);
        requestRedraw();
        return;
      }

      if (key === "v") {
        latestRef.current.setTool("select");
        return;
      }

      if (latestRef.current.readOnly) return;

      switch (key) {
        case "r":
          latestRef.current.setTool("rect");
          break;
        case "o":
          latestRef.current.setTool("ellipse");
          break;
        case "g":
          latestRef.current.setTool("triangle");
          break;
        case "l":
          latestRef.current.setTool("line");
          break;
        case "p":
          latestRef.current.setTool("pencil");
          break;
        case "t":
          latestRef.current.setTool("text");
          break;
        case "n":
          latestRef.current.onAddStickyNote();
          break;
        case "e":
          latestRef.current.setTool("eraser");
          break;
        case "delete":
        case "backspace": {
          const selId = latestRef.current.selectedId;
          if (!selId) break;
          e.preventDefault();
          const target = getWorkingElements().find(
            (el) => el.id === selId && !el.deleted,
          );
          if (target) {
            softDeleteElement(target);
          }
          break;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spacePressedRef.current = false;
        if (modeRef.current.kind === "idle") {
          onCursorChange(
            latestRef.current.tool === "select"
              ? "default"
              : latestRef.current.tool === "eraser"
                ? 'url("/cursors/eraser.svg") 4 20, crosshair'
                : "crosshair",
          );
        }
      }
    };

    const handleBlur = () => {
      spacePressedRef.current = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  });

  const getLocalScreenPoint = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const screenPt = getLocalScreenPoint(e);
    activePointersRef.current.set(e.pointerId, screenPt);

    // Two active pointers initiate touch pinch-to-zoom and cancel any single-finger draft.
    if (activePointersRef.current.size === 2) {
      canvas.setPointerCapture(e.pointerId);
      const [p1, p2] = Array.from(activePointersRef.current.values());
      const dist = Math.max(1, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]));
      const mid: Pt = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      pinchStartRef.current = {
        dist,
        mid,
        viewport: latestRef.current.viewport,
      };
      modeRef.current = { kind: "idle" };
      draftRef.current = null;
      requestRedraw();
      return;
    }

    // Middle mouse button or Space + primary drag pans the viewport.
    if (e.button === 1 || (e.button === 0 && spacePressedRef.current)) {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      modeRef.current = {
        kind: "panning",
        startScreen: screenPt,
        startViewport: latestRef.current.viewport,
      };
      onCursorChange("grabbing");
      return;
    }

    if (e.button !== 0) return;

    const { tool: curTool, viewport: curVp, readOnly: ro, selectedId: curSel } =
      latestRef.current;
    const worldPt = screenToWorld(screenPt[0], screenPt[1], curVp);
    const working = getWorkingElements();

    // Open text editor without capturing the pointer or letting the canvas steal focus back.
    if (!ro && curTool === "text") {
      e.preventDefault();
      // If a text box is already open, clicking the canvas finishes writing and deselects the tool.
      if (latestRef.current.isEditingText) {
        latestRef.current.onTextFinish();
        return;
      }
      const style: ElementStyle = {
        ...latestRef.current.activeStyle,
        seed: rough.newSeed(),
      };
      const fontSize = Math.max(16, style.strokeWidth * 4);
      const element: ElementDto = {
        id: crypto.randomUUID(),
        type: "text",
        x: worldPt[0],
        y: worldPt[1],
        w: fontSize,
        h: fontSize * 1.25,
        points: [],
        text: "",
        style,
        version: 0,
        updatedAt: Date.now(),
        deleted: false,
      };
      latestRef.current.onTextStart(element);
      requestRedraw();
      return;
    }

    canvas.setPointerCapture(e.pointerId);

    if (ro) {
      const hit = findTopElementAt(working, worldPt, curVp.zoom);
      setSelectedId(hit?.id ?? null);
      requestRedraw();
      return;
    }

    if (curTool === "eraser") {
      const erasedIds = new Set<string>();
      const hit = findTopElementAt(working, worldPt, curVp.zoom);
      if (hit) {
        erasedIds.add(hit.id);
        softDeleteElement(hit);
      }
      eraserHoverIdRef.current = null;
      modeRef.current = { kind: "erasing", erasedIds };
      return;
    }

    if (curTool === "select") {
      // Check resize handles of the currently selected element before hitting shapes behind it.
      if (curSel) {
        const selected = working.find((el) => el.id === curSel && !el.deleted);
        if (selected) {
          const bounds = getElementBounds(selected);
          const handle = hitTestHandle(bounds, worldPt, curVp.zoom);
          if (handle) {
            modeRef.current = {
              kind: "resizing",
              handle,
              startEl: selected,
              startBounds: bounds,
              resized: false,
              version: selected.version,
            };
            draftRef.current = selected;
            lastEmitTimeRef.current = performance.now();
            return;
          }
        }
      }

      const hit = findTopElementAt(working, worldPt, curVp.zoom);
      if (hit) {
        setSelectedId(hit.id);
        latestRef.current.syncStyleFromElement(hit.style);
        modeRef.current = {
          kind: "moving",
          startWorld: worldPt,
          startEl: hit,
          moved: false,
          version: hit.version,
        };
        draftRef.current = hit;
        lastEmitTimeRef.current = performance.now();
      } else {
        setSelectedId(null);
        modeRef.current = { kind: "idle" };
      }
      requestRedraw();
      return;
    }

    // Create a new draft element for rect, ellipse, line, or pencil.
    const style: ElementStyle = {
      ...latestRef.current.activeStyle,
      seed: rough.newSeed(),
    };

    const draft: ElementDto = {
      id: crypto.randomUUID(),
      type: curTool,
      x:
        curTool === "rect" || curTool === "ellipse" || curTool === "triangle"
          ? worldPt[0]
          : 0,
      y:
        curTool === "rect" || curTool === "ellipse" || curTool === "triangle"
          ? worldPt[1]
          : 0,
      w: 0,
      h: 0,
      points:
        curTool === "line"
          ? [worldPt, worldPt]
          : curTool === "pencil"
            ? [worldPt]
            : [],
      style,
      version: 0,
      updatedAt: Date.now(),
      deleted: false,
    };

    draftRef.current = draft;
    lastEmitTimeRef.current = performance.now();
    modeRef.current = {
      kind: "drawing",
      anchorWorld: worldPt,
      emittedAny: false,
      version: 0,
    };
    requestRedraw();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screenPt = getLocalScreenPoint(e);
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, screenPt);
    }

    // Handle active 2-finger pinch zoom & pan.
    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const [p1, p2] = Array.from(activePointersRef.current.values());
      const dist = Math.max(1, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]));
      const mid: Pt = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      const start = pinchStartRef.current;

      const nextZoom = clampZoom(start.viewport.zoom * (dist / start.dist));
      const worldAnchor = screenToWorld(start.mid[0], start.mid[1], start.viewport);
      setViewport({
        x: mid[0] - worldAnchor[0] * nextZoom,
        y: mid[1] - worldAnchor[1] * nextZoom,
        zoom: nextZoom,
      });
      return;
    }

    const mode = modeRef.current;
    const worldPt = screenToWorld(
      screenPt[0],
      screenPt[1],
      latestRef.current.viewport,
    );

    if (mode.kind === "idle") {
      updateHoverCursor(worldPt);
      return;
    }

    if (mode.kind === "panning") {
      const dx = screenPt[0] - mode.startScreen[0];
      const dy = screenPt[1] - mode.startScreen[1];
      setViewport({
        ...mode.startViewport,
        x: mode.startViewport.x + dx,
        y: mode.startViewport.y + dy,
      });
      return;
    }

    if (mode.kind === "erasing") {
      const working = getWorkingElements();
      const hit = findTopElementAt(
        working,
        worldPt,
        latestRef.current.viewport.zoom,
      );
      if (hit && !mode.erasedIds.has(hit.id)) {
        mode.erasedIds.add(hit.id);
        softDeleteElement(hit);
      }
      return;
    }

    if (mode.kind === "moving") {
      const dx = worldPt[0] - mode.startWorld[0];
      const dy = worldPt[1] - mode.startWorld[1];
      if (!mode.moved && Math.hypot(dx, dy) < 1e-3) return;
      mode.moved = true;

      const updated = translateElement(mode.startEl, dx, dy);
      draftRef.current = updated;
      requestRedraw();

      maybeEmitDraft(updated, () => {
        mode.version += 1;
        return mode.version;
      });
      return;
    }

    if (mode.kind === "resizing") {
      mode.resized = true;
      const updated = resizeElement(
        mode.startEl,
        mode.startBounds,
        mode.handle,
        worldPt,
      );
      draftRef.current = updated;
      requestRedraw();

      maybeEmitDraft(updated, () => {
        mode.version += 1;
        return mode.version;
      });
      return;
    }

    if (mode.kind === "drawing" && draftRef.current) {
      const draft = draftRef.current;
      let nextDraft: ElementDto = draft;

      if (
        draft.type === "rect" ||
        draft.type === "ellipse" ||
        draft.type === "triangle"
      ) {
        let dx = worldPt[0] - mode.anchorWorld[0];
        let dy = worldPt[1] - mode.anchorWorld[1];
        if (e.shiftKey) {
          const size = Math.max(Math.abs(dx), Math.abs(dy));
          dx = Math.sign(dx || 1) * size;
          dy = Math.sign(dy || 1) * size;
        }
        const x = dx < 0 ? mode.anchorWorld[0] + dx : mode.anchorWorld[0];
        const y = dy < 0 ? mode.anchorWorld[1] + dy : mode.anchorWorld[1];
        nextDraft = {
          ...draft,
          x,
          y,
          w: Math.abs(dx),
          h: Math.abs(dy),
        };
      } else if (draft.type === "line") {
        let endPt: Pt = worldPt;
        if (e.shiftKey) {
          const dx = worldPt[0] - mode.anchorWorld[0];
          const dy = worldPt[1] - mode.anchorWorld[1];
          const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          const dist = Math.hypot(dx, dy);
          endPt = [
            mode.anchorWorld[0] + Math.cos(angle) * dist,
            mode.anchorWorld[1] + Math.sin(angle) * dist,
          ];
        }
        nextDraft = {
          ...draft,
          points: [mode.anchorWorld, endPt],
        };
      } else if (draft.type === "pencil") {
        const last = draft.points[draft.points.length - 1];
        const minDist = 1.5 / latestRef.current.viewport.zoom;
        if (!last || Math.hypot(worldPt[0] - last[0], worldPt[1] - last[1]) >= minDist) {
          nextDraft = {
            ...draft,
            points: [...draft.points, worldPt],
          };
        }
      }

      draftRef.current = nextDraft;
      requestRedraw();

      maybeEmitDraft(
        nextDraft,
        () => {
          mode.version += 1;
          return mode.version;
        },
        () => {
          mode.emittedAny = true;
        },
      );
    }
  };

  const finishInteraction = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const mode = modeRef.current;
    modeRef.current = { kind: "idle" };

    if (mode.kind === "panning") {
      onCursorChange(
        spacePressedRef.current
          ? "grab"
          : latestRef.current.tool === "select"
            ? "default"
            : "crosshair",
      );
      return;
    }

    if (mode.kind === "moving") {
      const draft = draftRef.current;
      draftRef.current = null;
      if (draft && mode.moved) {
        const finalEl: ElementDto = {
          ...draft,
          version: mode.version + 1,
          updatedAt: Date.now(),
        };
        pendingCommitsRef.current.set(finalEl.id, finalEl);
        latestRef.current.recordLocalHistory(mode.startEl, finalEl);
        latestRef.current.onElementCommit(finalEl, true);
      }
      requestRedraw();
      return;
    }

    if (mode.kind === "resizing") {
      const draft = draftRef.current;
      draftRef.current = null;
      if (draft && mode.resized) {
        const finalEl: ElementDto = {
          ...draft,
          version: mode.version + 1,
          updatedAt: Date.now(),
        };
        pendingCommitsRef.current.set(finalEl.id, finalEl);
        latestRef.current.recordLocalHistory(mode.startEl, finalEl);
        latestRef.current.onElementCommit(finalEl, true);
      }
      requestRedraw();
      return;
    }

    if (mode.kind === "drawing") {
      const draft = draftRef.current;
      draftRef.current = null;

      if (draft) {
        const zoom = latestRef.current.viewport.zoom;
        const b = getElementBounds(draft);
        const minWorldSpan = 2 / zoom;
        const hasVisibleSize =
          draft.type === "pencil"
            ? draft.points.length >= 1
            : draft.type === "line"
              ? Math.hypot(
                  (draft.points[1]?.[0] ?? 0) - (draft.points[0]?.[0] ?? 0),
                  (draft.points[1]?.[1] ?? 0) - (draft.points[0]?.[1] ?? 0),
                ) >= minWorldSpan
              : b.w >= minWorldSpan || b.h >= minWorldSpan;

        if (hasVisibleSize) {
          const finalEl: ElementDto = {
            ...draft,
            version: mode.version + 1,
            updatedAt: Date.now(),
          };
          pendingCommitsRef.current.set(finalEl.id, finalEl);
          latestRef.current.recordLocalHistory(null, finalEl);
          latestRef.current.onElementCommit(finalEl, true);
          latestRef.current.setSelectedId(finalEl.id);
          latestRef.current.setTool("select");
        } else if (mode.emittedAny) {
          // If an intermediate draft was already broadcast during a tiny click, tombstone it.
          const cancelled: ElementDto = {
            ...draft,
            deleted: true,
            version: mode.version + 1,
            updatedAt: Date.now(),
          };
          pendingCommitsRef.current.set(cancelled.id, cancelled);
          latestRef.current.onElementCommit(cancelled, true);
        }
      }
      requestRedraw();
    }
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finishInteraction,
    onPointerCancel: finishInteraction,
  };
}
