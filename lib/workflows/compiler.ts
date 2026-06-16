import { z } from 'zod';
import { normalizeEmailTemplateTemplateVariables } from '@/lib/email-templates/variables';
import { normalizeSmsTemplateVariables } from '@/lib/sms-templates/variables';
import {
  workflowDraftDefinitionSchema,
  workflowDraftGraphSchema,
} from '@/components/workflows/workflow.schema';
import type {
  WorkflowAudienceSnapshot,
  WorkflowChannelTemplateSnapshot,
  WorkflowCompileResult,
  WorkflowDocumentSnapshot,
  WorkflowDraftDefinitionV1,
  WorkflowDraftGraphV1,
  WorkflowNode,
  WorkflowOutputKey,
  WorkflowTriggerConfig,
  WorkflowTriggerTypeValue,
} from '@/components/workflows/workflow.types';

export type WorkflowFilterResource = {
  id: string;
  name: string;
  definition: unknown;
};

export type WorkflowStatementTemplateResource = {
  id: string;
  name: string;
  version: number;
  status: string;
  source: string;
};

export type WorkflowChannelTemplateResource = {
  id: string;
  channel: 'email' | 'sms';
  name: string;
  variableKeys: string[];
  templateVariables: unknown;
  subject?: string;
  mjml?: string;
  body?: string;
};

export type WorkflowCompilerResources = {
  customerFilters: Map<string, WorkflowFilterResource>;
  transactionFilters: Map<string, WorkflowFilterResource>;
  statementTemplates: Map<string, WorkflowStatementTemplateResource>;
  emailTemplates: Map<string, WorkflowChannelTemplateResource>;
  smsTemplates: Map<string, WorkflowChannelTemplateResource>;
};

const DOCUMENT_OUTPUTS = new Set<WorkflowOutputKey>([
  'statement.asset_id',
  'statement.file_path',
  'statement.pdf',
  'statement.period',
  'statement.total_due',
  'statement.url',
]);

const cuidSchema = z.string().cuid();

export function parseWorkflowDraftDefinition(input: unknown): WorkflowDraftDefinitionV1 {
  const parsed = workflowDraftDefinitionSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid workflow definition.');
  }

  return parsed.data;
}

export function parseWorkflowDraftGraph(input: unknown): WorkflowDraftGraphV1 {
  const parsed = workflowDraftGraphSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid workflow graph.');
  }

  return parsed.data;
}

export function buildDefaultWorkflowDraftDefinition(input: {
  name: string;
  description?: string | null;
}): WorkflowDraftDefinitionV1 {
  return {
    version: 1,
    name: input.name,
    description: input.description?.trim() ?? '',
    trigger: {
      type: 'manual',
    },
    targeting: {
      customerFilterId: '',
      transactionFilterId: '',
    },
    statement: null,
    messages: [],
  };
}

