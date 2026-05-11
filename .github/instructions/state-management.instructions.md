---
description: "Use when implementing global state management with Zustand, creating stores, managing complex application state, or syncing state across components. Covers store patterns, hooks, middleware, and persistence."
applyTo: "stores/**/*.ts"
---

# Zustand State Management Patterns

Guidelines for implementing global state management using Zustand in the LedgixPro platform. This covers store creation, hook usage, middleware integration, and persistence patterns.

## Overview

Zustand is the state management library for this project. It provides:
- Simple, scalable global state
- TypeScript support out of the box
- Minimal boilerplate
- Middleware support for devtools, persistence, etc.

**Key principle**: Keep state focused and minimal. Prefer composition over monolithic stores.

## File Structure

```
stores/
├── index.ts                 # Barrel exports
├── template.store.ts        # Template store
├── editor.store.ts          # Editor state (current selections, UI state)
├── statement.store.ts       # Statement generation state
├── ui.store.ts             # Global UI state (modals, notifications)
├── types.ts                # Shared store types
└── middleware/             # Custom middleware
    └── devtools.ts         # DevTools integration
```

## Naming Convention

```
# Files
templateStore.ts, editorStore.ts, uiStore.ts

# Stores (functions that create stores)
useTemplateStore, useEditorStore, useUIStore

# Derived from store names
```

## Basic Store Pattern

### Simple Store

```typescript
// stores/template.store.ts
import { create } from 'zustand';
import type { TemplateData } from '@/types/template';

export interface TemplateStoreState {
  // State
  templates: TemplateData[];
  selectedTemplateId: string | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setTemplates: (templates: TemplateData[]) => void;
  selectTemplate: (id: string) => void;
  addTemplate: (template: TemplateData) => void;
  updateTemplate: (id: string, updates: Partial<TemplateData>) => void;
  deleteTemplate: (id: string) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const initialState = {
  templates: [],
  selectedTemplateId: null,
  isLoading: false,
  error: null,
};

export const useTemplateStore = create<TemplateStoreState>((set) => ({
  ...initialState,

  setTemplates: (templates) => set({ templates }),

  selectTemplate: (id) =>
    set((state) => ({
      selectedTemplateId:
        state.selectedTemplateId === id ? null : id,
    })),

  addTemplate: (template) =>
    set((state) => ({
      templates: [...state.templates, template],
    })),

  updateTemplate: (id, updates) =>
    set((state) => ({
      templates: state.templates.map((t) =>
        t.id === id ? { ...t, ...updates } : t
      ),
    })),

  deleteTemplate: (id) =>
    set((state) => ({
      templates: state.templates.filter((t) => t.id !== id),
      selectedTemplateId:
        state.selectedTemplateId === id ? null : state.selectedTemplateId,
    })),

  setLoading: (isLoading) => set({ isLoading }),

  setError: (error) => set({ error }),

  reset: () => set(initialState),
}));
```

## Advanced Patterns

### Store with Selectors

```typescript
// stores/editor.store.ts
import { create } from 'zustand';

export interface EditorStoreState {
  // State
  currentElementId: string | null;
  selectedElements: string[];
  zoomLevel: number;
  isDragging: boolean;
  history: EditorState[];
  historyIndex: number;

  // Actions
  selectElement: (id: string, multi?: boolean) => void;
  clearSelection: () => void;
  setZoom: (level: number) => void;
  undo: () => void;
  redo: () => void;
}

export const useEditorStore = create<EditorStoreState>((set, get) => ({
  currentElementId: null,
  selectedElements: [],
  zoomLevel: 100,
  isDragging: false,
  history: [],
  historyIndex: -1,

  selectElement: (id, multi = false) =>
    set((state) => {
      const selected = multi
        ? state.selectedElements.includes(id)
          ? state.selectedElements.filter((e) => e !== id)
          : [...state.selectedElements, id]
        : [id];

      return {
        currentElementId: id,
        selectedElements: selected,
      };
    }),

  clearSelection: () =>
    set({
      currentElementId: null,
      selectedElements: [],
    }),

  setZoom: (level) => set({ zoomLevel: Math.min(Math.max(level, 10), 400) }),

  undo: () => {
    const state = get();
    if (state.historyIndex > 0) {
      set({ historyIndex: state.historyIndex - 1 });
    }
  },

  redo: () => {
    const state = get();
    if (state.historyIndex < state.history.length - 1) {
      set({ historyIndex: state.historyIndex + 1 });
    }
  },
}));

// Create selectors for derived state
export const useSelectedElements = () =>
  useEditorStore((state) => state.selectedElements);

export const useCurrentElement = () =>
  useEditorStore((state) => state.currentElementId);

export const useZoomLevel = () =>
  useEditorStore((state) => state.zoomLevel);
```

### Store with Async Actions

