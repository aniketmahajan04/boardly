import { useCallback, useRef, useState } from "react";
import type { ElementDto } from "../types";

const MAX_LOCAL_HISTORY = 100;

interface LocalHistoryEntry {
  undoTo: ElementDto | null;
  redoTo: ElementDto;
}

interface UseLocalHistoryParams {
  findWorkingElement: (id: string) => ElementDto | null;
  pendingCommitsRef: React.MutableRefObject<Map<string, ElementDto>>;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onElementCommit: (el: ElementDto, done: boolean) => void;
  requestRedraw: () => void;
  externalUndo?: () => void;
  externalRedo?: () => void;
  externalCanUndo?: boolean;
  externalCanRedo?: boolean;
}

/**
 * Provides undo/redo state for `<Canvas />`, delegating to external handlers
 * when supplied or maintaining a local per-element history stack otherwise.
 */
export function useLocalHistory({
  findWorkingElement,
  pendingCommitsRef,
  selectedId,
  setSelectedId,
  onElementCommit,
  requestRedraw,
  externalUndo,
  externalRedo,
  externalCanUndo,
  externalCanRedo,
}: UseLocalHistoryParams) {
  const historyRef = useRef<{
    undo: LocalHistoryEntry[];
    redo: LocalHistoryEntry[];
  }>({ undo: [], redo: [] });

  const [localCanUndo, setLocalCanUndo] = useState(false);
  const [localCanRedo, setLocalCanRedo] = useState(false);

  const usesExternalHistory = typeof externalUndo === "function";

  const syncFlags = useCallback(() => {
    if (usesExternalHistory) return;
    setLocalCanUndo(historyRef.current.undo.length > 0);
    setLocalCanRedo(historyRef.current.redo.length > 0);
  }, [usesExternalHistory]);

  const recordLocalHistory = useCallback(
    (before: ElementDto | null, after: ElementDto) => {
      if (usesExternalHistory) return;
      historyRef.current.undo.push({ undoTo: before, redoTo: after });
      if (historyRef.current.undo.length > MAX_LOCAL_HISTORY) {
        historyRef.current.undo.shift();
      }
      historyRef.current.redo = [];
      syncFlags();
    },
    [syncFlags, usesExternalHistory],
  );

  const handleInternalUndo = useCallback(() => {
    const entry = historyRef.current.undo.pop();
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
    historyRef.current.redo.push(entry);
    syncFlags();
    if (selectedId === restored.id && restored.deleted) {
      setSelectedId(null);
    }
    onElementCommit(restored, true);
    requestRedraw();
  }, [
    findWorkingElement,
    onElementCommit,
    pendingCommitsRef,
    requestRedraw,
    selectedId,
    setSelectedId,
    syncFlags,
  ]);

  const handleInternalRedo = useCallback(() => {
    const entry = historyRef.current.redo.pop();
    if (!entry) return;

    const current = findWorkingElement(entry.redoTo.id);
    const nextVersion = (current?.version ?? entry.redoTo.version) + 1;
    const reapplied: ElementDto = {
      ...entry.redoTo,
      version: nextVersion,
      updatedAt: Date.now(),
    };

    pendingCommitsRef.current.set(reapplied.id, reapplied);
    historyRef.current.undo.push(entry);
    syncFlags();
    onElementCommit(reapplied, true);
    requestRedraw();
  }, [
    findWorkingElement,
    onElementCommit,
    pendingCommitsRef,
    requestRedraw,
    syncFlags,
  ]);

  return {
    recordLocalHistory,
    handleUndo: usesExternalHistory ? externalUndo : handleInternalUndo,
    handleRedo: usesExternalHistory
      ? (externalRedo ?? (() => undefined))
      : handleInternalRedo,
    undoAvailable: usesExternalHistory ? Boolean(externalCanUndo) : localCanUndo,
    redoAvailable: usesExternalHistory ? Boolean(externalCanRedo) : localCanRedo,
  };
}
