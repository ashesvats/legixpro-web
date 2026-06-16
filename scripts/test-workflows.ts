import assert from 'node:assert/strict';
import {
  buildDefaultWorkflowDraftDefinition,
  compileWorkflowDefinition,
  workflowGraphToDefinition,
} from '@/lib/workflows/compiler';
import {
  buildWorkflowReviewSummary,
  validateWorkflowDraftDefinition,
} from '@/components/workflows/workflow-editor-helpers';
import type { WorkflowDraftDefinitionV1 } from '@/components/workflows/workflow.types';

const resources = {
  customerFilters: new Map([
    ['ck12345678901234567890123', { id: 'ck12345678901234567890123', name: 'Email opted in', definition: { version: 1 } }],
  ]),
  transactionFilters: new Map([
    ['ck12345678901234567890124', { id: 'ck12345678901234567890124', name: 'June 2026', definition: { version: 1 } }],
  ]),
  statementTemplates: new Map([
    ['ck12345678901234567890125', { id: 'ck12345678901234567890125', name: 'Monthly Statement', version: 3, status: 'PUBLISHED', source: '<Statement />' }],
  ]),
  emailTemplates: new Map([
    ['ck12345678901234567890126', {
      id: 'ck12345678901234567890126',
      channel: 'email' as const,
      name: 'Statement email',
      variableKeys: ['statement_link'],
      templateVariables: [{ key: 'statement_link', label: 'Statement link', type: 'url' }],
      subject: 'Your statement',
      mjml: '<mjml />',
    }],
  ]),
  smsTemplates: new Map([
    ['ck12345678901234567890127', {
      id: 'ck12345678901234567890127',
      channel: 'sms' as const,
      name: 'Statement SMS',
      variableKeys: ['statement_link'],
      templateVariables: [{ key: 'statement_link', label: 'Statement link', type: 'url' }],
      body: 'Open {{template.statement_link}}',
    }],
  ]),
};

const lookups = {
  customerFilters: [
    { id: 'ck12345678901234567890123', name: 'Email opted in', summary: 'Email opted in is true', customerCount: 42 },
  ],
  transactionFilters: [
    {
      id: 'ck12345678901234567890124',
      name: 'June 2026',
      customerFilterName: 'Email opted in',
      customerFilterSummary: 'Email opted in is true',
      summary: 'Transaction date between Jun 1 and Jun 30',
      customerCount: 42,
      transactionCount: 128,
    },
  ],
  statementTemplates: [
    { id: 'ck12345678901234567890125', name: 'Monthly Statement', version: 3, updatedAt: new Date(), editorHref: '/statement-template/ck12345678901234567890125/edit' },
  ],
  storageFolders: [
    { id: 'ck12345678901234567890128', name: 'Statements' },
  ],
  emailTemplates: [
    {
      id: 'ck12345678901234567890126',
      name: 'Statement email',
      channel: 'email' as const,
      variableKeys: ['statement_link'],
      templateVariables: [{ key: 'statement_link', label: 'Statement link', type: 'url' as const }],
      editorHref: '/email-templates/ck12345678901234567890126/edit',
    },
  ],
  smsTemplates: [
    {
      id: 'ck12345678901234567890127',
      name: 'Statement SMS',
      channel: 'sms' as const,
      variableKeys: ['statement_link'],
      templateVariables: [{ key: 'statement_link', label: 'Statement link', type: 'url' as const }],
      editorHref: '/sms-templates/ck12345678901234567890127/edit',
    },
  ],
};

const completeDraft: WorkflowDraftDefinitionV1 = {
  version: 1,
  name: 'Monthly statement delivery',
  description: 'Send statements on the first of each month.',
  trigger: {
    type: 'schedule',
    schedule: {
      mode: 'cron',
      expression: '0 9 1 * *',
      timezone: 'Asia/Kolkata',
    },
  },
  targeting: {
    customerFilterId: 'ck12345678901234567890123',
    transactionFilterId: 'ck12345678901234567890124',
  },
  statement: {
    templateId: 'ck12345678901234567890125',
    output: {
      format: 'PDF',
      filenamePattern: 'Statement_{{customer.fullName}}',
      storageFolderNodeId: 'ck12345678901234567890128',
      linkTtlDays: 30,
    },
  },
  messages: [
    {
      id: 'email_primary',
      type: 'email',
      templateId: 'ck12345678901234567890126',
      templateMappings: [
        {
          templateKey: 'statement_link',
          outputKey: 'statement.url',
        },
      ],
    },
  ],
};

const defaultDraft = buildDefaultWorkflowDraftDefinition({
  name: 'Untitled Workflow',
});
assert.equal(defaultDraft.trigger.type, 'manual');
assert.equal(defaultDraft.targeting.customerFilterId, '');
assert.equal(defaultDraft.messages.length, 0);

const compileResult = compileWorkflowDefinition({
  draftDefinition: completeDraft,
  resources,
});
assert.equal(compileResult.triggerType, 'SCHEDULE');
assert.equal(compileResult.draftGraph.nodes[0]?.type, 'trigger.schedule');
assert.equal(compileResult.compiledDefinition.snapshots.documents.length, 1);
assert.equal(compileResult.compiledDefinition.snapshots.templates.length, 1);

const roundTrip = workflowGraphToDefinition(compileResult.draftGraph, {
  name: completeDraft.name,
  description: completeDraft.description,
});
assert.equal(roundTrip.name, completeDraft.name);
assert.equal(roundTrip.statement?.templateId, completeDraft.statement?.templateId);

assert.throws(() => compileWorkflowDefinition({
  draftDefinition: {
    ...completeDraft,
    targeting: {
      customerFilterId: '',
      transactionFilterId: '',
    },
  },
  resources,
}));

const validationIssues = validateWorkflowDraftDefinition({
  ...completeDraft,
  targeting: {
    customerFilterId: '',
    transactionFilterId: '',
  },
  messages: [{
    ...completeDraft.messages[0],
    templateMappings: [],
  }],
}, lookups);
assert.ok(validationIssues.some((issue) => issue.step === 'targeting'));
assert.ok(validationIssues.some((issue) => issue.step === 'messages'));

const reviewSummary = buildWorkflowReviewSummary(completeDraft, lookups);
assert.ok(reviewSummary.some((line) => line.includes('Runs on schedule')));
assert.ok(reviewSummary.some((line) => line.includes('Generates Monthly Statement')));

console.log('workflow tests passed');
