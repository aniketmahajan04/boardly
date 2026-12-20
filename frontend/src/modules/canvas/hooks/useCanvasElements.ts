import { useCallback, useReducer } from "react";
import type { ElementDto } from "../types";

/** Maximum number of undo steps retained in memory. */
const MAX_HISTORY = 100;

/** Single undo/redo record storing element snapshots before and after a local change. */
export interface HistoryEntry {
  /** Element state before the change, or null if the change created a new element. */
  undoTo: ElementDto | null;
  /** Element state produced by the change. */
  redoTo: ElementDto;
}

interface PendingDrag {
  id: string;
  before: ElementDto | null;
}

interface ElementsState {
  elements: ElementDto[];
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  pendingDrag: PendingDrag | null;
}

type ElementsAction =
  | { type: "commit"; el: ElementDto; done: boolean }
  | { type: "remote"; incoming: readonly ElementDto[] }
  | { type: "undo" }
  | { type: "redo" };

/** Inserts or updates an element in the array while preserving order and tombstones. */
function upsertElement(
  list: readonly ElementDto[],
  next: ElementDto,
  requireHigherVersion: boolean,
): ElementDto[] {
  const idx = list.findIndex((item) => item.id === next.id);
  if (idx === -1) {
    return [...list, next];
  }

  const current = list[idx];
  const accepted = requireHigherVersion
    ? next.version > current.version ||
      (next.version === current.version && next.updatedAt > current.updatedAt)
    : next.version >= current.version;

  if (!accepted) {
    return list as ElementDto[];
  }

  const copy = list.slice();
  copy[idx] = next;
  return copy;
}

function elementsReducer(
  state: ElementsState,
  action: ElementsAction,
): ElementsState {
  switch (action.type) {
    case "commit": {
      const { el, done } = action;
      const existing = state.elements.find((item) => item.id === el.id) ?? null;

      if (!done) {
        // Capture the pre-drag snapshot once at the start of a drag gesture.
        const pendingDrag =
          state.pendingDrag && state.pendingDrag.id === el.id
            ? state.pendingDrag
            : { id: el.id, before: existing };

        return {
          ...state,
          elements: upsertElement(state.elements, el, false),
          pendingDrag,
        };
      }

      const before =
        state.pendingDrag && state.pendingDrag.id === el.id
          ? state.pendingDrag.before
          : existing;

      const nextUndo = [
        ...state.undoStack.slice(-(MAX_HISTORY - 1)),
        { undoTo: before, redoTo: el },
      ];

      return {
        elements: upsertElement(state.elements, el, false),
        undoStack: nextUndo,
        redoStack: [],
        pendingDrag: null,
      };
    }

    case "remote": {
      let nextElements = state.elements;
      let changed = false;

      for (const remoteEl of action.incoming) {
        const updated = upsertElement(nextElements, remoteEl, true);
        if (updated !== nextElements) {
          nextElements = updated;
          changed = true;
        }
      }

      return changed ? { ...state, elements: nextElements } : state;
    }

    case "undo": {
      if (state.undoStack.length === 0) return state;

      const entry = state.undoStack[state.undoStack.length - 1];
      const current =
        state.elements.find((item) => item.id === entry.redoTo.id) ?? null;
      const nextVersion = (current?.version ?? entry.redoTo.version) + 1;
      const now = Date.now();

      // Never remove from array: undoing creation converts the element to a tombstone.
      const restored: ElementDto =
        entry.undoTo === null
          ? {
              ...(current ?? entry.redoTo),
              deleted: true,
              version: nextVersion,
              updatedAt: now,
            }
          : {
              ...entry.undoTo,
              version: nextVersion,
              updatedAt: now,
            };

      return {
        elements: upsertElement(state.elements, restored, false),
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, entry],
        pendingDrag: null,
      };
    }

    case "redo": {
      if (state.redoStack.length === 0) return state;

      const entry = state.redoStack[state.redoStack.length - 1];
      const current =
        state.elements.find((item) => item.id === entry.redoTo.id) ?? null;
      const nextVersion = (current?.version ?? entry.redoTo.version) + 1;

      const reapplied: ElementDto = {
        ...entry.redoTo,
        version: nextVersion,
        updatedAt: Date.now(),
      };

      return {
        elements: upsertElement(state.elements, reapplied, false),
        undoStack: [...state.undoStack, entry],
        redoStack: state.redoStack.slice(0, -1),
        pendingDrag: null,
      };
    }
  }
}

/**
 * Manages the whiteboard elements array with tombstone deletes,
 * version-guarded remote updates, and undo/redo history (without storage).
 */
export function useCanvasElements(initialElements: readonly ElementDto[] = []) {
  const [state, dispatch] = useReducer(elementsReducer, initialElements, (init) => ({
    elements: [...init],
    undoStack: [],
    redoStack: [],
    pendingDrag: null,
  }));

  /** Applies local draft (`done=false`) or final (`done=true`) element commits from <Canvas />. */
  const commitElement = useCallback((el: ElementDto, done: boolean) => {
    dispatch({ type: "commit", el, done });
  }, []);

  /** Applies one or many remote updates, accepting each only if its version is strictly higher. */
  const applyRemoteUpdate = useCallback(
    (incoming: ElementDto | readonly ElementDto[]) => {
      const list = Array.isArray(incoming) ? incoming : [incoming];
      dispatch({ type: "remote", incoming: list });
    },
    [],
  );

  /** Reverts the last local edit while bumping element version for sync consistency. */
  const undo = useCallback(() => {
    dispatch({ type: "undo" });
  }, []);

  /** Re-applies the last undone edit while bumping element version for sync consistency. */
  const redo = useCallback(() => {
    dispatch({ type: "redo" });
  }, []);

  return {
    elements: state.elements,
    commitElement,
    applyRemoteUpdate,
    undo,
    redo,
    canUndo: state.undoStack.length > 0,
    canRedo: state.redoStack.length > 0,
  };
}
