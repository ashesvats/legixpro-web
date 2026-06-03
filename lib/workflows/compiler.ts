import { normalizeEmailTemplateTemplateVariables } from '@/lib/email-templates/variables';
import { normalizeSmsTemplateVariables } from '@/lib/sms-templates/variables';
import { workflowDraftGraphSchema } from '@/components/workflows/workflow.schema';
import type {
  WorkflowAudienceSnapshot,
  WorkflowChannelTemplateSnapshot,
  WorkflowCompileResult,
  WorkflowDocumentSnapshot,
  WorkflowDraftGraphV1,
  WorkflowNode,
  WorkflowOutputKey,
  WorkflowTriggerConfig,
  WorkflowTriggerTypeValue,
} from '@/components/workflows/workflow.types';

export type WorkflowAudienceResource = {
  id: string;
  name: string;
  customerFilterId: string;
  customerFilterDefinition: unknown;
  transactionFilterId: string | null;
  transactionFilterDefinition: unknown | null;
};

export type WorkflowDocumentResource = {
  id: string;
  name: string;
  outputFormat: 'PDF';
  filenamePattern: string;
  linkTtlDays: number;
  storageFolderNodeId: string | null;
  statementTemplate: {
    id: string;
    name: string;
    version: number;
    status: string;
    source: string;
  };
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

type WorkflowCompilerResources = {
  audiences: Map<string, WorkflowAudienceResource>;
  documents: Map<string, WorkflowDocumentResource>;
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

function parseDraftGraph(input: unknown): WorkflowDraftGraphV1 {
  const parsed = workflowDraftGraphSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Invalid workflow graph.');
  }

  return parsed.data;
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

  return { nodesById, incoming, outgoing };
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

function resolveTrigger(nodes: WorkflowNode[]): { triggerNode: WorkflowNode; triggerType: WorkflowTriggerTypeValue; triggerConfig: WorkflowTriggerConfig } {
  const triggerNodes = nodes.filter((node) => node.type.startsWith('trigger.'));
  if (triggerNodes.length !== 1) {
    throw new Error('Workflow must include exactly one trigger node.');
  }

  const triggerNode = triggerNodes[0];

  if (triggerNode.type === 'trigger.manual') {
    return {
      triggerNode,
      triggerType: 'MANUAL',
      triggerConfig: { type: 'manual' },
    };
  }

  if (triggerNode.type === 'trigger.schedule') {
    return {
      triggerNode,
      triggerType: 'SCHEDULE',
      triggerConfig: {
        type: 'schedule',
        schedule: triggerNode.config,
      },
    };
  }

  throw new Error(`Unsupported trigger node type: ${triggerNode.type}`);
}

function buildAudienceSnapshot(resource: WorkflowAudienceResource): WorkflowAudienceSnapshot {
  return {
    audienceId: resource.id,
    name: resource.name,
    customerFilterId: resource.customerFilterId,
    customerFilterDefinition: resource.customerFilterDefinition,
    transactionFilterId: resource.transactionFilterId,
    transactionFilterDefinition: resource.transactionFilterDefinition,
  };
}

function buildDocumentSnapshot(resource: WorkflowDocumentResource): WorkflowDocumentSnapshot {
  if (resource.statementTemplate.status !== 'PUBLISHED') {
    throw new Error(`Document definition "${resource.name}" must reference a published statement template.`);
  }

  return {
    documentDefinitionId: resource.id,
    name: resource.name,
    outputFormat: resource.outputFormat,
    filenamePattern: resource.filenamePattern,
    linkTtlDays: resource.linkTtlDays,
    storageFolderNodeId: resource.storageFolderNodeId,
    statementTemplate: {
      id: resource.statementTemplate.id,
      name: resource.statementTemplate.name,
      version: resource.statementTemplate.version,
      status: 'PUBLISHED',
      source: resource.statementTemplate.source,
    },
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

export function compileWorkflowDefinition(input: {
  draftGraph: unknown;
  resources: WorkflowCompilerResources;
}): WorkflowCompileResult {
  const draftGraph = parseDraftGraph(input.draftGraph);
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
      const resource = input.resources.audiences.get(node.config.audienceId);
      if (!resource) {
        throw new Error('Selected workflow audience was not found.');
      }

      audienceSnapshots.set(resource.id, buildAudienceSnapshot(resource));
      continue;
    }

    if (node.type === 'document.generate_statement') {
      const resource = input.resources.documents.get(node.config.documentDefinitionId);
      if (!resource) {
        throw new Error('Selected workflow document definition was not found.');
      }

      documentSnapshots.set(resource.id, buildDocumentSnapshot(resource));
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
      version: 1,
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
