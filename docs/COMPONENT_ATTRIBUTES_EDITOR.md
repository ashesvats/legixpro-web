# Component Attributes Editor Implementation Plan

This document outlines the step-by-step implementation for adding an interactive component selection and visual attribute editor UI. The feature is split into clear, modular phases so it can be implemented and tested incrementally.

---

## Technical Architecture Overview

The component attributes editor connects the visual preview representation of a template element back to its source code definition, allowing the user to configure variables, labels, sizes, and formats in a graphical form.

```mermaid
graph TD
    subgraph Preview Pane
        AR[AstRenderer] -->|1. Click Element| SN[Select Node]
    end
    subgraph State Management
        SN -->|2. Dispatch setSelectedNode| Store[templateEditorStore]
        Store -->|3. Expose selectedNode| Inspector[Inspector Panel]
    end
    subgraph UI Dialogs / Sheets
        Inspector -->|4. Render Fields| Forms[Component Forms]
        Forms -->|Page| PageForm[Page Form]
        Forms -->|Table| TableForm[Table Form]
        Forms -->|Field| FieldForm[Field Form]
    end
    subgraph Code Modification
        Forms -->|5. Save Changes| Refactor[DSL Tag Rewriter]
        Refactor -->|6. applyEdits| CM[CodeMirrorDslEditor]
    end
```

---

## Implementation Phases

We will implement this feature in the following chronological order:

### Phase 1: State Management Setup [Completed]
Add the current active selection state to the template editor Zustand store.
- **File**: `stores/templateEditorStore.ts`
- **Additions**:
  - `selectedNode: DslNode | null`
  - `setSelectedNode: (node: DslNode | null) => void`
  - Re-initialize selection to `null` on new template loading.

### Phase 2: Interactive Visual Preview (Click-to-Select) [Completed]
Modify the AST renderer to detect user clicks and visually indicate the selected element.
- **File**: `components/template/editor/renderer/AstRenderer.tsx`
- **Additions**:
  - Expose selection handlers down to `NodeRenderer` using a React context or props.
  - Wrap rendered elements with interactive containers when in `edit` mode.
  - Apply custom Tailwind outline and border styles to show a blue hover box and an active select frame.
  - Handle click propagation (`e.stopPropagation()`) so clicking a child element selects the child, not its parent container.

### Phase 3: Character-level DSL Tag Rewriter [Completed]
Write a robust tag parsing helper that updates raw DSL source text inside CodeMirror at the selected node's offset location.
- **File**: Create a utility module `components/template/editor/editor/tag-rewriter.ts`
- **Functions**:
  - `getTagRange(source: string, offset: number)`: Scans from `offset` forward to locate the matching closing `>` of the opening tag, skipping strings inside double/single quotes.
  - `rebuildTag(type: string, attrs: Record<string, string | true>, isSelfClosing: boolean)`: Serializes attributes dictionary back into a DSL-valid string.
  - Integration: Triggers `editorApi.applyEdits([{ from, to, insert: newTag }])` upon form changes.

### Phase 4: Code Editor Cursor Synchronization [Completed]
Connect CodeMirror cursor position updates back to the UI selection state.
- **File**: `components/template/editor/editor/CodeMirrorDslEditor.tsx`
- **Additions**:
  - Add an update listener that inspects the AST node at the current cursor offset.
  - Set the active `selectedNode` in the store automatically when the cursor lands inside a tag block.

### Phase 5: Side-Inspector Panel & Switcher [Completed]
Create a side sheet/drawer on the right side of the code editor to house the forms.
- **File**: `components/template/editor/editor/ComponentInspector.tsx`
- **Additions**:
  - Uses the `@/components/ui/sheet` or sidebar workspace grid layout to slide out from the right.
  - Detects `selectedNode` and displays the correct form fields.
  - Displays a generic attribute editor fallback for basic tags (like `<Divider />` or `<Row>`).

### Phase 6: Component-Specific Form Panels [Completed]
Create tailored form controls with proper autocompletions for core components:
1. **`<Page>` Form**:
   - Fields: `id` (text), `size` (select: `A4`, `Letter`), `margin` (text).
2. **`<Table>` Form**:
   - Fields: `source` (autocompleted dropdown showing array variables, e.g. `transactions`).
3. **`<Column>` Form**:
   - Fields: `header` (text), `path` (variable selector), `width` (text), `align` (select: `left`, `right`), `format` (select: `currency`, `date`, `number`).
4. **`<Field>` / `<SummaryItem>` Form**:
   - Fields: `label` (text), `path` (variable selector), `format` (select: `currency`, `date`, `number`), `emphasize` (switch/checkbox for `SummaryItem`).
5. **`<QR>` Form**:
   - Fields: `value` (variable selector).
6. **`<Image>` Form**:
   - Fields: `src` (text/file URL), `alt` (text), `width` (text), `height` (text).

---

## Edge Case Handling
1. **Invalid Syntax Mode**: If the AST has errors (e.g. unclosed tags), visual selection is locked to the `lastGoodAst` to prevent offset misalignment.
2. **Structural Safeguard**: The inspector will only write/modify attributes, leaving tag creation, deletions, and structural nesting to the code editor.
3. **Undo/Redo Stability**: Because edits are applied directly via CodeMirror's `applyEdits`, standard Undo/Redo cycles are fully preserved and functional.
