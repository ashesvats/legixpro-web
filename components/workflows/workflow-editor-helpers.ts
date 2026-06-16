import type {
  WorkflowFilterOption,
  WorkflowStatementTemplateOption,
  WorkflowStorageFolderOption,
  WorkflowTemplateOption,
  WorkflowTransactionFilterOption,
} from '@/app/actions/workflow_actions';
import { parseWorkflowDraftDefinition } from '@/lib/workflows/compiler';
import type {
  WorkflowDraftDefinitionV1,
  WorkflowDraftMessageDefinition,
} from '@/components/workflows/workflow.types';

export const WORKFLOW_WIZARD_STEPS = [
  'details',
  'runs',
  'targeting',
  'statement',
  'report',
  'messages',
  'review',
] as const;

export type WorkflowWizardStep = (typeof WORKFLOW_WIZARD_STEPS)[number];

export type WorkflowValidationIssue = {
  step: WorkflowWizardStep;
  message: string;
};

export type WorkflowEditorLookups = {
  customerFilters: WorkflowFilterOption[];
  transactionFilters: WorkflowTransactionFilterOption[];
  statementTemplates: WorkflowStatementTemplateOption[];
  storageFolders: WorkflowStorageFolderOption[];
  emailTemplates: WorkflowTemplateOption[];
  smsTemplates: WorkflowTemplateOption[];
};

export function normalizeWorkflowDraftDefinition(input: WorkflowDraftDefinitionV1): WorkflowDraftDefinitionV1 {
  const parsed = parseWorkflowDraftDefinition(input);

  return {
    version: 1,
    name: parsed.name,
    description: parsed.description,
    trigger: parsed.trigger.type === 'schedule'
      ? {
          type: 'schedule',
          schedule: {
            mode: 'cron',
            expression: parsed.trigger.schedule.expression,
            timezone: parsed.trigger.schedule.timezone,
          },
        }
      : {
          type: 'manual',
        },
    targeting: {
      customerFilterId: parsed.targeting.customerFilterId,
      transactionFilterId: parsed.targeting.transactionFilterId,
    },
    statement: parsed.statement
      ? {
          templateId: parsed.statement.templateId,
          output: {
            format: 'PDF',
            filenamePattern: parsed.statement.output.filenamePattern,
            storageFolderNodeId: parsed.statement.output.storageFolderNodeId,
            linkTtlDays: parsed.statement.output.linkTtlDays,
          },
        }
      : null,
    messages: parsed.messages.map((message) => ({
      id: message.id,
      type: message.type,
      templateId: message.templateId,
      templateMappings: [...message.templateMappings].sort((left, right) => left.templateKey.localeCompare(right.templateKey)),
    })),
  };
}

export function workflowDefinitionToPrettyJson(input: WorkflowDraftDefinitionV1) {
  return JSON.stringify(normalizeWorkflowDraftDefinition(input), null, 2);
}

export function createWorkflowMessageDraft(type: 'email' | 'sms'): WorkflowDraftMessageDefinition {
  return {
    id: `${type}_${Math.random().toString(36).slice(2, 10)}`,
    type,
    templateId: '',
    templateMappings: [],
  };
}

function hasTemplateForMessage(message: WorkflowDraftMessageDefinition, lookups: WorkflowEditorLookups) {
  const templates = message.type === 'email' ? lookups.emailTemplates : lookups.smsTemplates;
  return templates.some((template) => template.id === message.templateId);
}

