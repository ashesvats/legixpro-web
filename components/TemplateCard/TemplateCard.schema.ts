/**
 * TemplateCard Schema & Validation
 * 
 * Zod schemas for validating template data and props
 */

import { z } from 'zod';

// Status validation
export const TemplateStatusSchema = z.enum([
  'draft',
  'pending_approval',
  'published',
  'archived',
]);

// Template data validation
export const TemplateCardDataSchema = z.object({
  id: z.string().uuid('Invalid template ID'),
  name: z.string().min(1, 'Template name is required').max(255, 'Name too long'),
  description: z.string().optional(),
  status: TemplateStatusSchema,
  version: z.number().int().positive('Version must be positive'),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().min(1),
  updatedBy: z.string().min(1),
  publishedAt: z.date().optional(),
});

// Props validation
export const TemplateCardPropsSchema = z.object({
  template: TemplateCardDataSchema,
  isSelected: z.boolean().optional(),
  isLoading: z.boolean().optional(),
  onSelect: z.function().optional(),
  onEdit: z.function().optional(),
  onDelete: z.function().optional(),
  onPublish: z.function().optional(),
  className: z.string().optional(),
});

export type ValidatedTemplateCard = z.infer<typeof TemplateCardDataSchema>;

/**
 * Validate template data at runtime
 */
export function validateTemplateCard(data: unknown) {
  return TemplateCardDataSchema.safeParse(data);
}

/**
 * Validate component props
 */
export function validateTemplateCardProps(props: unknown) {
  return TemplateCardPropsSchema.safeParse(props);
}