```typescript
// stores/statement.store.ts
import { create } from 'zustand';
import { generateStatement } from '@/app/statements/actions';
import type { StatementData } from '@/types/statement';

export interface StatementStoreState {
  // State
  statement: StatementData | null;
  isGenerating: boolean;
  error: string | null;

  // Actions
  generate: (templateId: string, data: unknown) => Promise<void>;
  clear: () => void;
}

export const useStatementStore = create<StatementStoreState>((set) => ({
  statement: null,
  isGenerating: false,
  error: null,

  generate: async (templateId, data) => {
    set({ isGenerating: true, error: null });

    try {
      const response = await generateStatement(templateId, data);

      if (!response.success) {
        set({
          isGenerating: false,
          error: response.error || 'Failed to generate statement',
        });
        return;
      }

      set({
        statement: response.data,
        isGenerating: false,
      });
    } catch (error) {
      set({
        isGenerating: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  },

  clear: () =>
    set({
      statement: null,
      error: null,
    }),
}));
```

## Using Stores in Components

### Client Component

```typescript
'use client';

import { useTemplateStore } from '@/stores/template.store';
import { useSelectedElements } from '@/stores/editor.store';

export function TemplateList() {
  // Subscribe to full store
  const { templates, selectedTemplateId, selectTemplate } =
    useTemplateStore();

  return (
    <div>
      {templates.map((template) => (
        <button
          key={template.id}
          onClick={() => selectTemplate(template.id)}
          className={selectedTemplateId === template.id ? 'bg-blue-500' : ''}
        >
          {template.name}
        </button>
      ))}
    </div>
  );
}

// More efficient: subscribe to only what you need
export function TemplateEditor() {
  // Only re-render when selectedElements changes
  const selectedElements = useSelectedElements();

  return <div>Selected: {selectedElements.join(', ')}</div>;
}
```

### Server Component with Hydration

```typescript
// app/templates/page.tsx (Server Component)
import { TemplateListClient } from './TemplateListClient';

async function getTemplates() {
  const response = await fetch('API_ENDPOINT');
  return response.json();
}

export default async function TemplatesPage() {
  const templates = await getTemplates();

  return (
    <div>
      {/* Pass initial data to client component */}
      <TemplateListClient initialTemplates={templates} />
    </div>
  );
}

// TemplateListClient.tsx
'use client';

import { useEffect } from 'react';
import { useTemplateStore } from '@/stores/template.store';

export function TemplateListClient({ initialTemplates }) {
  const setTemplates = useTemplateStore((state) => state.setTemplates);

  // Hydrate store on mount
  useEffect(() => {
    setTemplates(initialTemplates);
  }, [setTemplates, initialTemplates]);

  return (
    // ... render
  );
}
```

## Persistence

### localStorage Middleware

```typescript
// stores/editor.store.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface EditorStoreState {
  zoomLevel: number;
  isDarkMode: boolean;
  sidebarWidth: number;
  // ... other state
}

export const useEditorStore = create<EditorStoreState>(
  persist(
    (set) => ({
      zoomLevel: 100,
      isDarkMode: false,
      sidebarWidth: 280,
      // ... actions
    }),
    {
      name: 'editor-store', // localStorage key
      partialize: (state) => ({
        // Only persist these fields
        zoomLevel: state.zoomLevel,
        isDarkMode: state.isDarkMode,
        sidebarWidth: state.sidebarWidth,
      }),
    }
  )
);
```

## Middleware Integration

### DevTools

```typescript
// stores/middleware/devtools.ts
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

function createStoreWithDevTools<T>(
  name: string,
  initializeFn: Parameters<typeof create<T>>[0]
) {
  return create<T>(
    process.env.NODE_ENV === 'development'
      ? devtools(initializeFn, { name })
      : initializeFn
  );
}

export default createStoreWithDevTools;

// Usage:
import createStoreWithDevTools from '@/stores/middleware/devtools';

export const useTemplateStore = createStoreWithDevTools<TemplateStoreState>(
  'TemplateStore',
  (set) => ({
    // ... store implementation
  })
);
```

## Best Practices

1. **Split stores by domain**: Don't create one mega-store
   ```typescript
   ✅ useTemplateStore, useEditorStore, useUIStore
   ❌ useAppStore (everything in one place)
   ```

2. **Type your state**: Always define interfaces
   ```typescript
   interface StoreState { }
   export const useStore = create<StoreState>((set) => ({ }))
   ```

3. **Use selectors for performance**: Only subscribe to what you need
   ```typescript
   // ✅ Only re-render when this changes
   const zoomLevel = useEditorStore((state) => state.zoomLevel);

   // ❌ Re-renders on any state change
   const store = useEditorStore();
   ```

4. **Keep actions simple**: Complex logic should go to custom hooks
   ```typescript
   // ✅ Simple state mutation
   updateTemplate: (id, data) => set((state) => ({ /* ... */ }))

   // ❌ Complex business logic in actions
   generateReport: (config) => {
     // 50 lines of complex logic...
   }
   ```

