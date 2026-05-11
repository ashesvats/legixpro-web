import { z } from 'zod';
import { TemplateComponentSchema } from './component.schema';
import { GlobalVariableSchema } from './globalVariable.schema';
import { TransformMetadataSchema } from './transform.schema';

// ─── Template Status ──────────────────────────────────────────────────────────

export const TemplateStatusSchema = z.enum([
  'draft',
  'pending_approval',
  'approved',
  'published',
  'archived',
]);

export type TemplateStatus = z.infer<typeof TemplateStatusSchema>;

// ─── Page ─────────────────────────────────────────────────────────────────────

export const PageMarginsSchema = z.object({
  top: z.number().default(40),
  right: z.number().default(40),
  bottom: z.number().default(40),
  left: z.number().default(40),
});

export const TemplatePageSchema = z.object({
  id: z.string(),
  name: z.string().default('Page'),
  order: z.number(),
  margins: PageMarginsSchema.default({ top: 40, right: 40, bottom: 40, left: 40 }),
  components: z.array(TemplateComponentSchema).default([]),
});

export type TemplatePage = z.infer<typeof TemplatePageSchema>;
export type PageMargins = z.infer<typeof PageMarginsSchema>;

// ─── Approval Workflow ────────────────────────────────────────────────────────

export const ApprovalMetadataSchema = z.object({
  requestedAt: z.string().optional(),
  requestedBy: z.string().optional(),
  reviewedAt: z.string().optional(),
  reviewedBy: z.string().optional(),
  comments: z.string().optional(),
});

export type ApprovalMetadata = z.infer<typeof ApprovalMetadataSchema>;

// ─── Template Version ─────────────────────────────────────────────────────────

export const TemplateVersionSchema = z.object({
  version: z.string(),
  versionNumber: z.number(),
  createdAt: z.string(),
  createdBy: z.string().optional(),
  status: TemplateStatusSchema,
  approval: ApprovalMetadataSchema.optional(),
  publishedAt: z.string().optional(),
  pages: z.array(TemplatePageSchema),
  globalVariables: z.array(GlobalVariableSchema),
  transforms: z.array(TransformMetadataSchema),
  changelog: z.string().optional(),
});

export type TemplateVersion = z.infer<typeof TemplateVersionSchema>;

// ─── Template ─────────────────────────────────────────────────────────────────

export const TemplateSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Template name is required'),
  description: z.string().optional(),
  type: z.string().default('bank_statement'),
  status: TemplateStatusSchema.default('draft'),
  currentVersion: z.string().default('1.0'),
  versionNumber: z.number().default(1),
  pages: z.array(TemplatePageSchema).default([]),
  globalVariables: z.array(GlobalVariableSchema).default([]),
  transforms: z.array(TransformMetadataSchema).default([]),
  versionHistory: z.array(TemplateVersionSchema).default([]),
  approval: ApprovalMetadataSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  createdBy: z.string().optional(),
});

export type Template = z.infer<typeof TemplateSchema>;
