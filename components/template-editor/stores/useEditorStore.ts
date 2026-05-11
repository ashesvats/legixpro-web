'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

// ─── Editor Panels ────────────────────────────────────────────────────────────

export type EditorLeftPanel = 'components' | 'pages' | 'globals' | 'transforms' | 'settings';
export type EditorRightTab = 'properties' | 'style' | 'visibility' | 'advanced';
export type EditorMode = 'edit' | 'preview';

// ─── Clipboard ────────────────────────────────────────────────────────────────

export interface ClipboardItem {
  type: 'component';
  data: unknown;
}

// ─── State ────────────────────────────────────────────────────────────────────

interface EditorState {
  // Selection
  selectedComponentId: string | null;
  selectedPageId: string | null;
  hoveredComponentId: string | null;

  // UI state
  mode: EditorMode;
  leftPanel: EditorLeftPanel;
  rightTab: EditorRightTab;
  isDragging: boolean;
  isLoading: boolean;

  // Clipboard
  clipboard: ClipboardItem | null;

  // Undo/Redo
  canUndo: boolean;
  canRedo: boolean;
}

// ─── Actions ──────────────────────────────────────────────────────────────────

interface EditorActions {
  selectComponent: (id: string | null) => void;
  selectPage: (id: string | null) => void;
  setHoveredComponent: (id: string | null) => void;
  setMode: (mode: EditorMode) => void;
  setLeftPanel: (panel: EditorLeftPanel) => void;
  setRightTab: (tab: EditorRightTab) => void;
  setDragging: (dragging: boolean) => void;
  setLoading: (loading: boolean) => void;
  copyToClipboard: (item: ClipboardItem) => void;
  clearClipboard: () => void;
  setUndoRedo: (canUndo: boolean, canRedo: boolean) => void;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useEditorStore = create<EditorState & EditorActions>()(
  immer((set) => ({
    selectedComponentId: null,
    selectedPageId: null,
    hoveredComponentId: null,
    mode: 'edit',
    leftPanel: 'components',
    rightTab: 'properties',
    isDragging: false,
    isLoading: false,
    clipboard: null,
    canUndo: false,
    canRedo: false,

    selectComponent: (id) => {
      set((state) => {
        state.selectedComponentId = id;
        if (id !== null) {
          state.rightTab = 'properties';
        }
      });
    },

    selectPage: (id) => {
      set((state) => {
        state.selectedPageId = id;
        state.selectedComponentId = null;
      });
    },

    setHoveredComponent: (id) => {
      set((state) => {
        state.hoveredComponentId = id;
      });
    },

    setMode: (mode) => {
      set((state) => {
        state.mode = mode;
        if (mode === 'preview') {
          state.selectedComponentId = null;
        }
      });
    },

    setLeftPanel: (panel) => {
      set((state) => {
        state.leftPanel = panel;
      });
    },

    setRightTab: (tab) => {
      set((state) => {
        state.rightTab = tab;
      });
    },

    setDragging: (dragging) => {
      set((state) => {
        state.isDragging = dragging;
      });
    },

    setLoading: (loading) => {
      set((state) => {
        state.isLoading = loading;
      });
    },

    copyToClipboard: (item) => {
      set((state) => {
        state.clipboard = item;
      });
    },

    clearClipboard: () => {
      set((state) => {
        state.clipboard = null;
      });
    },

    setUndoRedo: (canUndo, canRedo) => {
      set((state) => {
        state.canUndo = canUndo;
        state.canRedo = canRedo;
      });
    },
  }))
);
