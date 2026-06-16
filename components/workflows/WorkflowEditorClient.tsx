'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CheckmarkCircle01Icon,
  Flowchart01Icon,
  ListChevronsDownUpIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  approveAndActivateWorkflow,
  submitWorkflowForApproval,
  updateWorkflowDraft,
  type WorkflowEditorPayload,
  type WorkflowFilterOption,
  type WorkflowStatementTemplateOption,
  type WorkflowStorageFolderOption,
  type WorkflowTemplateOption,
  type WorkflowTransactionFilterOption,
} from '@/app/actions/workflow_actions';
import {
  buildWorkflowReviewSummary,
  createWorkflowMessageDraft,
  formatFilenamePatternPreview,
  getStepIssues,
  normalizeWorkflowDraftDefinition,
  validateWorkflowDraftDefinition,
  workflowDefinitionToPrettyJson,
  WORKFLOW_WIZARD_STEPS,
  type WorkflowEditorLookups,
  type WorkflowWizardStep,
} from '@/components/workflows/workflow-editor-helpers';
import { parseWorkflowDraftDefinition } from '@/lib/workflows/compiler';
import type { WorkflowDraftDefinitionV1, WorkflowOutputKey } from '@/components/workflows/workflow.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type WorkflowEditorClientProps = {
  workflow: WorkflowEditorPayload;
  customerFilters: WorkflowFilterOption[];
  transactionFilters: WorkflowTransactionFilterOption[];
  statementTemplates: WorkflowStatementTemplateOption[];
  storageFolders: WorkflowStorageFolderOption[];
  emailTemplates: WorkflowTemplateOption[];
  smsTemplates: WorkflowTemplateOption[];
};

const statusLabelMap = {
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  active: 'Active',
  archived: 'Archived',
} as const;

const stepMeta: Record<WorkflowWizardStep, { title: string; description: string }> = {
  details: {
    title: 'Workflow Details',
    description: 'Name the workflow and describe when it should be used.',
  },
  runs: {
    title: 'When It Runs',
    description: 'Choose whether operators run it manually or it follows a schedule.',
  },
  targeting: {
    title: 'Who It Applies To',
    description: 'Select the customer and transaction filters that define the audience.',
  },
  statement: {
    title: 'Statement Template',
    description: 'Pick the published statement template that this workflow will generate.',
  },
  report: {
    title: 'Report Generation',
    description: 'Configure the generated file name, storage location, and link expiry.',
  },
  messages: {
    title: 'Messages',
    description: 'Add downstream Email and SMS steps and map template variables.',
  },
  review: {
    title: 'Review & Activate',
    description: 'Review the plain-English summary and fix any validation issues before approval.',
  },
};

function parseJsonDefinition(value: string): { definition: WorkflowDraftDefinitionV1 | null; error: string | null } {
  try {
    const parsed = JSON.parse(value) as unknown;
    return {
      definition: normalizeWorkflowDraftDefinition(parseWorkflowDraftDefinition(parsed)),
      error: null,
    };
  } catch (error) {
    return {
      definition: null,
      error: error instanceof Error ? error.message : 'Invalid workflow JSON.',
    };
  }
}