export function validateWorkflowDraftDefinition(definition: WorkflowDraftDefinitionV1, lookups: WorkflowEditorLookups): WorkflowValidationIssue[] {
  const issues: WorkflowValidationIssue[] = [];

  if (!definition.name.trim()) {
    issues.push({ step: 'details', message: 'Workflow name is required.' });
  }

  if (definition.trigger.type === 'schedule') {
    if (!definition.trigger.schedule.expression.trim()) {
      issues.push({ step: 'runs', message: 'Cron expression is required for scheduled workflows.' });
    }

    if (!definition.trigger.schedule.timezone.trim()) {
      issues.push({ step: 'runs', message: 'Timezone is required for scheduled workflows.' });
    }
  }

  if (!definition.targeting.customerFilterId) {
    issues.push({ step: 'targeting', message: 'Customer filter is required.' });
  } else if (!lookups.customerFilters.some((filter) => filter.id === definition.targeting.customerFilterId)) {
    issues.push({ step: 'targeting', message: 'Selected customer filter was not found.' });
  }

  if (definition.targeting.transactionFilterId && !lookups.transactionFilters.some((filter) => filter.id === definition.targeting.transactionFilterId)) {
    issues.push({ step: 'targeting', message: 'Selected transaction filter was not found.' });
  }

  if (definition.statement) {
    if (!definition.statement.templateId) {
      issues.push({ step: 'statement', message: 'Statement template is required when report generation is enabled.' });
    } else if (!lookups.statementTemplates.some((template) => template.id === definition.statement?.templateId)) {
      issues.push({ step: 'statement', message: 'Selected statement template was not found or is no longer published.' });
    }

    if (!definition.statement.output.filenamePattern.trim()) {
      issues.push({ step: 'report', message: 'Filename pattern is required.' });
    }

    if (definition.statement.output.linkTtlDays < 1 || definition.statement.output.linkTtlDays > 365) {
      issues.push({ step: 'report', message: 'Link expiry must be between 1 and 365 days.' });
    }

    if (
      definition.statement.output.storageFolderNodeId
      && !lookups.storageFolders.some((folder) => folder.id === definition.statement?.output.storageFolderNodeId)
    ) {
      issues.push({ step: 'report', message: 'Selected storage folder was not found.' });
    }
  }

  for (const message of definition.messages) {
    if (!message.templateId) {
      issues.push({ step: 'messages', message: `Select a template for ${message.type.toUpperCase()} step ${message.id}.` });
      continue;
    }

    if (!hasTemplateForMessage(message, lookups)) {
      issues.push({ step: 'messages', message: `Selected ${message.type.toUpperCase()} template for ${message.id} was not found.` });
    }

    const template = (message.type === 'email' ? lookups.emailTemplates : lookups.smsTemplates)
      .find((entry) => entry.id === message.templateId);
    const requiredKeys = template?.templateVariables.map((variable) => variable.key) ?? [];

    for (const key of requiredKeys) {
      const mapping = message.templateMappings.find((entry) => entry.templateKey === key);
      if (!mapping) {
        issues.push({ step: 'messages', message: `Map template.${key} for ${message.type.toUpperCase()} step ${message.id}.` });
      }
    }

    if (requiredKeys.length > 0 && !definition.statement) {
      issues.push({ step: 'messages', message: `${message.type.toUpperCase()} template mappings require a statement step.` });
    }
  }

  return issues;
}

export function getStepIssues(issues: WorkflowValidationIssue[], step: WorkflowWizardStep) {
  return issues.filter((issue) => issue.step === step);
}

export function formatFilenamePatternPreview(pattern: string) {
  return pattern
    .replaceAll('{{customer.fullName}}', 'Aarav Patel')
    .replaceAll('{{customer.uid}}', 'LP-1042')
    .replaceAll('{{statement.period}}', 'May-2026')
    .replaceAll('{{statement.total_due}}', '12500');
}

export function buildWorkflowReviewSummary(definition: WorkflowDraftDefinitionV1, lookups: WorkflowEditorLookups) {
  const customerFilter = lookups.customerFilters.find((filter) => filter.id === definition.targeting.customerFilterId) ?? null;
  const transactionFilter = lookups.transactionFilters.find((filter) => filter.id === definition.targeting.transactionFilterId) ?? null;
  const statementTemplate = lookups.statementTemplates.find((template) => template.id === definition.statement?.templateId) ?? null;

  return [
    definition.trigger.type === 'schedule'
      ? `Runs on schedule ${definition.trigger.schedule.expression} (${definition.trigger.schedule.timezone}).`
      : 'Runs manually when started by an operator.',
    customerFilter
      ? `Targets ${customerFilter.name} (${customerFilter.customerCount} customers).`
      : 'Customer targeting is not configured yet.',
    transactionFilter
      ? `Uses transaction window ${transactionFilter.summary}.`
      : 'No transaction filter is applied.',
    statementTemplate && definition.statement
      ? `Generates ${statementTemplate.name} v${statementTemplate.version} and stores links for ${definition.statement.output.linkTtlDays} days.`
      : 'No statement report will be generated.',
    definition.messages.length > 0
      ? `Sends ${definition.messages.length} message step${definition.messages.length === 1 ? '' : 's'} after processing.`
      : 'No message steps are configured.',
  ];
}