5. **Reset on unmount if needed**: Clear sensitive data
   ```typescript
   useEffect(() => {
     return () => {
       useTemplateStore.setState({ selectedTemplateId: null });
     };
   }, []);
   ```

6. **Use custom hooks for composition**: Combine store subscriptions
   ```typescript
   // hooks/useTemplateEditor.ts
   export function useTemplateEditor() {
     const template = useTemplateStore((state) => state.selectedTemplate);
     const selectTemplate = useTemplateStore((state) => state.selectTemplate);
     const editorState = useEditorStore((state) => state);

     return {
       template,
       selectTemplate,
       ...editorState,
     };
   }
   ```

7. **Avoid circular dependencies**: Keep stores independent
   ```typescript
   // ❌ Bad: template store imports from editor store
   // This creates circular dependency issues

   // ✅ Good: Keep stores independent, compose in hooks
   // hooks/useTemplateEditor.ts combines both stores
   ```

## Common Patterns

### Loading States

```typescript
export interface LoadingState {
  isLoading: boolean;
  error: string | null;
}

export const useTemplateStore = create<TemplateStoreState>((set) => ({
  // ... state
  isLoading: false,
  error: null,

  fetchTemplates: async () => {
    set({ isLoading: true, error: null });
    try {
      const templates = await fetch('/api/templates').then(r => r.json());
      set({ templates });
    } catch (error) {
      set({ error: 'Failed to load templates' });
    } finally {
      set({ isLoading: false });
    }
  },
}));
```

### Immer Middleware (for nested updates)

```typescript
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

export const useStoreWithImmer = create<StoreState>(
  immer((set) => ({
    // Now you can mutate state directly!
    updateNested: () =>
      set((state) => {
        state.nested.value = 'new value'; // Direct mutation
      }),
  }))
);
```

## Example: Complete Store

```typescript
// stores/template.store.ts
'use client';

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { TemplateData } from '@/types/template';

export interface TemplateStoreState {
  // State
  templates: TemplateData[];
  selectedTemplateId: string | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchTemplates: () => Promise<void>;
  selectTemplate: (id: string) => void;
  createTemplate: (data: Omit<TemplateData, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTemplate: (id: string, updates: Partial<TemplateData>) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  clearError: () => void;
}

const initialState = {
  templates: [],
  selectedTemplateId: null,
  isLoading: false,
  error: null,
};

export const useTemplateStore = create<TemplateStoreState>(
  devtools((set) => ({
    ...initialState,

    fetchTemplates: async () => {
      set({ isLoading: true, error: null });
      try {
        const response = await fetch('/api/templates');
        const data = await response.json();
        set({ templates: data });
      } catch (error) {
        set({ error: error instanceof Error ? error.message : 'Failed to fetch' });
      } finally {
        set({ isLoading: false });
      }
    },

    selectTemplate: (id) =>
      set((state) => ({
        selectedTemplateId: state.selectedTemplateId === id ? null : id,
      })),

    createTemplate: async (data) => {
      set({ isLoading: true });
      try {
        const response = await fetch('/api/templates', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        const template = await response.json();
        set((state) => ({
          templates: [...state.templates, template],
        }));
      } catch (error) {
        set({ error: error instanceof Error ? error.message : 'Failed to create' });
      } finally {
        set({ isLoading: false });
      }
    },

    updateTemplate: async (id, updates) => {
      set({ isLoading: true });
      try {
        const response = await fetch(`/api/templates/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        const updated = await response.json();
        set((state) => ({
          templates: state.templates.map((t) =>
            t.id === id ? updated : t
          ),
        }));
      } catch (error) {
        set({ error: error instanceof Error ? error.message : 'Failed to update' });
      } finally {
        set({ isLoading: false });
      }
    },

    deleteTemplate: async (id) => {
      set({ isLoading: true });
      try {
        await fetch(`/api/templates/${id}`, { method: 'DELETE' });
        set((state) => ({
          templates: state.templates.filter((t) => t.id !== id),
          selectedTemplateId: state.selectedTemplateId === id ? null : state.selectedTemplateId,
        }));
      } catch (error) {
        set({ error: error instanceof Error ? error.message : 'Failed to delete' });
      } finally {
        set({ isLoading: false });
      }
    },

    clearError: () => set({ error: null }),
  }))
);

// Export selector hooks for convenience
export const useTemplates = () =>
  useTemplateStore((state) => state.templates);

export const useSelectedTemplate = () =>
  useTemplateStore((state) =>
    state.templates.find((t) => t.id === state.selectedTemplateId)
  );

export const useIsLoadingTemplates = () =>
  useTemplateStore((state) => state.isLoading);

export const useTemplateError = () =>
  useTemplateStore((state) => state.error);
```
