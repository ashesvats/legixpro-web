import { z } from 'zod';
import { WORKFLOW_OUTPUT_KEYS } from '@/components/workflows/workflow.types';

const cuidSchema = z.string().cuid();
const draftReferenceIdSchema = z.string().trim().max(120);

export const workflowOutputKeySchema = z.enum(WORKFLOW_OUTPUT_KEYS);

export const workflowTemplateMappingSchema = z.object({
  templateKey: z.string().trim().min(1).max(60),
  outputKey: workflowOutputKeySchema,
});

export const workflowScheduleConfigSchema = z.object({
  mode: z.literal('cron'),
  expression: z.string().trim().min(1).max(120),
  timezone: z.string().trim().min(1).max(80),
});

export const workflowTriggerConfigSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('manual'),
  }),
  z.object({
    type: z.literal('schedule'),
    schedule: workflowScheduleConfigSchema,
  }),
]);

export const workflowDraftMessageSchema = z.object({
  id: z.string().trim().min(1).max(120),
  type: z.enum(['email', 'sms']),
  templateId: draftReferenceIdSchema,
  templateMappings: z.array(workflowTemplateMappingSchema).max(40),
});

export const workflowDraftDefinitionSchema = z.object({
  version: z.literal(1),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(240),
  trigger: workflowTriggerConfigSchema,
  targeting: z.object({
    customerFilterId: draftReferenceIdSchema,
    transactionFilterId: draftReferenceIdSchema,
  }),
  statement: z.object({
    templateId: draftReferenceIdSchema,
    output: z.object({
      format: z.literal('PDF'),
      filenamePattern: z.string().trim().min(1).max(120),
      storageFolderNodeId: draftReferenceIdSchema,
      linkTtlDays: z.coerce.number().int().min(1).max(365),
    }),
  }).nullable(),
  messages: z.array(workflowDraftMessageSchema).max(20),
});

export const workflowNodeSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().trim().min(1).max(120),
    type: z.literal('trigger.manual'),
    config: z.object({}).catchall(z.never()),
  }),
  z.object({
    id: z.string().trim().min(1).max(120),
    type: z.literal('trigger.schedule'),
    config: workflowScheduleConfigSchema,
  }),
  z.object({
    id: z.string().trim().min(1).max(120),
    type: z.literal('audience.load'),
    config: z.object({
      name: z.string().trim().max(120).optional(),
      description: z.string().trim().max(240).optional(),
      customerFilterId: cuidSchema,
      transactionFilterId: cuidSchema.optional().nullable(),
    }),
  }),
  z.object({
    id: z.string().trim().min(1).max(120),
    type: z.literal('document.generate_statement'),
    config: z.object({
      statementTemplateId: cuidSchema,
      outputFormat: z.literal('PDF'),
      filenamePattern: z.string().trim().min(1).max(120),
      storageFolderNodeId: cuidSchema.optional().nullable(),
      linkTtlDays: z.coerce.number().int().min(1).max(365),
    }),
  }),
  z.object({
    id: z.string().trim().min(1).max(120),
    type: z.literal('communication.send_email'),
    config: z.object({
      emailTemplateId: cuidSchema,
      templateMappings: z.array(workflowTemplateMappingSchema).max(40),
    }),
  }),
  z.object({
    id: z.string().trim().min(1).max(120),
    type: z.literal('communication.send_sms'),
    config: z.object({
      smsTemplateId: cuidSchema,
      templateMappings: z.array(workflowTemplateMappingSchema).max(40),
    }),
  }),
]);

export const workflowEdgeSchema = z.object({
  from: z.string().trim().min(1).max(120),
  to: z.string().trim().min(1).max(120),
});

export const workflowDraftGraphSchema = z.object({
  version: z.literal(1),
  nodes: z.array(workflowNodeSchema).min(1).max(20),
  edges: z.array(workflowEdgeSchema).max(30),
});