export function buildDefaultWorkflowDraftGraph(): WorkflowDraftGraphV1 {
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

function ensureCuid(value: string, label: string) {
  if (!cuidSchema.safeParse(value).success) {
    throw new Error(`${label} is required.`);
  }
}

export function workflowDefinitionToGraph(definitionInput: WorkflowDraftDefinitionV1): WorkflowDraftGraphV1 {
  const definition = parseWorkflowDraftDefinition(definitionInput);
  ensureCuid(definition.targeting.customerFilterId, 'Customer filter');

  if (definition.statement) {
    ensureCuid(definition.statement.templateId, 'Statement template');
  }

  const nodes: WorkflowDraftGraphV1['nodes'] = [
    definition.trigger.type === 'schedule'
      ? {
          id: 'trigger_schedule',
          type: 'trigger.schedule',
          config: definition.trigger.schedule,
        }
      : {
          id: 'trigger_manual',
          type: 'trigger.manual',
          config: {},
        },
    {
      id: 'audience',
      type: 'audience.load',
      config: {
        customerFilterId: definition.targeting.customerFilterId,
        transactionFilterId: definition.targeting.transactionFilterId || null,
      },
    },
  ];

  if (definition.statement) {
    nodes.push({
      id: 'document',
      type: 'document.generate_statement',
      config: {
        statementTemplateId: definition.statement.templateId,
        outputFormat: definition.statement.output.format,
        filenamePattern: definition.statement.output.filenamePattern,
        storageFolderNodeId: definition.statement.output.storageFolderNodeId || null,
        linkTtlDays: definition.statement.output.linkTtlDays,
      },
    });
  }

  for (const message of definition.messages) {
    if (message.type === 'email') {
      ensureCuid(message.templateId, 'Email template');
      nodes.push({
        id: message.id,
        type: 'communication.send_email',
        config: {
          emailTemplateId: message.templateId,
          templateMappings: message.templateMappings,
        },
      });
      continue;
    }

    ensureCuid(message.templateId, 'SMS template');
    nodes.push({
      id: message.id,
      type: 'communication.send_sms',
      config: {
        smsTemplateId: message.templateId,
        templateMappings: message.templateMappings,
      },
    });
  }

  const edges: WorkflowDraftGraphV1['edges'] = [];
  for (let index = 0; index < nodes.length - 1; index += 1) {
    edges.push({
      from: nodes[index].id,
      to: nodes[index + 1].id,
    });
  }

  return {
    version: 1,
    nodes,
    edges,
  };
}

export function workflowGraphToDefinition(graphInput: WorkflowDraftGraphV1, workflow?: {
  name?: string | null;
  description?: string | null;
}): WorkflowDraftDefinitionV1 {
  const graph = parseWorkflowDraftGraph(graphInput);
  const triggerNode = graph.nodes.find((node) => node.type === 'trigger.manual' || node.type === 'trigger.schedule');
  const audienceNode = graph.nodes.find((node) => node.type === 'audience.load');
  const documentNode = graph.nodes.find((node) => node.type === 'document.generate_statement');
  const messages = graph.nodes
    .filter((node) => node.type === 'communication.send_email' || node.type === 'communication.send_sms')
    .map((node) => ({
      id: node.id,
      type: node.type === 'communication.send_email' ? 'email' : 'sms',
      templateId: node.type === 'communication.send_email' ? node.config.emailTemplateId : node.config.smsTemplateId,
      templateMappings: node.config.templateMappings,
    })) satisfies WorkflowDraftDefinitionV1['messages'];

  return {
    version: 1,
    name: workflow?.name?.trim() || 'Untitled Workflow',
    description: workflow?.description?.trim() || '',
    trigger: triggerNode?.type === 'trigger.schedule'
      ? {
          type: 'schedule',
          schedule: triggerNode.config,
        }
      : {
          type: 'manual',
        },
    targeting: {
      customerFilterId: audienceNode?.type === 'audience.load' ? audienceNode.config.customerFilterId : '',
      transactionFilterId: audienceNode?.type === 'audience.load' ? audienceNode.config.transactionFilterId ?? '' : '',
    },
    statement: documentNode?.type === 'document.generate_statement'
      ? {
          templateId: documentNode.config.statementTemplateId,
          output: {
            format: documentNode.config.outputFormat,
            filenamePattern: documentNode.config.filenamePattern,
            storageFolderNodeId: documentNode.config.storageFolderNodeId ?? '',
            linkTtlDays: documentNode.config.linkTtlDays,
          },
        }
      : null,
    messages,
  };
}

function ensureUniqueNodeIds(nodes: WorkflowNode[]) {
  const seen = new Set<string>();

  for (const node of nodes) {
    if (seen.has(node.id)) {
      throw new Error(`Duplicate workflow node id: ${node.id}`);
    }

    seen.add(node.id);
  }
}

function buildGraphMaps(graph: WorkflowDraftGraphV1) {
  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();

  for (const node of graph.nodes) {
    incoming.set(node.id, []);
    outgoing.set(node.id, []);
  }

  for (const edge of graph.edges) {
    if (!nodesById.has(edge.from) || !nodesById.has(edge.to)) {
      throw new Error('Workflow graph contains edges that reference missing nodes.');
    }

    incoming.get(edge.to)?.push(edge.from);
    outgoing.get(edge.from)?.push(edge.to);
  }

  return { incoming, outgoing };
}

function topologicalSort(graph: WorkflowDraftGraphV1, incoming: Map<string, string[]>, outgoing: Map<string, string[]>): string[] {
  const queue = [...graph.nodes.filter((node) => (incoming.get(node.id)?.length ?? 0) === 0).map((node) => node.id)];
  const remainingIncoming = new Map<string, number>(
    [...incoming.entries()].map(([nodeId, parents]) => [nodeId, parents.length]),
  );
  const ordered: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) {
      break;
    }

    ordered.push(current);
    for (const next of outgoing.get(current) ?? []) {
      const nextCount = (remainingIncoming.get(next) ?? 0) - 1;
      remainingIncoming.set(next, nextCount);
      if (nextCount === 0) {
        queue.push(next);
      }
    }
  }

  if (ordered.length !== graph.nodes.length) {
    throw new Error('Workflow graph cannot contain cycles.');
  }

  return ordered;
}

