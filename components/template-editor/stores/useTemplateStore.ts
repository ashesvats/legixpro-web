'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { nanoid } from 'nanoid';
import type { Template, TemplatePage, TemplateStatus } from '../schemas/template.schema';
import type { TemplateComponent } from '../schemas/component.schema';
import type { GlobalVariable } from '../schemas/globalVariable.schema';
import type { TransformMetadata } from '../schemas/transform.schema';

// ─── State ────────────────────────────────────────────────────────────────────

interface TemplateState {
  template: Template | null;
  isDirty: boolean;
}

// ─── Actions ──────────────────────────────────────────────────────────────────

interface TemplateActions {
  // Template lifecycle
  initTemplate: (template: Template) => void;
  createTemplate: (name: string, description?: string) => void;
  updateTemplateMeta: (updates: Partial<Pick<Template, 'name' | 'description'>>) => void;
  setStatus: (status: TemplateStatus) => void;
  saveVersion: (changelog?: string) => void;
  resetDirty: () => void;

  // Pages
  addPage: () => void;
  removePage: (pageId: string) => void;
  reorderPages: (pageIds: string[]) => void;
  updatePage: (pageId: string, updates: Partial<Omit<TemplatePage, 'id' | 'components'>>) => void;

  // Components
  addComponent: (pageId: string, component: Omit<TemplateComponent, 'id' | 'order'>) => void;
  updateComponent: (pageId: string, componentId: string, updates: Partial<TemplateComponent>) => void;
  removeComponent: (pageId: string, componentId: string) => void;
  reorderComponents: (pageId: string, orderedIds: string[]) => void;
  addChildComponent: (pageId: string, parentId: string, component: Omit<TemplateComponent, 'id' | 'order'>) => void;

  // Global Variables
  addGlobalVariable: (variable: GlobalVariable) => void;
  updateGlobalVariable: (key: string, updates: Partial<GlobalVariable>) => void;
  removeGlobalVariable: (key: string) => void;

