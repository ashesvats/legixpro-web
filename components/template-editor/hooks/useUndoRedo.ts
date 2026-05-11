'use client';

import { useCallback, useRef, useState } from 'react';
import { useEditorStore } from '../stores/useEditorStore';

type Command = {
  execute: () => void;
  undo: () => void;
  description?: string;
};

interface UseUndoRedoReturn {
  execute: (command: Command) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  historyLength: number;
}

const MAX_HISTORY = 100;

export function useUndoRedo(): UseUndoRedoReturn {
  const setUndoRedo = useEditorStore((s) => s.setUndoRedo);

  const undoStack = useRef<Command[]>([]);
  const redoStack = useRef<Command[]>([]);

  const [, forceUpdate] = useState(0);

  const refresh = useCallback(() => {
    forceUpdate((n) => n + 1);
    setUndoRedo(undoStack.current.length > 0, redoStack.current.length > 0);
  }, [setUndoRedo]);

  const execute = useCallback(
    (command: Command) => {
      command.execute();
      undoStack.current.push(command);
      if (undoStack.current.length > MAX_HISTORY) {
        undoStack.current.shift();
      }
      redoStack.current = []; // clear redo on new action
      refresh();
    },
    [refresh]
  );

  const undo = useCallback(() => {
    const command = undoStack.current.pop();
    if (!command) return;
    command.undo();
    redoStack.current.push(command);
    refresh();
  }, [refresh]);

  const redo = useCallback(() => {
    const command = redoStack.current.pop();
    if (!command) return;
    command.execute();
    undoStack.current.push(command);
    refresh();
  }, [refresh]);

  return {
    execute,
    undo,
    redo,
    canUndo: undoStack.current.length > 0,
    canRedo: redoStack.current.length > 0,
    historyLength: undoStack.current.length,
  };
}