function computeAncestors(
  orderedNodeIds: string[],
  incoming: Map<string, string[]>,
): Map<string, Set<string>> {
  const ancestors = new Map<string, Set<string>>();

  for (const nodeId of orderedNodeIds) {
    const currentAncestors = new Set<string>();

    for (const parentId of incoming.get(nodeId) ?? []) {
      currentAncestors.add(parentId);
      for (const ancestorId of ancestors.get(parentId) ?? []) {
        currentAncestors.add(ancestorId);
      }
    }

    ancestors.set(nodeId, currentAncestors);
  }

  return ancestors;
}

function ensureSingleConnectedFlow(graph: WorkflowDraftGraphV1, outgoing: Map<string, string[]>) {
  const triggerNode = graph.nodes.find((node) => node.type.startsWith('trigger.'));
  if (!triggerNode) {
    throw new Error('Workflow must include exactly one trigger node.');
  }

  const visited = new Set<string>();
  const queue = [triggerNode.id];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || visited.has(current)) {
      continue;
    }

    visited.add(current);
    for (const next of outgoing.get(current) ?? []) {
      if (!visited.has(next)) {
        queue.push(next);
      }
    }
  }

  if (visited.size !== graph.nodes.length) {
    throw new Error('Workflow must be a single connected flow.');
  }
}

function resolveTrigger(nodes: WorkflowNode[]): {
  triggerType: WorkflowTriggerTypeValue;
  triggerConfig: WorkflowTriggerConfig;
} {
  const triggerNodes = nodes.filter((node) => node.type.startsWith('trigger.'));
  if (triggerNodes.length !== 1) {
    throw new Error('Workflow must include exactly one trigger node.');
  }

  const triggerNode = triggerNodes[0];

  if (triggerNode.type === 'trigger.manual') {
    return {
      triggerType: 'MANUAL',
      triggerConfig: { type: 'manual' },
    };
  }

  if (triggerNode.type === 'trigger.schedule') {
    return {
      triggerType: 'SCHEDULE',
      triggerConfig: {
        type: 'schedule',
        schedule: triggerNode.config,
      },
    };
  }

  throw new Error(`Unsupported trigger node type: ${triggerNode.type}`);
}

function buildAudienceSnapshot(
  nodeConfig: Extract<WorkflowNode, { type: 'audience.load' }>['config'],
  customerFilterResource: WorkflowFilterResource,
  transactionFilterResource?: WorkflowFilterResource | null,
): WorkflowAudienceSnapshot {
  return {
    name: nodeConfig.name,
    description: nodeConfig.description,
    customerFilterId: customerFilterResource.id,
    customerFilterDefinition: customerFilterResource.definition,
    transactionFilterId: transactionFilterResource?.id ?? null,
    transactionFilterDefinition: transactionFilterResource?.definition ?? null,
  };
}

