import { z } from 'zod';

// ─── Transform Metadata ───────────────────────────────────────────────────────

export const TransformMetadataSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  version: z.string().default('1.0.0'),
  timeout: z.number().min(100).max(30000).default(5000),
  inputSchema: z.record(z.string(), z.unknown()).optional(),
  outputSchema: z.record(z.string(), z.unknown()).optional(),
  source: z.string().min(1, 'Transform source code is required'),
});

export type TransformMetadata = z.infer<typeof TransformMetadataSchema>;

// ─── Transform Execution ──────────────────────────────────────────────────────

export const TransformInputSchema = z.object({
  transformId: z.string(),
  input: z.unknown(),
  globals: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
});

export type TransformInput = z.infer<typeof TransformInputSchema>;

export const TransformResultSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    output: z.unknown(),
    executionTimeMs: z.number(),
  }),
  z.object({
    success: z.literal(false),
    error: z.string(),
    errorType: z.enum([
      'TRANSFORM_TIMEOUT',
      'INVALID_SCHEMA',
      'RENDER_FAILURE',
      'RUNTIME_ERROR',
    ]),
  }),
]);

export type TransformResult = z.infer<typeof TransformResultSchema>;

// ─── Error Types ──────────────────────────────────────────────────────────────

export type TemplateEditorError =
  | 'TRANSFORM_TIMEOUT'
  | 'INVALID_SCHEMA'
  | 'RENDER_FAILURE'
  | 'INVALID_COMPONENT'
  | 'VISIBILITY_EVALUATION_FAILED'
  | 'DATA_SOURCE_ERROR';
