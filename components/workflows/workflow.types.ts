export const WORKFLOW_OUTPUT_KEYS = [
  'statement.asset_id',
  'statement.file_path',
  'statement.pdf',
  'statement.period',
  'statement.total_due',
  'statement.url',
] as const;

export type WorkflowOutputKey = (typeof WORKFLOW_OUTPUT_KEYS)[number];

export type WorkflowTemplateMapping = {
  templateKey: string;
  outputKey: WorkflowOutputKey;
};

export type WorkflowTriggerTypeValue = 'MANUAL' | 'SCHEDULE';
export type WorkflowDefinitionStatusView = 'draft' | 'pending_approval' | 'active' | 'archived';

export type WorkflowNodeType =
  | 'trigger.manual'
  | 'trigger.schedule'
  | 'trigger.api'
  | 'audience.load'
  | 'document.generate_statement'
  | 'communication.send_email'
  | 'communication.send_sms'
  | 'communication.send_whatsapp'
  | 'logic.condition'
  | 'logic.split_path'
  | 'logic.wait';

export type WorkflowScheduleConfig = {
  mode: 'cron';
  expression: string;
  timezone: string;
};

export type WorkflowTriggerConfig =
  | {
      type: 'manual';
    }
  | {
      type: 'schedule';
      schedule: WorkflowScheduleConfig;
    };

export type WorkflowNode =
  | {
      id: string;
      type: 'trigger.manual';
      config: Record<string, never>;
    }
  | {
      id: string;
      type: 'trigger.schedule';
      config: WorkflowScheduleConfig;
    }
  | {
      id: string;
      type: 'audience.load';
      config: {
        audienceId: string;
      };
    }
  | {
      id: string;
      type: 'document.generate_statement';
      config: {
        documentDefinitionId: string;
      };
    }
  | {
      id: string;
      type: 'communication.send_email';
      config: {
        emailTemplateId: string;
        templateMappings: WorkflowTemplateMapping[];
      };
    }
  | {
      id: string;
      type: 'communication.send_sms';
      config: {
        smsTemplateId: string;
        templateMappings: WorkflowTemplateMapping[];
      };
    };

export type WorkflowEdge = {
  from: string;
  to: string;
};

export type WorkflowDraftGraphV1 = {
  version: 1;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
};

export type WorkflowAudienceSnapshot = {
  audienceId: string;
  name: string;
  customerFilterId: string;
  customerFilterDefinition: unknown;
  transactionFilterId: string | null;
  transactionFilterDefinition: unknown | null;
};

export type WorkflowDocumentSnapshot = {
  documentDefinitionId: string;
  name: string;
  outputFormat: 'PDF';
  filenamePattern: string;
  linkTtlDays: number;
  storageFolderNodeId: string | null;
  statementTemplate: {
    id: string;
    name: string;
    version: number;
    status: 'PUBLISHED';
    source: string;
  };
};

export type WorkflowChannelTemplateSnapshot = {
  channel: 'email' | 'sms';
  templateId: string;
  name: string;
  variableKeys: string[];
  templateVariables: Array<{
    key: string;
    label: string;
    type: 'string' | 'url';
  }>;
  content: {
    subject?: string;
    mjml?: string;
    body?: string;
  };
  mappings: WorkflowTemplateMapping[];
};

export type WorkflowGraphV1 = {
  version: 1;
  trigger: WorkflowTriggerConfig;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  snapshots: {
    audiences: WorkflowAudienceSnapshot[];
    documents: WorkflowDocumentSnapshot[];
    templates: WorkflowChannelTemplateSnapshot[];
  };
};

export type WorkflowCompileResult = {
  triggerType: WorkflowTriggerTypeValue;
  triggerConfig: WorkflowTriggerConfig;
  compiledDefinition: WorkflowGraphV1;
};

export type WorkflowCommunicationStepDraft = {
  id: string;
  type: 'email' | 'sms';
  templateId: string;
  templateMappings: WorkflowTemplateMapping[];
};

export type WorkflowEditorState = {
  name: string;
  description: string;
  triggerType: WorkflowTriggerTypeValue;
  scheduleExpression: string;
  scheduleTimezone: string;
  audienceId: string;
  documentDefinitionId: string;
  communicationSteps: WorkflowCommunicationStepDraft[];
};