function buildDocumentSnapshot(
  nodeConfig: Extract<WorkflowNode, { type: 'document.generate_statement' }>['config'],
  templateResource: WorkflowStatementTemplateResource,
): WorkflowDocumentSnapshot {
  if (templateResource.status !== 'PUBLISHED') {
    throw new Error(`Statement template "${templateResource.name}" must be published to be used in a workflow.`);
  }

  return {
    statementTemplate: {
      id: templateResource.id,
      name: templateResource.name,
      version: templateResource.version,
      status: 'PUBLISHED',
      source: templateResource.source,
    },
    outputFormat: nodeConfig.outputFormat,
    filenamePattern: nodeConfig.filenamePattern,
    storageFolderNodeId: nodeConfig.storageFolderNodeId ?? null,
    linkTtlDays: nodeConfig.linkTtlDays,
  };
}

function buildTemplateSnapshot(
  resource: WorkflowChannelTemplateResource,
  mappings: Array<{ templateKey: string; outputKey: WorkflowOutputKey }>,
): WorkflowChannelTemplateSnapshot {
  const normalizedTemplateVariables = resource.channel === 'email'
    ? normalizeEmailTemplateTemplateVariables(resource.templateVariables)
    : normalizeSmsTemplateVariables(resource.templateVariables).map(({ key, label, type }) => ({ key, label, type }));

  return {
    channel: resource.channel,
    templateId: resource.id,
    name: resource.name,
    variableKeys: resource.variableKeys,
    templateVariables: normalizedTemplateVariables,
    content: resource.channel === 'email'
      ? {
          subject: resource.subject ?? '',
          mjml: resource.mjml ?? '',
        }
      : {
          body: resource.body ?? '',
        },
    mappings,
  };
}

function ensureTemplateMappings(
  node: Extract<WorkflowNode, { type: 'communication.send_email' | 'communication.send_sms' }>,
  hasDocumentUpstream: boolean,
  resource: WorkflowChannelTemplateResource,
) {
  const normalizedTemplateVariables = resource.channel === 'email'
    ? normalizeEmailTemplateTemplateVariables(resource.templateVariables)
    : normalizeSmsTemplateVariables(resource.templateVariables);

  const mappingsByKey = new Map(node.config.templateMappings.map((mapping) => [mapping.templateKey, mapping.outputKey]));

  for (const variable of normalizedTemplateVariables) {
    const outputKey = mappingsByKey.get(variable.key);
    if (!outputKey) {
      throw new Error(`Template variable "${variable.key}" on ${resource.name} must be mapped in the workflow.`);
    }

    if (!DOCUMENT_OUTPUTS.has(outputKey)) {
      throw new Error(`Workflow output "${outputKey}" is not supported in phase 1.`);
    }

    if (!hasDocumentUpstream) {
      throw new Error(`Template variable "${variable.key}" on ${resource.name} requires a document generation step upstream.`);
    }
  }
}

