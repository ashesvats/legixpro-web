# Bank Statement Template Editor — Implementation Tracker

## Status: In Progress

## Architecture Overview
Modular template editor inside `components/template-editor/` with a standalone renderer and a test route at `/template`.

---

## Phases & Progress

### Phase 0 — Setup ✅
- [x] Install dependencies: zustand, zod, @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities, react-hook-form, @hookform/resolvers, date-fns, immer
- [x] Create docs/template-editor.md

### Phase 1 — Core Schemas & Types ✅
- [x] `schemas/template.schema.ts` — Template, Page, TemplateStatus, TemplateVersion, ApprovalWorkflow
- [x] `schemas/component.schema.ts` — TemplateComponent, ComponentType, VisibilityRule, DataSource
- [x] `schemas/globalVariable.schema.ts` — GlobalVariable
- [x] `schemas/transform.schema.ts` — TransformMetadata

### Phase 2 — State Stores ✅
- [x] `stores/useTemplateStore.ts` — template data, pages, component tree, versioning
- [x] `stores/useEditorStore.ts` — editor UI state, selection, clipboard

### Phase 3 — Core Utilities ✅
- [x] `hooks/useUndoRedo.ts`
- [x] `hooks/usePersistence.ts`
- [x] `hooks/useTransformRuntime.ts`
- [x] `runtime/transformWorker.ts`

### Phase 4 — Component Registry ✅
- [x] `registry/ComponentRegistry.ts`

### Phase 5 — Canvas Components ✅
- [x] TextComponent
- [x] ImageComponent
- [x] TableComponent
- [x] DividerComponent
- [x] SpacerComponent
- [x] SectionComponent
- [x] RowComponent
- [x] ColumnComponent
- [x] GridComponent
- [x] FieldComponent
- [x] SummaryComponent

### Phase 6 — Renderer ✅
- [x] `renderer/ComponentRenderer.tsx`
- [x] `renderer/PageRenderer.tsx`
- [x] `renderer/TemplateRenderer.tsx`

### Phase 7 — Editor UI ✅
- [x] `editor/EditorTopBar/`
- [x] `editor/ComponentPalette/`
- [x] `editor/EditorCanvas/`
- [x] `editor/PropertiesPanel/`
- [x] `editor/GlobalsPanel/`
- [x] `editor/PagesPanel/`
- [x] `editor/EditorLayout/`

### Phase 8 — Root Component ✅
- [x] `TemplateEditor.tsx`
- [x] `index.ts`

### Phase 9 — Route (Last) ✅
- [x] `app/template/page.tsx`

---

## Key Design Decisions
- **Style tokens**: semantic strings (`"text-body"`, `"gap-md"`) in template JSON — renderer resolves to Tailwind classes. Raw Tailwind classes are NOT stored in templates.
- **Transform runtime**: Web Worker + `postMessage` with `setTimeout` timeout — UI thread never blocked.
- **Visibility logic**: Declarative rule objects only — no `eval()` or arbitrary JS execution.
- **Canvas layout**: Flow-based (no absolute coordinates / canvas API).
- **Persistence**: `localStorage` only — no backend in this phase.
- **Lifecycle**: `draft → pending_approval → approved → published → archived`

---

## Folder Structure
```
components/template-editor/
├── index.ts
├── TemplateEditor.tsx
├── schemas/
│   ├── template.schema.ts
│   ├── component.schema.ts
│   ├── globalVariable.schema.ts
│   └── transform.schema.ts
├── stores/
│   ├── useTemplateStore.ts
│   └── useEditorStore.ts
├── registry/
│   └── ComponentRegistry.ts
├── canvas-components/
│   ├── TextComponent/
│   ├── ImageComponent/
│   ├── TableComponent/
│   ├── DividerComponent/
│   ├── SpacerComponent/
│   ├── SectionComponent/
│   ├── RowComponent/
│   ├── ColumnComponent/
│   ├── GridComponent/
│   ├── FieldComponent/
│   └── SummaryComponent/
├── renderer/
│   ├── TemplateRenderer.tsx
│   ├── PageRenderer.tsx
│   └── ComponentRenderer.tsx
├── runtime/
│   └── transformWorker.ts
├── hooks/
│   ├── useUndoRedo.ts
│   ├── usePersistence.ts
│   └── useTransformRuntime.ts
└── editor/
    ├── EditorLayout/
    ├── EditorTopBar/
    ├── ComponentPalette/
    ├── EditorCanvas/
    ├── PropertiesPanel/
    │   ├── ContentProperties/
    │   ├── StyleProperties/
    │   └── VisibilityProperties/
    ├── GlobalsPanel/
    └── PagesPanel/

app/template/page.tsx
docs/template-editor.md
```
