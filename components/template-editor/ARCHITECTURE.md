# Template Editor Architecture

## Purpose
This document is the source of truth for the Template Editor architecture.

AI agent rule:
- Always read this file before making any change in `components/template-editor`.
- Update this file in the same change whenever architecture, data flow, or component registry behavior changes.

UI rule:
- Always use shadcn/ui components from `@/components/ui/*` for editor UI controls and layout building blocks.

## Scope
Template Editor module location:
- `components/template-editor/`

Public entry points:
- `TemplateEditor.tsx` - root editor container
- `index.ts` - public exports

## High-Level Design
The editor is organized into 8 layers:
1. `schemas/` - Zod schemas + inferred TypeScript types
2. `stores/` - Zustand state for template data and editor UI state
3. `hooks/` - undo/redo, persistence, transform runtime helpers
4. `runtime/` - transform worker sandbox execution
5. `registry/` - component type metadata + registration
6. `canvas-components/` - render implementations per component type
7. `renderer/` - recursive render pipeline for pages/components
8. `editor/` - visual editor UI (palette/canvas/properties/topbar/layout)

## Current Folder Map
- `canvas-components/`
  - `TextComponent/`
  - `ImageComponent/`
  - `TableComponent/`
  - `DividerComponent/`
  - `SpacerComponent/`
  - `SectionComponent/`
  - `RowComponent/`
  - `ColumnComponent/`
  - `GridComponent/`
  - `FieldComponent/`
  - `SummaryComponent/`
  - `shared.types.ts`
- `editor/`
  - `ComponentPalette/`
  - `EditorCanvas/`
  - `EditorLayout/`
  - `EditorTopBar/`
  - `PropertiesPanel/`
- `hooks/`
  - `usePersistence.ts`
  - `useTransformRuntime.ts`
  - `useUndoRedo.ts`
- `registry/`
  - `ComponentRegistry.ts`
  - `registerComponents.ts`
- `renderer/`
  - `ComponentRenderer.tsx`
  - `PageRenderer.tsx`
  - `TemplateRenderer.tsx`
- `runtime/`
  - `transformWorker.ts`
- `schemas/`
  - `component.schema.ts`
  - `template.schema.ts`
  - `globalVariable.schema.ts`
  - `transform.schema.ts`
- `stores/`
  - `useTemplateStore.ts`
  - `useEditorStore.ts`
- `TemplateEditor.tsx`
- `index.ts`

## Current Component Types (Registered)
Registered in `registry/registerComponents.ts`:
- `text`
- `image`
- `table`
- `divider`
- `spacer`
- `section`
- `row`
- `column`
- `grid`
- `field`
- `summary`

Each type must have:
- Zod props schema in `schemas/component.schema.ts`
- Canvas implementation in `canvas-components/<TypeName>/<TypeName>.tsx`
- Registry entry in `registry/registerComponents.ts`
- Rendering support through `renderer/ComponentRenderer.tsx` (via registry lookup)

## Data + Render Flow
1. User interaction updates editor state in `stores/`.
2. `useTemplateStore` holds template pages/components/global variables/transforms.
3. `ComponentPalette` creates draggable component intents by type.
4. `EditorCanvas` handles drop and calls store actions to add/update components.
5. `ComponentRenderer` resolves type -> registry entry -> component implementation.
6. `PageRenderer` renders an A4 page with margins and sorted components.
7. `TemplateRenderer` renders one or many pages for preview/standalone use.
8. `usePersistence` syncs draft template state to localStorage.
9. `useTransformRuntime` talks to `runtime/transformWorker.ts` for transform execution.

## State Ownership
`useTemplateStore`:
- Source of truth for template model (pages, components, globals, transforms, version/status).
- CRUD + reorder operations for components.

`useEditorStore`:
- Source of truth for editor UI state (selection, tabs, mode, drag state, undo/redo flags).

## Add New Component Type (Implementation Steps)
Follow in order:

1. Add type key to component type enum/schema in `schemas/component.schema.ts`.
2. Define typed props schema for the new type in `schemas/component.schema.ts`.
3. Include the new props schema in the union that builds `TemplateComponent` props.
4. Create `canvas-components/<NewType>/<NewType>.tsx` implementing `CanvasComponentProps`.
5. Export/import the new component in `registry/registerComponents.ts`.
6. Add a full `RegistryEntry` with `type`, `label`, `description`, `category`, `defaultProps`, and container flags.
7. Confirm drag/drop discoverability via `editor/ComponentPalette/ComponentPalette.tsx` category mapping.
8. Ensure properties editing support in `editor/PropertiesPanel/PropertiesPanel.tsx`.
9. Validate rendering in `renderer/ComponentRenderer.tsx` (usually automatic via registry).
10. Update this document: add the new type under "Current Component Types (Registered)" and any architecture note.
11. Verify:
   - `npx tsc --noEmit`
   - `npm run build`

## Remove Existing Component Type (Implementation Steps)
Follow in order:

1. Remove type key from `schemas/component.schema.ts` enum/schema.
2. Remove associated props schema and union mapping.
3. Delete implementation folder in `canvas-components/`.
4. Remove registration from `registry/registerComponents.ts`.
5. Remove any type-specific UI controls from `PropertiesPanel.tsx`.
6. Remove palette exposure from `ComponentPalette.tsx`.
7. Add migration handling for existing templates that still contain removed type IDs.
8. Update this document to reflect removal and migration behavior.
9. Verify:
   - `npx tsc --noEmit`
   - `npm run build`

## Guardrails
- Do not bypass the registry for rendering component types.
- Keep schema and registry in sync; no registry type should exist without schema support.
- Keep component IDs stable; avoid recreating IDs during simple updates.
- Keep all editor UI controls aligned with shadcn/ui primitives.
- Prefer server components by default; use `'use client'` only where required.

## AI Agent Maintenance Checklist
Before coding in template-editor:
1. Read this file.
2. Confirm planned changes against layer boundaries and state ownership.
3. Confirm shadcn/ui usage for any new UI.

After coding in template-editor:
1. Update this file for any architecture change.
2. Re-run type/build verification.
3. Keep exports in `index.ts` accurate.