export function compileWorkflowGraph(input: {
  draftGraph: unknown;
  resources: WorkflowCompilerResources;
}) {
  const draftGraph = parseWorkflowDraftGraph(input.draftGraph);
  ensureUniqueNodeIds(draftGraph.nodes);

  const { incoming, outgoing } = buildGraphMaps(draftGraph);
  const orderedNodeIds = topologicalSort(draftGraph, incoming, outgoing);
  ensureSingleConnectedFlow(draftGraph, outgoing);
  const ancestors = computeAncestors(orderedNodeIds, incoming);
  const { triggerType, triggerConfig } = resolveTrigger(draftGraph.nodes);

  const audienceNodes = draftGraph.nodes.filter((node) => node.type === 'audience.load');
  if (audienceNodes.length !== 1) {
    throw new Error('Workflow must include exactly one audience node.');
  }

  const documentNodes = draftGraph.nodes.filter((node) => node.type === 'document.generate_statement');
  if (documentNodes.length > 1) {
    throw new Error('Workflow can include at most one document generation node in phase 1.');
  }

  const audienceSnapshots = new Map<string, WorkflowAudienceSnapshot>();
  const documentSnapshots = new Map<string, WorkflowDocumentSnapshot>();
  const templateSnapshots = new Map<string, WorkflowChannelTemplateSnapshot>();

  for (const nodeId of orderedNodeIds) {
    const node = draftGraph.nodes.find((entry) => entry.id === nodeId);
    if (!node) {
      continue;
    }

    if (node.type === 'audience.load') {
      const customerFilterResource = input.resources.customerFilters.get(node.config.customerFilterId);
      if (!customerFilterResource) {
        throw new Error('Selected customer filter was not found.');
      }

      const transactionFilterResource = node.config.transactionFilterId
        ? input.resources.transactionFilters.get(node.config.transactionFilterId)
        : null;

      if (node.config.transactionFilterId && !transactionFilterResource) {
        throw new Error('Selected transaction filter was not found.');
      }

      audienceSnapshots.set('audience', buildAudienceSnapshot(node.config, customerFilterResource, transactionFilterResource));
      continue;
    }

    if (node.type === 'document.generate_statement') {
      const resource = input.resources.statementTemplates.get(node.config.statementTemplateId);
      if (!resource) {
        throw new Error('Selected statement template was not found.');
      }

      documentSnapshots.set('document', buildDocumentSnapshot(node.config, resource));
      continue;
    }

    if (node.type === 'communication.send_email' || node.type === 'communication.send_sms') {
      const hasAudienceUpstream = [...(ancestors.get(node.id) ?? [])].some((ancestorId) => {
        const ancestorNode = draftGraph.nodes.find((entry) => entry.id === ancestorId);
        return ancestorNode?.type === 'audience.load';
      });

      if (!hasAudienceUpstream) {
        throw new Error('Communication steps must be downstream of the audience step.');
      }

      const hasDocumentUpstream = [...(ancestors.get(node.id) ?? [])].some((ancestorId) => {
        const ancestorNode = draftGraph.nodes.find((entry) => entry.id === ancestorId);
        return ancestorNode?.type === 'document.generate_statement';
      });

      const resource = node.type === 'communication.send_email'
        ? input.resources.emailTemplates.get(node.config.emailTemplateId)
        : input.resources.smsTemplates.get(node.config.smsTemplateId);

      if (!resource) {
        throw new Error('Selected communication template was not found.');
      }

      ensureTemplateMappings(node, hasDocumentUpstream, resource);
      templateSnapshots.set(
        `${resource.channel}:${resource.id}`,
        buildTemplateSnapshot(resource, node.config.templateMappings),
      );
    }
  }

  return {
    triggerType,
    triggerConfig,
    compiledDefinition: {
      version: 1 as const,
      trigger: triggerConfig,
      nodes: draftGraph.nodes,
      edges: draftGraph.edges,
      snapshots: {
        audiences: [...audienceSnapshots.values()],
        documents: [...documentSnapshots.values()],
        templates: [...templateSnapshots.values()],
      },
    },
  };
}

export function compileWorkflowDefinition(input: {
  draftDefinition: unknown;
  resources: WorkflowCompilerResources;
}): WorkflowCompileResult {
  const draftDefinition = parseWorkflowDraftDefinition(input.draftDefinition);
  const draftGraph = workflowDefinitionToGraph(draftDefinition);
  const graphCompileResult = compileWorkflowGraph({
    draftGraph,
    resources: input.resources,
  });

  return {
    triggerType: graphCompileResult.triggerType,
    triggerConfig: graphCompileResult.triggerConfig,
    draftDefinition,
    draftGraph,
    compiledDefinition: graphCompileResult.compiledDefinition,
  };
}