export function WorkflowEditorClient({
  workflow,
  customerFilters,
  transactionFilters,
  statementTemplates,
  storageFolders,
  emailTemplates,
  smsTemplates,
}: WorkflowEditorClientProps) {
  const router = useRouter();
  const initialDefinition = useMemo(() => normalizeWorkflowDraftDefinition(workflow.draftDefinition), [workflow.draftDefinition]);
  const [draftDefinition, setDraftDefinition] = useState<WorkflowDraftDefinitionV1>(initialDefinition);
  const [mode, setMode] = useState<'wizard' | 'json'>('wizard');
  const [currentStep, setCurrentStep] = useState<WorkflowWizardStep>('details');
  const [jsonText, setJsonText] = useState(() => workflowDefinitionToPrettyJson(initialDefinition));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [version, setVersion] = useState(workflow.version);
  const [status, setStatus] = useState(workflow.status);
  const [isMutating, setIsMutating] = useState(false);
  const [saveValidationError, setSaveValidationError] = useState<string | null>(null);
  const [expandedMessageId, setExpandedMessageId] = useState<string | null>(initialDefinition.messages[0]?.id ?? null);

  const lookups = useMemo<WorkflowEditorLookups>(() => ({
    customerFilters,
    transactionFilters,
    statementTemplates,
    storageFolders,
    emailTemplates,
    smsTemplates,
  }), [customerFilters, transactionFilters, statementTemplates, storageFolders, emailTemplates, smsTemplates]);

  const issues = useMemo(() => validateWorkflowDraftDefinition(draftDefinition, lookups), [draftDefinition, lookups]);
  const currentStepIssues = getStepIssues(issues, currentStep);
  const reviewSummary = useMemo(() => buildWorkflowReviewSummary(draftDefinition, lookups), [draftDefinition, lookups]);
  const selectedCustomerFilter = customerFilters.find((filter) => filter.id === draftDefinition.targeting.customerFilterId) ?? null;
  const selectedTransactionFilter = transactionFilters.find((filter) => filter.id === draftDefinition.targeting.transactionFilterId) ?? null;
  const selectedStatementTemplate = statementTemplates.find((template) => template.id === draftDefinition.statement?.templateId) ?? null;
  const stepIndex = WORKFLOW_WIZARD_STEPS.indexOf(currentStep);
  const isReadOnly = status === 'archived';
  const completedSteps = useMemo(
    () => WORKFLOW_WIZARD_STEPS.filter((step) => getStepIssues(issues, step).length === 0).length,
    [issues],
  );

  const handleAddMessageStep = (type: 'email' | 'sms') => {
    const nextMessage = createWorkflowMessageDraft(type);
    setDefinition((current) => ({
      ...current,
      messages: [...current.messages, nextMessage],
    }));
    setExpandedMessageId(nextMessage.id);
  };

  const setDefinition = (updater: (current: WorkflowDraftDefinitionV1) => WorkflowDraftDefinitionV1) => {
    setDraftDefinition((current) => {
      const next = normalizeWorkflowDraftDefinition(updater(current));
      if (mode === 'wizard') {
        setJsonText(workflowDefinitionToPrettyJson(next));
        setJsonError(null);
      }
      return next;
    });
    setSaveValidationError(null);
  };

  const handleSave = async () => {
    if (isMutating) {
      return;
    }

    if (mode === 'json' && jsonError) {
      toast.error('Fix the workflow JSON before saving.');
      return;
    }

    setIsMutating(true);
    const response = await updateWorkflowDraft({
      workflowId: workflow.id,
      draftDefinition,
      baseVersion: version,
    });
    setIsMutating(false);

    if (!response.success) {
      toast.error(response.error);
      return;
    }

    setVersion(response.data.version);
    setStatus(response.data.status);
    setSaveValidationError(response.data.validationError);
    toast.success(response.data.validationError ? 'Workflow draft saved with validation notes.' : 'Workflow draft saved.');
    router.refresh();
  };

  const handleSubmitForApproval = async () => {
    if (isMutating) {
      return;
    }

    if (mode === 'json' && jsonError) {
      toast.error('Fix the workflow JSON before submitting it for approval.');
      return;
    }

    if (issues.length > 0) {
      toast.error('Resolve the workflow validation issues before submitting for approval.');
      setCurrentStep('review');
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

    if (issues.length > 0) {
      toast.error('Resolve the workflow validation issues before activation.');
      setCurrentStep('review');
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

  const handleModeChange = (nextMode: 'wizard' | 'json') => {
    if (nextMode === 'json') {
      setJsonText(workflowDefinitionToPrettyJson(draftDefinition));
      setJsonError(null);
      setMode('json');
      return;
    }

    if (jsonError) {
      toast.error('Fix the workflow JSON before switching back to the wizard.');
      return;
    }

    const parsed = parseJsonDefinition(jsonText);
    if (parsed.error || !parsed.definition) {
      setJsonError(parsed.error ?? 'Invalid workflow JSON.');
      toast.error('Fix the workflow JSON before switching back to the wizard.');
      return;
    }

    setDraftDefinition(parsed.definition);
    setMode('wizard');
  };

  const handleJsonChange = (value: string) => {
    setJsonText(value);
    setSaveValidationError(null);

    const parsed = parseJsonDefinition(value);
    setJsonError(parsed.error);

    if (parsed.definition) {
      setDraftDefinition(parsed.definition);
    }
  };

  const renderWorkflowDetailsStep = () => (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="workflow-name">Workflow Name</Label>
        <Input
          id="workflow-name"
          value={draftDefinition.name}
          onChange={(event) => setDefinition((current) => ({ ...current, name: event.target.value }))}
          disabled={isReadOnly}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="workflow-description">Description</Label>
        <Textarea
          id="workflow-description"
          value={draftDefinition.description}
          onChange={(event) => setDefinition((current) => ({ ...current, description: event.target.value }))}
          placeholder="Describe the operational goal for this workflow."
          rows={4}
          disabled={isReadOnly}
        />
      </div>
    </div>
  );

  const renderRunsStep = () => (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label>Run Mode</Label>
        <Select
          value={draftDefinition.trigger.type === 'schedule' ? 'SCHEDULE' : 'MANUAL'}
          onValueChange={(value) => setDefinition((current) => ({
            ...current,
            trigger: value === 'SCHEDULE'
              ? {
                  type: 'schedule',
                  schedule: current.trigger.type === 'schedule'
                    ? current.trigger.schedule
                    : { mode: 'cron', expression: '0 9 1 * *', timezone: 'Asia/Kolkata' },
                }
              : {
                  type: 'manual',
                },
          }))}
          disabled={isReadOnly}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select run mode" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="MANUAL">Manual</SelectItem>
              <SelectItem value="SCHEDULE">Scheduled</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {draftDefinition.trigger.type === 'schedule' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="workflow-cron">Cron Expression</Label>
            <Input
              id="workflow-cron"
              value={draftDefinition.trigger.schedule.expression}
              onChange={(event) => setDefinition((current) => current.trigger.type === 'schedule'
                ? {
                    ...current,
                    trigger: {
                      ...current.trigger,
                      schedule: {
                        ...current.trigger.schedule,
                        expression: event.target.value,
                      },
                    },
                  }
                : current)}
              disabled={isReadOnly}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="workflow-timezone">Timezone</Label>
            <Input
              id="workflow-timezone"
              value={draftDefinition.trigger.schedule.timezone}
              onChange={(event) => setDefinition((current) => current.trigger.type === 'schedule'
                ? {
                    ...current,
                    trigger: {
                      ...current.trigger,
                      schedule: {
                        ...current.trigger.schedule,
                        timezone: event.target.value,
                      },
                    },
                  }
                : current)}
              disabled={isReadOnly}
            />
          </div>
        </div>
      ) : (
        <Alert>
          <AlertTitle>Manual workflow</AlertTitle>
          <AlertDescription>
            Operators will trigger this workflow on demand after it is approved.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );

  const renderTargetingStep = () => (
    <div className="grid gap-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid gap-2">
          <Label>Customer Filter</Label>
          <Select
            value={draftDefinition.targeting.customerFilterId || 'none'}
            onValueChange={(value) => setDefinition((current) => ({
              ...current,
              targeting: {
                ...current.targeting,
                customerFilterId: value === 'none' ? '' : value,
              },
            }))}
            disabled={isReadOnly}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select customer filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="none">Choose customer filter</SelectItem>
                {customerFilters.map((filter) => (
                  <SelectItem key={filter.id} value={filter.id}>
                    {filter.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <Label>Transaction Filter</Label>
          <Select
            value={draftDefinition.targeting.transactionFilterId || 'none'}
            onValueChange={(value) => setDefinition((current) => ({
              ...current,
              targeting: {
                ...current.targeting,
                transactionFilterId: value === 'none' ? '' : value,
              },
            }))}
            disabled={isReadOnly}
          >
            <SelectTrigger>
              <SelectValue placeholder="No transaction filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="none">No transaction filter</SelectItem>
                {transactionFilters.map((filter) => (
                  <SelectItem key={filter.id} value={filter.id}>
                    {filter.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      {selectedCustomerFilter ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle>{selectedCustomerFilter.name}</CardTitle>
            <CardDescription>{selectedCustomerFilter.customerCount} matching customers</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {selectedCustomerFilter.summary}
          </CardContent>
        </Card>
      ) : null}

      {selectedTransactionFilter ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle>{selectedTransactionFilter.name}</CardTitle>
            <CardDescription>
              {selectedTransactionFilter.customerCount} customers, {selectedTransactionFilter.transactionCount} transactions
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm text-muted-foreground">
            <p>{selectedTransactionFilter.customerFilterName}: {selectedTransactionFilter.customerFilterSummary}</p>
            <p>{selectedTransactionFilter.summary}</p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );

  const renderStatementStep = () => (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <Label>Statement Template</Label>
        <Select
          value={draftDefinition.statement?.templateId || 'none'}
          onValueChange={(value) => setDefinition((current) => ({
            ...current,
            statement: value === 'none'
              ? null
              : {
                  templateId: value,
                  output: current.statement?.output ?? {
                    format: 'PDF',
                    filenamePattern: 'Statement_{{customer.fullName}}',
                    storageFolderNodeId: '',
                    linkTtlDays: 30,
                  },
                },
          }))}
          disabled={isReadOnly}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select statement template" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="none">No statement step</SelectItem>
              {statementTemplates.map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  {template.name} (v{template.version})
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {selectedStatementTemplate && draftDefinition.statement ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle>{selectedStatementTemplate.name}</CardTitle>
            <CardDescription>Published version v{selectedStatementTemplate.version}</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Use the statement editor if you need to preview or adjust the published template.</p>
            <Button asChild variant="outline" size="sm">
              <Link href={selectedStatementTemplate.editorHref}>Open Template</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Alert>
          <AlertTitle>No statement template selected</AlertTitle>
          <AlertDescription>
            Choose a published statement template to unlock report generation and message mappings.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );

  const renderReportStep = () => (
    draftDefinition.statement ? (
      <div className="grid gap-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="filename-pattern">Filename Pattern</Label>
            <Input
              id="filename-pattern"
              value={draftDefinition.statement.output.filenamePattern}
              onChange={(event) => setDefinition((current) => current.statement
                ? {
                    ...current,
                    statement: {
                      ...current.statement,
                      output: {
                        ...current.statement.output,
                        filenamePattern: event.target.value,
                      },
                    },
                  }
                : current)}
              disabled={isReadOnly}
            />
          </div>

          <div className="grid gap-2">
            <Label>Storage Folder</Label>
            <Select
              value={draftDefinition.statement.output.storageFolderNodeId || 'none'}
              onValueChange={(value) => setDefinition((current) => current.statement
                ? {
                    ...current,
                    statement: {
                      ...current.statement,
                      output: {
                        ...current.statement.output,
                        storageFolderNodeId: value === 'none' ? '' : value,
                      },
                    },
                  }
                : current)}
              disabled={isReadOnly}
            >
              <SelectTrigger>
                <SelectValue placeholder="Root folder" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="none">Root folder</SelectItem>
                  {storageFolders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
          <div className="grid gap-2">
            <Label htmlFor="link-ttl">Link Expiry (Days)</Label>
            <Input
              id="link-ttl"
              type="number"
              min={1}
              max={365}
              value={draftDefinition.statement.output.linkTtlDays}
              onChange={(event) => setDefinition((current) => current.statement
                ? {
                    ...current,
                    statement: {
                      ...current.statement,
                      output: {
                        ...current.statement.output,
                        linkTtlDays: Number.parseInt(event.target.value, 10) || 30,
                      },
                    },
                  }
                : current)}
              disabled={isReadOnly}
            />
          </div>

          <Card size="sm">
            <CardHeader>
              <CardTitle>Filename Preview</CardTitle>
              <CardDescription>Example generated output using sample data</CardDescription>
            </CardHeader>
            <CardContent className="text-sm font-medium">
              {formatFilenamePatternPreview(draftDefinition.statement.output.filenamePattern)}.pdf
            </CardContent>
          </Card>
        </div>
      </div>
    ) : (
      <Alert>
        <AlertTitle>Report generation is not enabled yet</AlertTitle>
        <AlertDescription>
          Select a statement template first if this workflow should generate statement files.
        </AlertDescription>
      </Alert>
    )
  );

  const renderMessagesStep = () => (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium">Message Steps</h3>
          <p className="text-xs text-muted-foreground">Add Email and SMS follow-up steps in delivery order.</p>
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleAddMessageStep('email')}
            disabled={isReadOnly || emailTemplates.length === 0}
          >
            Add Email Step
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleAddMessageStep('sms')}
            disabled={isReadOnly || smsTemplates.length === 0}
          >
            Add SMS Step
          </Button>
        </div>
      </div>

      {draftDefinition.messages.length === 0 ? (
        <Alert>
          <AlertTitle>No message steps configured</AlertTitle>
          <AlertDescription>
            This workflow can still generate a statement without sending follow-up messages.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4">
        {draftDefinition.messages.map((message, index) => {
          const templates = message.type === 'email' ? emailTemplates : smsTemplates;
          const selectedTemplate = templates.find((template) => template.id === message.templateId) ?? null;
          const isExpanded = expandedMessageId === message.id;
          const mappedVariableCount = message.templateMappings.length;

          return (
            <Collapsible
              key={message.id}
              open={isExpanded}
              onOpenChange={(open) => setExpandedMessageId(open ? message.id : null)}
            >
              <Card
                className={cn(
                  'gap-0 border border-border/80 transition-all',
                  isExpanded && 'border-primary/25 bg-primary/[0.03] shadow-sm',
                )}
              >
                <CardHeader className="border-b border-border/70 px-4 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <CollapsibleTrigger
                      className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none"
                    >
                      <div className="flex size-9 items-center justify-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/15">
                        <HugeiconsIcon icon={ListChevronsDownUpIcon} strokeWidth={1.8} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="border-primary/20 bg-primary/[0.08] text-primary">
                            Step {index + 1}
                          </Badge>
                          <Badge variant="secondary">{message.type === 'email' ? 'Email' : 'SMS'}</Badge>
                          {mappedVariableCount > 0 ? (
                            <Badge variant="outline">{mappedVariableCount} mapped</Badge>
                          ) : null}
                        </div>
                        <div className="mt-2 flex flex-col gap-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {selectedTemplate?.name ?? `Choose a ${message.type === 'email' ? 'message' : 'SMS'} template`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {selectedTemplate
                              ? `${selectedTemplate.templateVariables.length} workflow variables available for mapping.`
                              : 'Open this step to connect a template and map its variables.'}
                          </p>
                        </div>
                      </div>
                    </CollapsibleTrigger>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDefinition((current) => ({
                            ...current,
                            messages: current.messages.filter((entry) => entry.id !== message.id),
                          }));
                          if (expandedMessageId === message.id) {
                            setExpandedMessageId(draftDefinition.messages[index + 1]?.id ?? draftDefinition.messages[index - 1]?.id ?? null);
                          }
                        }}
                        disabled={isReadOnly}
                      >
                        Remove
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDefinition((current) => {
                          const messages = [...current.messages];
                          [messages[index - 1], messages[index]] = [messages[index], messages[index - 1]];
                          return { ...current, messages };
                        })}
                        disabled={isReadOnly || index === 0}
                      >
                        Move Up
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDefinition((current) => {
                          const messages = [...current.messages];
                          [messages[index], messages[index + 1]] = [messages[index + 1], messages[index]];
                          return { ...current, messages };
                        })}
                        disabled={isReadOnly || index === draftDefinition.messages.length - 1}
                      >
                        Move Down
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CollapsibleContent>
                  <CardContent className="grid gap-4 px-4 py-4">
                    <div className="grid gap-2">
                      <Label>{message.type === 'email' ? 'Email Template' : 'SMS Template'}</Label>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <Select
                            value={message.templateId || 'none'}
                            onValueChange={(value) => setDefinition((current) => ({
                              ...current,
                              messages: current.messages.map((entry) => entry.id === message.id
                                ? {
                                    ...entry,
                                    templateId: value === 'none' ? '' : value,
                                    templateMappings: [],
                                  }
                                : entry),
                            }))}
                            disabled={isReadOnly}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select template" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                <SelectItem value="none">Choose template</SelectItem>
                                {templates.map((template) => (
                                  <SelectItem key={template.id} value={template.id}>
                                    {template.name}
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </div>

                        {selectedTemplate ? (
                          <Button asChild variant="outline" size="sm">
                            <Link href={selectedTemplate.editorHref}>Open Template</Link>
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-primary/10 bg-background p-4">
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-col gap-1">
                            <h4 className="text-sm font-medium">Template Variable Mapping</h4>
                            <p className="text-xs text-muted-foreground">
                              Map each `template.*` variable to a workflow output from the generated statement.
                            </p>
                          </div>
                          <Badge variant="outline" className="border-primary/20 bg-primary/[0.06] text-primary">
                            {mappedVariableCount} mapped
                          </Badge>
                        </div>

                        {!selectedTemplate || selectedTemplate.templateVariables.length === 0 ? (
                          <p className="text-sm text-muted-foreground">This template does not require workflow-provided variables.</p>
                        ) : (
                          <div className="grid gap-3">
                            {selectedTemplate.templateVariables.map((variable) => {
                              const currentMapping = message.templateMappings.find((mapping) => mapping.templateKey === variable.key)?.outputKey;

                              return (
                                <div
                                  key={`${message.id}-${variable.key}`}
                                  className="grid gap-2 rounded-xl border border-border/70 bg-muted/[0.18] p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
                                >
                                  <div className="flex flex-col gap-1">
                                    <span className="text-sm font-medium">{variable.label}</span>
                                    <span className="text-xs text-muted-foreground">{`template.${variable.key}`}</span>
                                  </div>

                                  <Select
                                    value={currentMapping}
                                    onValueChange={(value) => setDefinition((current) => ({
                                      ...current,
                                      messages: current.messages.map((entry) => entry.id === message.id
                                        ? {
                                            ...entry,
                                            templateMappings: [
                                              ...entry.templateMappings.filter((mapping) => mapping.templateKey !== variable.key),
                                              {
                                                templateKey: variable.key,
                                                outputKey: value as WorkflowOutputKey,
                                              },
                                            ],
                                          }
                                        : entry),
                                    }))}
                                    disabled={isReadOnly}
                                  >
                                    <SelectTrigger className={cn(!draftDefinition.statement && 'border-amber-300')}>
                                      <SelectValue placeholder={draftDefinition.statement ? 'Select workflow output' : 'Add a statement step first'} />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectGroup>
                                        <SelectItem value="statement.url">statement.url</SelectItem>
                                        <SelectItem value="statement.period">statement.period</SelectItem>
                                        <SelectItem value="statement.total_due">statement.total_due</SelectItem>
                                        <SelectItem value="statement.pdf">statement.pdf</SelectItem>
                                        <SelectItem value="statement.asset_id">statement.asset_id</SelectItem>
                                        <SelectItem value="statement.file_path">statement.file_path</SelectItem>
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
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          );
        })}
      </div>
    </div>
  );

  const renderReviewStep = () => (
    <div className="grid gap-5">
      <Card size="sm">
        <CardHeader>
          <CardTitle>Workflow Summary</CardTitle>
          <CardDescription>Plain-English summary for approvers and operators.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2">
          {reviewSummary.map((line) => (
            <p key={line} className="text-sm text-muted-foreground">{line}</p>
          ))}
        </CardContent>
      </Card>

      {issues.length > 0 || saveValidationError ? (
        <Alert variant="destructive">
          <AlertTitle>Validation needs attention</AlertTitle>
          <AlertDescription>
            {issues.length > 0 ? (
              <div className="flex flex-col gap-1">
                {issues.map((issue, index) => (
                  <p key={`${issue.step}-${index}`}>{issue.message}</p>
                ))}
              </div>
            ) : null}
            {saveValidationError ? <p>{saveValidationError}</p> : null}
          </AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <AlertTitle>Ready for approval</AlertTitle>
          <AlertDescription>
            The current draft passes the wizard validation checks. Save the latest changes, then submit it for approval.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-2">
        <Label>Canonical JSON Preview</Label>
        <Textarea value={workflowDefinitionToPrettyJson(draftDefinition)} readOnly rows={18} />
      </div>
    </div>
  );

  const renderWizardStep = () => {
    switch (currentStep) {
      case 'details':
        return renderWorkflowDetailsStep();
      case 'runs':
        return renderRunsStep();
      case 'targeting':
        return renderTargetingStep();
      case 'statement':
        return renderStatementStep();
      case 'report':
        return renderReportStep();
      case 'messages':
        return renderMessagesStep();
      case 'review':
      default:
        return renderReviewStep();
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-primary/15 bg-linear-to-br from-primary/[0.08] via-card to-card px-6 py-5 shadow-sm">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <HugeiconsIcon icon={Flowchart01Icon} strokeWidth={1.8} />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold text-foreground">{draftDefinition.name}</h1>
              <p className="text-sm text-muted-foreground">
                Author workflows in business-friendly steps while keeping JSON as the canonical draft format.
              </p>
            </div>
            <Badge variant={status === 'active' ? 'default' : status === 'draft' ? 'secondary' : 'outline'}>
              {statusLabelMap[status]}
            </Badge>
            <Badge variant="outline">v{version}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant="outline" className="border-primary/20 bg-primary/[0.08] text-primary">
              {completedSteps}/{WORKFLOW_WIZARD_STEPS.length} steps clear
            </Badge>
            {issues.length > 0 ? <Badge variant="outline">{issues.length} open issues</Badge> : null}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleSave} disabled={isMutating || isReadOnly}>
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

      <Tabs value={mode} onValueChange={(value) => handleModeChange(value as 'wizard' | 'json')}>
        <TabsList className="bg-primary/[0.08]">
          <TabsTrigger value="wizard">Wizard</TabsTrigger>
          <TabsTrigger value="json">JSON</TabsTrigger>
        </TabsList>
      </Tabs>

      {mode === 'json' ? (
        <Card>
          <CardHeader>
            <CardTitle>Workflow JSON</CardTitle>
            <CardDescription>
              Edit the canonical authored workflow definition directly. The wizard can only reopen once the JSON matches the supported schema.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Textarea
              value={jsonText}
              onChange={(event) => handleJsonChange(event.target.value)}
              rows={28}
              className="font-mono text-xs"
              disabled={isReadOnly}
            />

            {jsonError ? (
              <Alert variant="destructive">
                <AlertTitle>JSON validation error</AlertTitle>
                <AlertDescription>{jsonError}</AlertDescription>
              </Alert>
            ) : (
              <Alert>
                <AlertTitle>JSON is valid</AlertTitle>
                <AlertDescription>
                  The JSON matches the supported authored workflow schema and can be edited in the wizard.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
          <Card size="sm" className="h-fit border border-primary/10 bg-linear-to-b from-primary/[0.06] to-card">
            <CardHeader className="border-b border-primary/10">
              <CardTitle>Workflow Steps</CardTitle>
              <CardDescription>Move through the workflow in business terms.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {WORKFLOW_WIZARD_STEPS.map((step, index) => {
                const stepIssues = getStepIssues(issues, step);
                const isActiveStep = currentStep === step;
                const isStepReady = stepIssues.length === 0;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setCurrentStep(step)}
                    className={cn(
                      'group flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-all',
                      isActiveStep
                        ? 'border-primary/25 bg-primary/[0.10] shadow-sm'
                        : 'border-transparent bg-background/60 hover:border-primary/15 hover:bg-primary/[0.05]',
                    )}
                  >
                    <div
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-2xl border text-sm font-semibold transition-colors',
                        isActiveStep
                          ? 'border-primary/20 bg-primary text-primary-foreground'
                          : isStepReady
                            ? 'border-primary/15 bg-primary/[0.08] text-primary'
                            : 'border-border bg-background text-muted-foreground',
                      )}
                    >
                      {isActiveStep || !isStepReady ? (
                        <span>{index + 1}</span>
                      ) : (
                        <HugeiconsIcon icon={CheckmarkCircle01Icon} strokeWidth={1.9} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{stepMeta[step].title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {stepIssues.length > 0 ? `${stepIssues.length} issue${stepIssues.length === 1 ? '' : 's'} to fix` : 'Ready'}
                      </span>
                    </div>
                    {stepIssues.length > 0 ? (
                      <Badge variant="outline" className="border-primary/20 bg-primary/[0.06] text-primary">
                        {stepIssues.length}
                      </Badge>
                    ) : null}
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card className="border border-primary/10 shadow-sm">
            <CardHeader className="border-b border-primary/10 bg-linear-to-r from-primary/[0.07] via-card to-card">
              <CardAction>
                <Badge variant="outline" className="border-primary/20 bg-primary/[0.08] text-primary">
                  Step {stepIndex + 1} of {WORKFLOW_WIZARD_STEPS.length}
                </Badge>
              </CardAction>
              <CardTitle>{stepMeta[currentStep].title}</CardTitle>
              <CardDescription>{stepMeta[currentStep].description}</CardDescription>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge variant="secondary">{currentStepIssues.length > 0 ? `${currentStepIssues.length} open` : 'All clear'}</Badge>
                <Badge variant="outline">Workflow status: {statusLabelMap[status]}</Badge>
              </div>
            </CardHeader>
            <CardContent className="grid gap-6 py-6">
              {currentStepIssues.length > 0 ? (
                <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
                  <AlertTitle>Step validation</AlertTitle>
                  <AlertDescription>
                    {currentStepIssues.map((issue, index) => (
                      <p key={`${issue.step}-${index}`}>{issue.message}</p>
                    ))}
                  </AlertDescription>
                </Alert>
              ) : null}

              {saveValidationError && currentStep === 'review' ? (
                <Alert variant="destructive">
                  <AlertTitle>Latest saved validation result</AlertTitle>
                  <AlertDescription>{saveValidationError}</AlertDescription>
                </Alert>
              ) : null}

              {renderWizardStep()}

              <Separator />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(WORKFLOW_WIZARD_STEPS[Math.max(0, stepIndex - 1)])}
                  disabled={stepIndex === 0}
                >
                  <HugeiconsIcon icon={ArrowLeft01Icon} data-icon="inline-start" />
                  Back
                </Button>

                <Button
                  type="button"
                  onClick={() => setCurrentStep(WORKFLOW_WIZARD_STEPS[Math.min(WORKFLOW_WIZARD_STEPS.length - 1, stepIndex + 1)])}
                  disabled={stepIndex === WORKFLOW_WIZARD_STEPS.length - 1}
                >
                  Next
                  <HugeiconsIcon icon={ArrowRight01Icon} data-icon="inline-end" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
