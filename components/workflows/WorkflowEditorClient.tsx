'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  approveAndActivateWorkflow,
  submitWorkflowForApproval,
  updateWorkflowDraft,
  type WorkflowAudienceListItem,
  type WorkflowDocumentDefinitionListItem,
  type WorkflowEditorPayload,
  type WorkflowTemplateOption,
} from '@/app/actions/workflow_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  WORKFLOW_OUTPUT_KEYS,
  type WorkflowCommunicationStepDraft,
  type WorkflowDraftGraphV1,
  type WorkflowEditorState,
} from '@/components/workflows/workflow.types';
import { cn } from '@/lib/utils';

type WorkflowEditorClientProps = {
  workflow: WorkflowEditorPayload;
  audiences: WorkflowAudienceListItem[];
  documents: WorkflowDocumentDefinitionListItem[];
  emailTemplates: WorkflowTemplateOption[];
  smsTemplates: WorkflowTemplateOption[];
};

function sortWorkflowNodes(graph: WorkflowDraftGraphV1) {
  const incoming = new Map<string, number>(graph.nodes.map((node) => [node.id, 0]));
  const outgoing = new Map<string, string[]>(graph.nodes.map((node) => [node.id, []]));

  for (const edge of graph.edges) {
    incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1);
    outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge.to]);
  }

  const queue = graph.nodes.filter((node) => (incoming.get(node.id) ?? 0) === 0).map((node) => node.id);
  const ordered: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) {
      break;
    }

    ordered.push(current);
    for (const next of outgoing.get(current) ?? []) {
      const nextCount = (incoming.get(next) ?? 0) - 1;
      incoming.set(next, nextCount);
      if (nextCount === 0) {
        queue.push(next);
      }
    }
  }

  return ordered.map((nodeId) => graph.nodes.find((node) => node.id === nodeId)).filter(Boolean) as WorkflowDraftGraphV1['nodes'];
}

function graphToEditorState(workflow: WorkflowEditorPayload): WorkflowEditorState {
  const orderedNodes = sortWorkflowNodes(workflow.draftGraph);
  const triggerNode = orderedNodes.find((node) => node.type === 'trigger.manual' || node.type === 'trigger.schedule');
  const audienceNode = orderedNodes.find((node) => node.type === 'audience.load');
  const documentNode = orderedNodes.find((node) => node.type === 'document.generate_statement');
  const communicationSteps: WorkflowCommunicationStepDraft[] = orderedNodes
    .filter((node) => node.type === 'communication.send_email' || node.type === 'communication.send_sms')
    .map((node) => ({
      id: node.id,
      type: node.type === 'communication.send_email' ? 'email' : 'sms',
      templateId: node.type === 'communication.send_email' ? node.config.emailTemplateId : node.config.smsTemplateId,
      templateMappings: node.config.templateMappings,
    }));

  return {
    name: workflow.name,
    description: workflow.description,
    triggerType: triggerNode?.type === 'trigger.schedule' ? 'SCHEDULE' : 'MANUAL',
    scheduleExpression: triggerNode?.type === 'trigger.schedule' ? triggerNode.config.expression : '0 9 1 * *',
    scheduleTimezone: triggerNode?.type === 'trigger.schedule' ? triggerNode.config.timezone : 'Asia/Kolkata',
    audienceId: audienceNode?.config.audienceId ?? '',
    documentDefinitionId: documentNode?.config.documentDefinitionId ?? '',
    communicationSteps,
  };
}

