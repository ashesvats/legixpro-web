// Public API for the Template Editor module
export { TemplateEditor } from './TemplateEditor';

// Renderer (reusable standalone)
export { TemplateRenderer } from './renderer/TemplateRenderer';
export { PageRenderer } from './renderer/PageRenderer';
export { ComponentRenderer } from './renderer/ComponentRenderer';

// Registry
export { ComponentRegistry } from './registry/ComponentRegistry';
export { registerAllComponents } from './registry/registerComponents';
export type { RegistryEntry } from './registry/ComponentRegistry';

// Stores
export { useTemplateStore } from './stores/useTemplateStore';
export { useEditorStore } from './stores/useEditorStore';
export type { EditorLeftPanel, EditorRightTab, EditorMode } from './stores/useEditorStore';

// Hooks
export { useUndoRedo } from './hooks/useUndoRedo';
export { usePersistence } from './hooks/usePersistence';
export { useTransformRuntime } from './hooks/useTransformRuntime';

// Schemas & Types
export type {
  Template,
  TemplatePage,
  TemplateStatus,
  TemplateVersion,
  ApprovalMetadata,
  PageMargins,
} from './schemas/template.schema';

export type {
  TemplateComponent,
  ComponentType,
  VisibilityRule,
  VisibilityCondition,
  DataSource,
  StyleToken,
  TextProps,
  ImageProps,
  TableProps,
  TableColumn,
  DividerProps,
  SpacerProps,
  SectionProps,
  RowProps,
  ColumnProps,
  GridProps,
  FieldProps,
  SummaryProps,
  SummaryItem,
} from './schemas/component.schema';

export type {
  GlobalVariable,
  GlobalVariableType,
  GlobalVariableMap,
} from './schemas/globalVariable.schema';

export type {
  TransformMetadata,
  TransformResult,
  TemplateEditorError,
} from './schemas/transform.schema';
