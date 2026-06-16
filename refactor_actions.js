import * as fs from 'fs';
import * as path from 'path';

const file = path.resolve('app/actions/workflow_actions.ts');
let content = fs.readFileSync(file, 'utf8');

// 1. Remove list/create/update functions
const functionsToRemove = [
  'listWorkflowAudiences',
  'createWorkflowAudience',
  'updateWorkflowAudience',
  'listWorkflowDocumentDefinitions',
  'createWorkflowDocumentDefinition',
  'updateWorkflowDocumentDefinition',
  'countAudienceCustomers', // used by listWorkflowAudiences
];

for (const fn of functionsToRemove) {
  // Find start of function
  const regex = new RegExp(`export async function ${fn}\\([\\s\\S]*?\\n}`);
  content = content.replace(regex, ''); // rough replace, might leave closing braces if nested
  // Actually, an AST parser would be better, but regex for top-level functions is usually:
  const betterRegex = new RegExp(`export async function ${fn}\\([\\s\\S]*?\\n}\\n`, 'g');
  content = content.replace(betterRegex, '');
}

// remove countAudienceCustomers which is not exported
content = content.replace(/async function countAudienceCustomers[\s\S]*?\n}\n/g, '');

// 2. Replace loadCompileResources
const newLoadCompileResources = `async function loadCompileResources(draftGraph: WorkflowDraftGraphV1) {
  const customerFilterIds = new Set<string>();
  const transactionFilterIds = new Set<string>();
  const statementTemplateIds = new Set<string>();
  const emailTemplateIds = new Set<string>();
  const smsTemplateIds = new Set<string>();

  for (const node of draftGraph.nodes) {
    if (node.type === 'audience.load') {
      customerFilterIds.add(node.config.customerFilterId);
      if (node.config.transactionFilterId) {
        transactionFilterIds.add(node.config.transactionFilterId);
      }
    }

    if (node.type === 'document.generate_statement') {
      statementTemplateIds.add(node.config.statementTemplateId);
    }

    if (node.type === 'communication.send_email') {
      emailTemplateIds.add(node.config.emailTemplateId);
    }

    if (node.type === 'communication.send_sms') {
      smsTemplateIds.add(node.config.smsTemplateId);
    }
  }

  const [customerFilters, transactionFilters, statementTemplates, emailTemplates, smsTemplates] = await Promise.all([
    prisma.customerFilter.findMany({
      where: { id: { in: [...customerFilterIds] } },
      select: { id: true, name: true, definition: true },
    }),
    prisma.transactionFilter.findMany({
      where: { id: { in: [...transactionFilterIds] } },
      select: { id: true, name: true, definition: true },
    }),
    prisma.template.findMany({
      where: { id: { in: [...statementTemplateIds] } },
      select: { id: true, name: true, version: true, status: true, source: true },
    }),
    prisma.emailTemplate.findMany({
      where: { id: { in: [...emailTemplateIds] } },
      select: { id: true, name: true, subject: true, mjml: true, variableKeys: true, templateVariables: true },
    }),
    prisma.smsTemplate.findMany({
      where: { id: { in: [...smsTemplateIds] } },
      select: { id: true, name: true, body: true, variableKeys: true, templateVariables: true },
    }),
  ]);

  return {
    customerFilters: new Map(customerFilters.map((f) => [f.id, f])),
    transactionFilters: new Map(transactionFilters.map((f) => [f.id, f])),
    statementTemplates: new Map(statementTemplates.map((t) => [t.id, t])),
    emailTemplates: new Map(emailTemplates.map((template) => [template.id, {
      id: template.id,
      channel: 'email' as const,
      name: template.name,
      variableKeys: Array.isArray(template.variableKeys) ? template.variableKeys.filter((value): value is string => typeof value === 'string') : [],
      templateVariables: template.templateVariables,
      subject: template.subject,
      mjml: template.mjml,
    }])),
    smsTemplates: new Map(smsTemplates.map((template) => [template.id, {
      id: template.id,
      channel: 'sms' as const,
      name: template.name,
      variableKeys: Array.isArray(template.variableKeys) ? template.variableKeys.filter((value): value is string => typeof value === 'string') : [],
      templateVariables: template.templateVariables,
      body: template.body,
    }])),
  };
}
`;

content = content.replace(/async function loadCompileResources[\s\S]*?smsTemplates:\s*new Map\([\s\S]*?\}\]\)\),\n  \};\n}\n/g, newLoadCompileResources);

// 3. Remove schemas
content = content.replace(/const workflowAudienceInputSchema =[\s\S]*?\n\}\);\n/g, '');
content = content.replace(/const workflowAudienceUpdateSchema =[\s\S]*?\n\}\);\n/g, '');
content = content.replace(/const workflowDocumentInputSchema =[\s\S]*?\n\}\);\n/g, '');
content = content.replace(/const workflowDocumentUpdateSchema =[\s\S]*?\n\}\);\n/g, '');

// 4. Update buildDefaultWorkflowDraftGraph to not require audienceId
const newBuildDefault = `function buildDefaultWorkflowDraftGraph(): WorkflowDraftGraphV1 {
  return {
    version: 1,
    nodes: [
      {
        id: 'trigger_manual',
        type: 'trigger.manual',
        config: {},
      },
    ],
    edges: [],
  };
}
`;
content = content.replace(/function buildDefaultWorkflowDraftGraph[\s\S]*?\n}\n/g, newBuildDefault);

// 5. Update createWorkflow to not look for default audience
content = content.replace(/const defaultAudience = await prisma.workflowAudience.findFirst\(\{[\s\S]*?\}\);\n\n  if \(\!defaultAudience\) \{\n    return \{ success: false, error: 'Create at least one workflow audience before creating a workflow.' \};\n  \}\n/g, '');
content = content.replace(/toJsonValue\(buildDefaultWorkflowDraftGraph\(defaultAudience\.id\)\)/g, 'toJsonValue(buildDefaultWorkflowDraftGraph())');

// 6. Types removed
content = content.replace(/export type WorkflowAudienceListItem = \{[\s\S]*?\n\};\n/g, '');
content = content.replace(/export type WorkflowDocumentDefinitionListItem = \{[\s\S]*?\n\};\n/g, '');

// Write it back
fs.writeFileSync(file, content);
console.log('Done refactoring workflow_actions.ts');
