import { z } from 'zod';

// ─── Global Variable Types ────────────────────────────────────────────────────

export const GlobalVariableTypeSchema = z.enum([
  'text',
  'number',
  'date',
  'boolean',
  'color',
]);

export type GlobalVariableType = z.infer<typeof GlobalVariableTypeSchema>;

// ─── Global Variable ──────────────────────────────────────────────────────────

export const GlobalVariableSchema = z.object({
  key: z.string().min(1, 'Key is required').regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, 'Key must be a valid identifier'),
  label: z.string().min(1, 'Label is required'),
  type: GlobalVariableTypeSchema,
  defaultValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
  description: z.string().optional(),
});

export type GlobalVariable = z.infer<typeof GlobalVariableSchema>;

// ─── Global Variable Map ──────────────────────────────────────────────────────

export type GlobalVariableMap = Record<string, string | number | boolean>;