  // Transforms
  addTransform: (transform: TransformMetadata) => void;
  updateTransform: (id: string, updates: Partial<TransformMetadata>) => void;
  removeTransform: (id: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function findAndUpdateComponent(
  components: TemplateComponent[],
  componentId: string,
  updater: (c: TemplateComponent) => void
): boolean {
  for (const comp of components) {
    if (comp.id === componentId) {
      updater(comp);
      return true;
    }
    if (comp.children && findAndUpdateComponent(comp.children, componentId, updater)) {
      return true;
    }
  }
  return false;
}

function findAndRemoveComponent(components: TemplateComponent[], componentId: string): boolean {
  const idx = components.findIndex((c) => c.id === componentId);
  if (idx !== -1) {
    components.splice(idx, 1);
    return true;
  }
  for (const comp of components) {
    if (comp.children && findAndRemoveComponent(comp.children, componentId)) {
      return true;
    }
  }
  return false;
}

function makeId() {
  return `cmp_${nanoid(8)}`;
}

function now() {
  return new Date().toISOString();
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useTemplateStore = create<TemplateState & TemplateActions>()(
  immer((set, get) => ({
    template: null,
    isDirty: false,

    // ── Template lifecycle ──
    initTemplate: (template) => {
      set((state) => {
        state.template = template;
        state.isDirty = false;
      });
    },

    createTemplate: (name, description) => {
      const pageId = `page_${nanoid(8)}`;
      const template: Template = {
        id: `tmpl_${nanoid(12)}`,
        name,
        description,
        type: 'bank_statement',
        status: 'draft',
        currentVersion: '1.0',
        versionNumber: 1,
        pages: [
          {
            id: pageId,
            name: 'Page 1',
            order: 0,
            margins: { top: 40, right: 40, bottom: 40, left: 40 },
            components: [],
          },
        ],
        globalVariables: [],
        transforms: [],
        versionHistory: [],
        createdAt: now(),
        updatedAt: now(),
      };
      set((state) => {
        state.template = template;
        state.isDirty = false;
      });
    },

    updateTemplateMeta: (updates) => {
      set((state) => {
        if (!state.template) return;
        Object.assign(state.template, updates);
        state.template.updatedAt = now();
        state.isDirty = true;
      });
    },

    setStatus: (status) => {
      set((state) => {
        if (!state.template) return;
        state.template.status = status;
        state.template.updatedAt = now();
        state.isDirty = true;
      });
    },

    saveVersion: (changelog) => {
      set((state) => {
        if (!state.template) return;
        const t = state.template;
        const snapshot = {
          version: t.currentVersion,
          versionNumber: t.versionNumber,
          createdAt: now(),
          status: t.status,
          pages: JSON.parse(JSON.stringify(t.pages)),
          globalVariables: [...t.globalVariables],
          transforms: [...t.transforms],
          changelog,
        };
        t.versionHistory.push(snapshot);
        t.versionNumber += 1;
        t.currentVersion = `${t.versionNumber}.0`;
        t.updatedAt = now();
        state.isDirty = false;
      });
    },

    resetDirty: () => {
      set((state) => { state.isDirty = false; });
    },

    // ── Pages ──
    addPage: () => {
      set((state) => {
        if (!state.template) return;
        const count = state.template.pages.length;
        state.template.pages.push({
          id: `page_${nanoid(8)}`,
          name: `Page ${count + 1}`,
          order: count,
          margins: { top: 40, right: 40, bottom: 40, left: 40 },
          components: [],
        });
        state.template.updatedAt = now();
        state.isDirty = true;
      });
    },

    removePage: (pageId) => {
      set((state) => {
        if (!state.template) return;
        if (state.template.pages.length <= 1) return; // always keep at least 1
        state.template.pages = state.template.pages.filter((p) => p.id !== pageId);
        state.template.pages.forEach((p, i) => { p.order = i; });
        state.template.updatedAt = now();
        state.isDirty = true;
      });
    },

    reorderPages: (pageIds) => {
      set((state) => {
        if (!state.template) return;
        const map = new Map(state.template.pages.map((p) => [p.id, p]));
        state.template.pages = pageIds.map((id, i) => {
          const page = map.get(id)!;
          page.order = i;
          return page;
        });
        state.isDirty = true;
      });
    },

    updatePage: (pageId, updates) => {
      set((state) => {
        if (!state.template) return;
        const page = state.template.pages.find((p) => p.id === pageId);
        if (page) {
          Object.assign(page, updates);
          state.isDirty = true;
        }
      });
    },

    // ── Components ──
    addComponent: (pageId, component) => {
      set((state) => {
        if (!state.template) return;
        const page = state.template.pages.find((p) => p.id === pageId);
        if (!page) return;
        const order = page.components.length;
        page.components.push({ ...component, id: makeId(), order } as TemplateComponent);
        state.template.updatedAt = now();
        state.isDirty = true;
      });
    },

    updateComponent: (pageId, componentId, updates) => {
      set((state) => {
        if (!state.template) return;
        const page = state.template.pages.find((p) => p.id === pageId);
        if (!page) return;
        findAndUpdateComponent(page.components, componentId, (c) => {
          Object.assign(c, updates);
        });
        state.template.updatedAt = now();
        state.isDirty = true;
      });
    },

    removeComponent: (pageId, componentId) => {
      set((state) => {
        if (!state.template) return;
        const page = state.template.pages.find((p) => p.id === pageId);
        if (!page) return;
        findAndRemoveComponent(page.components, componentId);
        page.components.forEach((c, i) => { c.order = i; });
        state.template.updatedAt = now();
        state.isDirty = true;
      });
    },

    reorderComponents: (pageId, orderedIds) => {
      set((state) => {
        if (!state.template) return;
        const page = state.template.pages.find((p) => p.id === pageId);
        if (!page) return;
        const map = new Map(page.components.map((c) => [c.id, c]));
        page.components = orderedIds.map((id, i) => {
          const c = map.get(id)!;
          c.order = i;
          return c;
        });
        state.isDirty = true;
      });
    },

    addChildComponent: (pageId, parentId, component) => {
      set((state) => {
        if (!state.template) return;
        const page = state.template.pages.find((p) => p.id === pageId);
        if (!page) return;
        findAndUpdateComponent(page.components, parentId, (parent) => {
          if (!parent.children) parent.children = [];
          parent.children.push({ ...component, id: makeId(), order: parent.children.length } as TemplateComponent);
        });
        state.template.updatedAt = now();
        state.isDirty = true;
      });
    },

    // ── Global Variables ──
    addGlobalVariable: (variable) => {
      set((state) => {
        if (!state.template) return;
        const exists = state.template.globalVariables.some((v) => v.key === variable.key);
        if (!exists) {
          state.template.globalVariables.push(variable);
          state.isDirty = true;
        }
      });
    },

    updateGlobalVariable: (key, updates) => {
      set((state) => {
        if (!state.template) return;
        const v = state.template.globalVariables.find((v) => v.key === key);
        if (v) {
          Object.assign(v, updates);
          state.isDirty = true;
        }
      });
    },

    removeGlobalVariable: (key) => {
      set((state) => {
        if (!state.template) return;
        state.template.globalVariables = state.template.globalVariables.filter((v) => v.key !== key);
        state.isDirty = true;
      });
    },

    // ── Transforms ──
    addTransform: (transform) => {
      set((state) => {
        if (!state.template) return;
        state.template.transforms.push(transform);
        state.isDirty = true;
      });
    },

    updateTransform: (id, updates) => {
      set((state) => {
        if (!state.template) return;
        const t = state.template.transforms.find((t) => t.id === id);
        if (t) {
          Object.assign(t, updates);
          state.isDirty = true;
        }
      });
    },

    removeTransform: (id) => {
      set((state) => {
        if (!state.template) return;
        state.template.transforms = state.template.transforms.filter((t) => t.id !== id);
        state.isDirty = true;
      });
    },
  }))
);