function editorStateToGraph(state: WorkflowEditorState): WorkflowDraftGraphV1 {
  const nodes: WorkflowDraftGraphV1['nodes'] = [
    state.triggerType === 'SCHEDULE'
      ? {
          id: 'trigger_schedule',
          type: 'trigger.schedule',
          config: {
            mode: 'cron',
            expression: state.scheduleExpression,
            timezone: state.scheduleTimezone,
          },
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
        audienceId: state.audienceId,
      },
    },
  ];

  if (state.documentDefinitionId) {
    nodes.push({
      id: 'document',
      type: 'document.generate_statement',
      config: {
        documentDefinitionId: state.documentDefinitionId,
      },
    });
  }

  for (const step of state.communicationSteps) {
    nodes.push(
      step.type === 'email'
        ? {
            id: step.id,
            type: 'communication.send_email',
            config: {
              emailTemplateId: step.templateId,
              templateMappings: step.templateMappings,
            },
          }
        : {
            id: step.id,
            type: 'communication.send_sms',
            config: {
              smsTemplateId: step.templateId,
              templateMappings: step.templateMappings,
            },
          },
    );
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

function createStepId(type: 'email' | 'sms') {
  return `${type}_${Math.random().toString(36).slice(2, 10)}`;
}

const statusLabelMap = {
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  active: 'Active',
  archived: 'Archived',
} as const;

export function WorkflowEditorClient({
  workflow,
  audiences,
  documents,
  emailTemplates,
  smsTemplates,
}: WorkflowEditorClientProps) {
  const router = useRouter();
  const [editorState, setEditorState] = useState<WorkflowEditorState>(() => graphToEditorState(workflow));
  const [version, setVersion] = useState(workflow.version);
  const [status, setStatus] = useState(workflow.status);
  const [isMutating, setIsMutating] = useState(false);

  const templateOptionsByChannel = useMemo(() => ({
    email: new Map(emailTemplates.map((template) => [template.id, template])),
    sms: new Map(smsTemplates.map((template) => [template.id, template])),
  }), [emailTemplates, smsTemplates]);

  const availableOutputKeys = editorState.documentDefinitionId ? WORKFLOW_OUTPUT_KEYS : [];

  const setCommunicationStep = (stepId: string, updater: (step: WorkflowCommunicationStepDraft) => WorkflowCommunicationStepDraft) => {
    setEditorState((current) => ({
      ...current,
      communicationSteps: current.communicationSteps.map((step) => step.id === stepId ? updater(step) : step),
    }));
  };

  const handleSave = async () => {
    if (isMutating) {
      return;
    }

    setIsMutating(true);
    const response = await updateWorkflowDraft({
      workflowId: workflow.id,
      name: editorState.name,
      description: editorState.description,
      draftGraph: editorStateToGraph(editorState),
      baseVersion: version,
    });
    setIsMutating(false);

    if (!response.success) {
      toast.error(response.error);
      return;
    }

    setVersion(response.data.version);
    setStatus(response.data.status);
    toast.success('Workflow draft saved.');
    router.refresh();
  };

  const handleSubmitForApproval = async () => {
    if (isMutating) {
      return;
    }

    setIsMutating(true);
    const response = await submitWorkflowForApproval({ workflowId: workflow.id });
    setIsMutating(false);

    if (!response.success) {
      toast.error(response.error);
      return;
    }

    setStatus(response.data.status);
    toast.success('Workflow submitted for approval.');
    router.refresh();
  };

  const handleApprove = async () => {
    if (isMutating) {
      return;
    }

    setIsMutating(true);
    const response = await approveAndActivateWorkflow({ workflowId: workflow.id });
    setIsMutating(false);

    if (!response.success) {
      toast.error(response.error);
      return;
    }

    setStatus(response.data.status);
    toast.success('Workflow activated.');
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border bg-card px-6 py-5">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-foreground">{workflow.name}</h1>
            <Badge variant={status === 'active' ? 'default' : status === 'draft' ? 'secondary' : 'outline'}>
              {statusLabelMap[status]}
            </Badge>
            <Badge variant="outline">v{version}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Build a structured workflow definition and freeze its reusable references at activation time.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleSave} disabled={isMutating || status === 'archived'}>
            {isMutating ? 'Saving...' : 'Save Draft'}
          </Button>
          {status === 'draft' ? (
            <Button variant="secondary" onClick={handleSubmitForApproval} disabled={isMutating}>
              Submit for Approval
            </Button>
          ) : null}
          {status === 'pending_approval' ? (
            <Button onClick={handleApprove} disabled={isMutating}>
              Approve & Activate
            </Button>
          ) : null}
        </div>
      </div>

      <div className="rounded-xl border bg-card p-6">
        <div className="grid gap-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="workflow-name">Workflow Name</Label>
              <Input
                id="workflow-name"
                value={editorState.name}
                onChange={(event) => setEditorState((current) => ({ ...current, name: event.target.value }))}
                disabled={status === 'archived'}
              />
            </div>

            <div className="grid gap-2">
              <Label>Trigger</Label>
              <Select
                value={editorState.triggerType}
                onValueChange={(value) => setEditorState((current) => ({ ...current, triggerType: value as WorkflowEditorState['triggerType'] }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select trigger" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="MANUAL">Manual trigger</SelectItem>
                    <SelectItem value="SCHEDULE">Schedule trigger</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          {editorState.triggerType === 'SCHEDULE' ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="workflow-cron">Cron Expression</Label>
                <Input
                  id="workflow-cron"
                  value={editorState.scheduleExpression}
                  onChange={(event) => setEditorState((current) => ({ ...current, scheduleExpression: event.target.value }))}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="workflow-timezone">Timezone</Label>
                <Input
                  id="workflow-timezone"
                  value={editorState.scheduleTimezone}
                  onChange={(event) => setEditorState((current) => ({ ...current, scheduleTimezone: event.target.value }))}
                />
              </div>
            </div>
          ) : null}

          <div className="grid gap-2">
            <Label htmlFor="workflow-description">Description</Label>
            <Textarea
              id="workflow-description"
              value={editorState.description}
              onChange={(event) => setEditorState((current) => ({ ...current, description: event.target.value }))}
              placeholder="Describe when this workflow should be used."
              rows={3}
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-6">
        <div className="flex flex-col gap-5">
          <div>
            <h2 className="text-lg font-medium">Linear Workflow Composer</h2>
            <p className="text-sm text-muted-foreground">
              Keep the flow ordered. Phase 1 supports one audience, one optional document, and reusable Email/SMS steps.
            </p>
          </div>

          <div className="rounded-xl border p-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="grid gap-2">
                <Label>Audience</Label>
                <Select
                  value={editorState.audienceId}
                  onValueChange={(value) => setEditorState((current) => ({ ...current, audienceId: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select audience" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {audiences.map((audience) => (
                        <SelectItem key={audience.id} value={audience.id}>
                          {audience.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label>Document Step</Label>
                <Select
                  value={editorState.documentDefinitionId || 'none'}
                  onValueChange={(value) => setEditorState((current) => ({ ...current, documentDefinitionId: value === 'none' ? '' : value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select document" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">No document step</SelectItem>
                      {documents.map((document) => (
                        <SelectItem key={document.id} value={document.id}>
                          {document.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <Separator />

          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium">Communication Steps</h3>
              <p className="text-xs text-muted-foreground">Add reusable Email and SMS steps in the order the future runner should follow.</p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditorState((current) => ({
                  ...current,
                  communicationSteps: [
                    ...current.communicationSteps,
                    {
                      id: createStepId('email'),
                      type: 'email',
                      templateId: emailTemplates[0]?.id ?? '',
                      templateMappings: [],
                    },
                  ],
                }))}
                disabled={emailTemplates.length === 0}
              >
                Add Email Step
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditorState((current) => ({
                  ...current,
                  communicationSteps: [
                    ...current.communicationSteps,
                    {
                      id: createStepId('sms'),
                      type: 'sms',
                      templateId: smsTemplates[0]?.id ?? '',
                      templateMappings: [],
                    },
                  ],
                }))}
                disabled={smsTemplates.length === 0}
              >
                Add SMS Step
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {editorState.communicationSteps.length === 0 ? (
              <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                No communication steps yet. Add Email or SMS steps to complete the workflow.
              </div>
            ) : null}

            {editorState.communicationSteps.map((step, index) => {
              const templates = step.type === 'email' ? emailTemplates : smsTemplates;
              const selectedTemplate = templateOptionsByChannel[step.type].get(step.templateId) ?? null;

              return (
                <div key={step.id} className="rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">Step {index + 1}</Badge>
                      <Badge variant="secondary">{step.type === 'email' ? 'Email' : 'SMS'}</Badge>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditorState((current) => ({
                          ...current,
                          communicationSteps: current.communicationSteps.filter((entry) => entry.id !== step.id),
                        }))}
                      >
                        Remove
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={index === 0}
                        onClick={() => setEditorState((current) => {
                          const steps = [...current.communicationSteps];
                          [steps[index - 1], steps[index]] = [steps[index], steps[index - 1]];
                          return { ...current, communicationSteps: steps };
                        })}
                      >
                        Move Up
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={index === editorState.communicationSteps.length - 1}
                        onClick={() => setEditorState((current) => {
                          const steps = [...current.communicationSteps];
                          [steps[index], steps[index + 1]] = [steps[index + 1], steps[index]];
                          return { ...current, communicationSteps: steps };
                        })}
                      >
                        Move Down
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4">
                    <div className="grid gap-2">
                      <Label>{step.type === 'email' ? 'Email Template' : 'SMS Template'}</Label>
                      <Select
                        value={step.templateId}
                        onValueChange={(value) => setCommunicationStep(step.id, (current) => ({
                          ...current,
                          templateId: value,
                          templateMappings: [],
                        }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select template" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {templates.map((template) => (
                              <SelectItem key={template.id} value={template.id}>
                                {template.name}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="rounded-xl border bg-muted/20 p-4">
                      <div className="flex flex-col gap-3">
                        <div>
                          <h4 className="text-sm font-medium">Template Variable Mapping</h4>
                          <p className="text-xs text-muted-foreground">
                            Map `template.*` variables to available workflow outputs. A document step is required before statement outputs can be mapped.
                          </p>
                        </div>

                        {!selectedTemplate || selectedTemplate.templateVariables.length === 0 ? (
                          <p className="text-sm text-muted-foreground">This template does not require workflow-provided template variables.</p>
                        ) : (
                          <div className="grid gap-3">
                            {selectedTemplate.templateVariables.map((variable) => {
                              const currentMapping = step.templateMappings.find((mapping) => mapping.templateKey === variable.key)?.outputKey;

                              return (
                                <div key={`${step.id}-${variable.key}`} className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
                                  <div className="flex flex-col gap-1">
                                    <span className="text-sm font-medium">{variable.label}</span>
                                    <span className="text-xs text-muted-foreground">{`template.${variable.key}`}</span>
                                  </div>

                                  <Select
                                    value={currentMapping}
                                    onValueChange={(value) => setCommunicationStep(step.id, (current) => {
                                      const nextMappings = current.templateMappings.filter((mapping) => mapping.templateKey !== variable.key);
                                      nextMappings.push({
                                        templateKey: variable.key,
                                        outputKey: value as (typeof WORKFLOW_OUTPUT_KEYS)[number],
                                      });
                                      return {
                                        ...current,
                                        templateMappings: nextMappings,
                                      };
                                    })}
                                  >
                                    <SelectTrigger className={cn(!editorState.documentDefinitionId && 'border-amber-300')}>
                                      <SelectValue placeholder={editorState.documentDefinitionId ? 'Select workflow output' : 'Add a document step first'} />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectGroup>
                                        {availableOutputKeys.map((outputKey) => (
                                          <SelectItem key={`${step.id}-${variable.key}-${outputKey}`} value={outputKey}>
                                            {outputKey}
                                          </SelectItem>
                                        ))}
                                      </SelectGroup>
                                    </SelectContent>
                                  </Select>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
