import { z } from 'zod';

// ─── Component Types ──────────────────────────────────────────────────────────

export const ComponentTypeSchema = z.enum([
  'text',
  'image',
  'table',
  'divider',
  'spacer',
  'section',
  'row',
  'column',
  'grid',
  'field',
  'summary',
  'qr_code',
  'signature',
  'chart',
]);

export type ComponentType = z.infer<typeof ComponentTypeSchema>;

// ─── Style Tokens ─────────────────────────────────────────────────────────────

export const StyleTokenSchema = z.string();

export type StyleToken = z.infer<typeof StyleTokenSchema>;

// ─── Data Source ──────────────────────────────────────────────────────────────

export const DataSourceTypeSchema = z.enum(['field', 'table', 'summary', 'global', 'static']);

export const DataSourceSchema = z.object({
  type: DataSourceTypeSchema,
  key: z.string(),
  label: z.string().optional(),
  transformId: z.string().optional(),
});

export type DataSource = z.infer<typeof DataSourceSchema>;

// ─── Visibility Rule ─────────────────────────────────────────────────────────

export const VisibilityOperatorSchema = z.enum([
  'equals',
  'not_equals',
  'contains',
  'not_contains',
  'is_empty',
  'is_not_empty',
  'greater_than',
  'less_than',
]);

export const VisibilityConditionSchema = z.object({
  field: z.string(),
  operator: VisibilityOperatorSchema,
  value: z.union([z.string(), z.number(), z.boolean()]).optional(),
});

export const VisibilityRuleSchema = z.object({
  logic: z.enum(['and', 'or']).default('and'),
  conditions: z.array(VisibilityConditionSchema),
});

export type VisibilityRule = z.infer<typeof VisibilityRuleSchema>;
export type VisibilityCondition = z.infer<typeof VisibilityConditionSchema>;

// ─── Component Props (per-type) ───────────────────────────────────────────────

export const TextPropsSchema = z.object({
  content: z.string().default(''),
  fontSize: z.string().optional(),
  fontWeight: z.enum(['normal', 'medium', 'semibold', 'bold']).optional(),
  color: z.string().optional(),
  align: z.enum(['left', 'center', 'right', 'justify']).optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
});

export const ImagePropsSchema = z.object({
  src: z.string().optional(),
  alt: z.string().optional(),
  width: z.string().optional(),
  height: z.string().optional(),
  objectFit: z.enum(['contain', 'cover', 'fill', 'none']).optional(),
});

export const TableColumnSchema = z.object({
  key: z.string(),
  label: z.string(),
  width: z.string().optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
});

export const TablePropsSchema = z.object({
  dataSourceKey: z.string().optional(),
  columns: z.array(TableColumnSchema).default([]),
  showHeader: z.boolean().default(true),
  striped: z.boolean().default(false),
  bordered: z.boolean().default(true),
  compact: z.boolean().default(false),
});

export const DividerPropsSchema = z.object({
  thickness: z.number().default(1),
  color: z.string().optional(),
  style: z.enum(['solid', 'dashed', 'dotted']).default('solid'),
  margin: z.string().optional(),
});

export const SpacerPropsSchema = z.object({
  height: z.string().default('16px'),
});

export const SectionPropsSchema = z.object({
  label: z.string().optional(),
  labelColor: z.string().optional(),
  bordered: z.boolean().default(true),
  padding: z.string().optional(),
});

export const RowPropsSchema = z.object({
  gap: z.string().optional(),
  align: z.enum(['start', 'center', 'end', 'stretch']).optional(),
  justify: z.enum(['start', 'center', 'end', 'between', 'around']).optional(),
  wrap: z.boolean().optional(),
});

export const ColumnPropsSchema = z.object({
  span: z.number().min(1).max(12).optional(),
  gap: z.string().optional(),
});

export const GridPropsSchema = z.object({
  columns: z.number().min(1).max(12).default(2),
  gap: z.string().optional(),
  rowGap: z.string().optional(),
});

export const FieldPropsSchema = z.object({
  label: z.string().optional(),
  fieldKey: z.string().optional(),
  fallback: z.string().optional(),
  inline: z.boolean().default(false),
  labelWidth: z.string().optional(),
});

export const SummaryItemSchema = z.object({
  label: z.string(),
  fieldKey: z.string(),
  highlight: z.boolean().optional(),
  bold: z.boolean().optional(),
});

export const SummaryPropsSchema = z.object({
  items: z.array(SummaryItemSchema).default([]),
  bordered: z.boolean().default(false),
});

export const ComponentPropsSchema = z.union([
  TextPropsSchema,
  ImagePropsSchema,
  TablePropsSchema,
  DividerPropsSchema,
  SpacerPropsSchema,
  SectionPropsSchema,
  RowPropsSchema,
  ColumnPropsSchema,
  GridPropsSchema,
  FieldPropsSchema,
  SummaryPropsSchema,
]);

export type TextProps = z.infer<typeof TextPropsSchema>;
export type ImageProps = z.infer<typeof ImagePropsSchema>;
export type TableColumn = z.infer<typeof TableColumnSchema>;
export type TableProps = z.infer<typeof TablePropsSchema>;
export type DividerProps = z.infer<typeof DividerPropsSchema>;
export type SpacerProps = z.infer<typeof SpacerPropsSchema>;
export type SectionProps = z.infer<typeof SectionPropsSchema>;
export type RowProps = z.infer<typeof RowPropsSchema>;
export type ColumnProps = z.infer<typeof ColumnPropsSchema>;
export type GridProps = z.infer<typeof GridPropsSchema>;
export type FieldProps = z.infer<typeof FieldPropsSchema>;
export type SummaryItem = z.infer<typeof SummaryItemSchema>;
export type SummaryProps = z.infer<typeof SummaryPropsSchema>;

// ─── Template Component ───────────────────────────────────────────────────────

export type TemplateComponentProps =
  | TextProps
  | ImageProps
  | TableProps
  | DividerProps
  | SpacerProps
  | SectionProps
  | RowProps
  | ColumnProps
  | GridProps
  | FieldProps
  | SummaryProps;

export interface TemplateComponent {
  id: string;
  type: ComponentType;
  order: number;
  styles: StyleToken[];
  props: TemplateComponentProps;
  children?: TemplateComponent[];
  visibilityRule?: VisibilityRule;
  dataSource?: DataSource;
  transformId?: string;
}

export const TemplateComponentSchema: z.ZodType<TemplateComponent> = z.lazy(() =>
  z.object({
    id: z.string(),
    type: ComponentTypeSchema,
    order: z.number(),
    styles: z.array(StyleTokenSchema),
    props: ComponentPropsSchema,
    children: z.array(TemplateComponentSchema).optional(),
    visibilityRule: VisibilityRuleSchema.optional(),
    dataSource: DataSourceSchema.optional(),
    transformId: z.string().optional(),
  })
);
