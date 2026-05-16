"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    FolderFileStorageIcon,
    LegalDocument01Icon,
    Notification01Icon,
    Settings01Icon,
    UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
    buildWorkflowLibrary,
    createWorkflowDraft,
    getWorkflowTemplateOptions,
    WORKFLOW_CHANNEL_TEMPLATES,
    WORKFLOW_MASTER_FIELDS,
    WORKFLOW_TIMEZONES,
} from "@/components/workflows/workflow.mock-data";
import type {
    WorkflowChannel,
    WorkflowDraft,
    WorkflowFilter,
    WorkflowLibraryItem,
    WorkflowStatus,
    WorkflowTemplateOption,
} from "@/components/workflows/workflow.types";

type WorkflowModuleClientProps = {
    templates: WorkflowTemplateOption[];
};

const WORKFLOW_STATUSES: Array<{ value: WorkflowStatus; label: string }> = [
    { value: "draft", label: "Draft" },
    { value: "active", label: "Active" },
    { value: "paused", label: "Paused" },
    { value: "archived", label: "Archived" },
];

const RECURRENCE_OPTIONS = [
    { value: "daily", label: "Daily" },
    { value: "weekly", label: "Weekly" },
    { value: "monthly", label: "Monthly" },
] as const;

const FILTER_OPERATOR_OPTIONS = [
    { value: "equals", label: "Equals" },
    { value: "not_equals", label: "Does not equal" },
    { value: "contains", label: "Contains" },
    { value: "is_empty", label: "Is empty" },
    { value: "is_not_empty", label: "Is not empty" },
] as const;

const CHANNEL_LABELS: Record<WorkflowChannel, string> = {
    email: "Email",
    whatsapp: "WhatsApp",
    sms: "SMS",
};

const statusBadgeVariantMap: Record<WorkflowStatus, "default" | "secondary" | "outline"> = {
    draft: "secondary",
    active: "default",
    paused: "outline",
    archived: "outline",
};

export function WorkflowModuleClient({ templates }: WorkflowModuleClientProps) {
    const templateOptions = getWorkflowTemplateOptions(templates);
    const workflowLibrary = buildWorkflowLibrary(templateOptions);
    const [activeTab, setActiveTab] = useState("library");
    const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(workflowLibrary[0]?.id ?? null);
    const [draft, setDraft] = useState<WorkflowDraft>(() => createWorkflowDraft(templateOptions));

    const selectedWorkflow = workflowLibrary.find((workflow) => workflow.id === selectedWorkflowId) ?? workflowLibrary[0] ?? null;
    const selectedTemplate = templateOptions.find((template) => template.id === draft.selectedTemplateId) ?? templateOptions[0] ?? null;
    const enabledChannels = (Object.keys(draft.channelEnabled) as WorkflowChannel[]).filter(
        (channel) => draft.channelEnabled[channel],
    );
    const audienceEstimate = getAudienceEstimate(draft);
    const nextRunPreview = getNextRunPreview(draft);

    const startNewWorkflow = () => {
        setDraft(createWorkflowDraft(templateOptions));
        setSelectedWorkflowId(null);
        setActiveTab("builder");
    };

    const openWorkflow = (workflow: WorkflowLibraryItem) => {
        setDraft({
            name: workflow.name,
            description: workflow.description,
            status: workflow.status,
            selectedTemplateId: workflow.templateId,
            runMode: workflow.runMode,
            recurrence: workflow.recurrence,
            timezone: workflow.timezone,
            startDate: workflow.startDate,
            endDate: workflow.endDate,
            recipientKeyPath: workflow.recipientKeyPath,
            filters: workflow.filters,
            channelTargets: workflow.channelTargets,
            channelTemplateIds: workflow.channelTemplateIds,
            channelEnabled: workflow.channelEnabled,
        });
        setSelectedWorkflowId(workflow.id);
        setActiveTab("builder");
    };

    const updateDraft = <Key extends keyof WorkflowDraft>(key: Key, value: WorkflowDraft[Key]) => {
        setDraft((current) => ({ ...current, [key]: value }));
    };

    const updateFilter = (filterId: string, key: keyof WorkflowFilter, value: string) => {
        setDraft((current) => ({
            ...current,
            filters: current.filters.map((filter) =>
                filter.id === filterId ? { ...filter, [key]: value } : filter,
            ),
        }));
    };

    const updateChannelTarget = (channel: WorkflowChannel, value: string) => {
        setDraft((current) => ({
            ...current,
            channelTargets: {
                ...current.channelTargets,
                [channel]: value,
            },
        }));
    };

    const updateChannelTemplate = (channel: WorkflowChannel, value: string) => {
        setDraft((current) => ({
            ...current,
            channelTemplateIds: {
                ...current.channelTemplateIds,
                [channel]: value,
            },
        }));
    };

    const updateChannelEnabled = (channel: WorkflowChannel, enabled: boolean) => {
        setDraft((current) => ({
            ...current,
            channelEnabled: {
                ...current.channelEnabled,
                [channel]: enabled,
            },
        }));
    };

    return (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex flex-col gap-2">
                    <Badge variant="secondary" className="w-fit">
                        UI-first module
                    </Badge>
                    <div className="flex flex-col gap-1">
                        <h1 className="font-heading text-3xl font-medium text-foreground">Workflow builder</h1>
                        <p className="max-w-3xl text-sm text-muted-foreground">
                            Validate scheduling, audience targeting, channel selection, and visibility before email, SMS, or WhatsApp delivery adapters are implemented.
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <TabsList variant="line">
                        <TabsTrigger value="library">Workflow library</TabsTrigger>
                        <TabsTrigger value="builder">Builder</TabsTrigger>
                    </TabsList>
                    <Button variant="outline" onClick={startNewWorkflow}>
                        Start new workflow
                    </Button>
                </div>
            </div>

            <TabsContent value="library" className="flex flex-col gap-6">
                <div className="grid gap-4 md:grid-cols-3">
                    <OverviewCard
                        icon={Settings01Icon}
                        label="Configured workflows"
                        value={String(workflowLibrary.length)}
                        detail="List and editor shell are ready for use-case validation."
                    />
                    <OverviewCard
                        icon={UserMultiple02Icon}
                        label="Audience estimate"
                        value={String(workflowLibrary.reduce((sum, workflow) => sum + workflow.audienceEstimate, 0))}
                        detail="Static projections from master-data based audience rules."
                    />
                    <OverviewCard
                        icon={Notification01Icon}
                        label="Enabled channels"
                        value={String(workflowLibrary.reduce((sum, workflow) => sum + workflow.enabledChannels.length, 0))}
                        detail="Email, WhatsApp, and SMS bindings with validation placeholders."
                    />
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Workflow library</CardTitle>
                        <CardDescription>
                            Existing configurations show the intended summary view: template, schedule, audience estimate, status, and the next planned run.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Template</TableHead>
                                    <TableHead>Schedule</TableHead>
                                    <TableHead>Channels</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Next run</TableHead>
                                    <TableHead>Last run</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {workflowLibrary.map((workflow) => (
                                    <TableRow key={workflow.id}>
                                        <TableCell>
                                            <div className="flex flex-col gap-1">
                                                <span className="font-medium text-foreground">{workflow.name}</span>
                                                <span className="max-w-md text-sm text-muted-foreground">{workflow.description}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>{resolveTemplateName(templateOptions, workflow.templateId)}</TableCell>
                                        <TableCell>{workflow.scheduleSummary}</TableCell>
                                        <TableCell>
                                            <div className="flex flex-wrap gap-2">
                                                {workflow.enabledChannels.map((channel) => (
                                                    <Badge key={`${workflow.id}-${channel}`} variant="outline">
                                                        {CHANNEL_LABELS[channel]}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={statusBadgeVariantMap[workflow.status]}>
                                                {formatStatusLabel(workflow.status)}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{workflow.nextRun}</TableCell>
                                        <TableCell>{workflow.lastRun}</TableCell>
                                        <TableCell className="text-right">
                                            <Button variant="outline" size="sm" onClick={() => openWorkflow(workflow)}>
                                                Review config
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="builder" className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.9fr)]">
                <div className="flex flex-col gap-6">
                    <Card>
                        <CardHeader>
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex flex-col gap-1">
                                    <CardTitle>Workflow basics</CardTitle>
                                    <CardDescription>
                                        Name the workflow, decide its lifecycle state, and anchor the rest of the configuration to one statement template.
                                    </CardDescription>
                                </div>
                                <Badge variant="outline">Root dependency</Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="grid gap-4 md:grid-cols-2">
                            <FieldBlock label="Workflow name" htmlFor="workflow-name">
                                <Input
                                    id="workflow-name"
                                    value={draft.name}
                                    onChange={(event) => updateDraft("name", event.target.value)}
                                    placeholder="Retail monthly statement dispatch"
                                />
                            </FieldBlock>

                            <FieldBlock label="Status" htmlFor="workflow-status">
                                <Select value={draft.status} onValueChange={(value) => updateDraft("status", value as WorkflowStatus)}>
                                    <SelectTrigger id="workflow-status" className="w-full">
                                        <SelectValue placeholder="Select a status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectLabel>Workflow states</SelectLabel>
                                            {WORKFLOW_STATUSES.map((status) => (
                                                <SelectItem key={status.value} value={status.value}>
                                                    {status.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </FieldBlock>

                            <FieldBlock label="Statement template" htmlFor="workflow-template">
                                <Select value={draft.selectedTemplateId} onValueChange={(value) => updateDraft("selectedTemplateId", value)}>
                                    <SelectTrigger id="workflow-template" className="w-full">
                                        <SelectValue placeholder="Select a statement template" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectLabel>Available templates</SelectLabel>
                                            {templateOptions.map((template) => (
                                                <SelectItem key={template.id} value={template.id}>
                                                    {template.name}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </FieldBlock>

                            <FieldBlock label="Template status" htmlFor="template-status">
                                <div id="template-status" className="flex min-h-9 flex-wrap items-center gap-2 rounded-4xl border bg-muted/20 px-3 py-2">
                                    <Badge variant="outline">{selectedTemplate?.status ?? "No template"}</Badge>
                                    {(selectedTemplate?.labels ?? []).map((label) => (
                                        <Badge key={label} variant="secondary">
                                            {label}
                                        </Badge>
                                    ))}
                                </div>
                            </FieldBlock>

                            <FieldBlock label="Description" htmlFor="workflow-description" className="md:col-span-2">
                                <Textarea
                                    id="workflow-description"
                                    value={draft.description}
                                    onChange={(event) => updateDraft("description", event.target.value)}
                                    placeholder="Explain what this workflow is intended to send and who should receive it."
                                />
                            </FieldBlock>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Schedule</CardTitle>
                            <CardDescription>
                                Choose manual or scheduled execution, define recurrence and timezone, and inspect the next run preview before runtime automation exists.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <div className="flex flex-col gap-2">
                                <Label>Run mode</Label>
                                <ToggleGroup
                                    type="single"
                                    variant="outline"
                                    value={draft.runMode}
                                    onValueChange={(value) => {
                                        if (value === "manual" || value === "scheduled") {
                                            updateDraft("runMode", value);
                                        }
                                    }}
                                >
                                    <ToggleGroupItem value="manual">Manual only</ToggleGroupItem>
                                    <ToggleGroupItem value="scheduled">Scheduled</ToggleGroupItem>
                                </ToggleGroup>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                                <FieldBlock label="Recurrence" htmlFor="workflow-recurrence">
                                    <Select
                                        value={draft.recurrence}
                                        disabled={draft.runMode === "manual"}
                                        onValueChange={(value) => updateDraft("recurrence", value as WorkflowDraft["recurrence"])}
                                    >
                                        <SelectTrigger id="workflow-recurrence" className="w-full" aria-invalid={draft.runMode === "manual" ? true : undefined}>
                                            <SelectValue placeholder="Select recurrence" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>Recurrence</SelectLabel>
                                                {RECURRENCE_OPTIONS.map((option) => (
                                                    <SelectItem key={option.value} value={option.value}>
                                                        {option.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </FieldBlock>

                                <FieldBlock label="Timezone" htmlFor="workflow-timezone">
                                    <Select value={draft.timezone} onValueChange={(value) => updateDraft("timezone", value)}>
                                        <SelectTrigger id="workflow-timezone" className="w-full">
                                            <SelectValue placeholder="Select timezone" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>Supported timezones</SelectLabel>
                                                {WORKFLOW_TIMEZONES.map((timezone) => (
                                                    <SelectItem key={timezone} value={timezone}>
                                                        {timezone}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </FieldBlock>

                                <FieldBlock label="Start date" htmlFor="workflow-start-date">
                                    <Input
                                        id="workflow-start-date"
                                        type="date"
                                        value={draft.startDate}
                                        onChange={(event) => updateDraft("startDate", event.target.value)}
                                    />
                                </FieldBlock>

                                <FieldBlock label="End date" htmlFor="workflow-end-date">
                                    <Input
                                        id="workflow-end-date"
                                        type="date"
                                        value={draft.endDate}
                                        onChange={(event) => updateDraft("endDate", event.target.value)}
                                    />
                                </FieldBlock>
                            </div>

                            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)]">
                                <Card className="border-dashed">
                                    <CardHeader>
                                        <CardTitle className="text-base">Next run preview</CardTitle>
                                        <CardDescription>
                                            The preview stays visible even when the workflow remains in manual mode.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="flex flex-col gap-2">
                                        <p className="text-lg font-medium text-foreground">{nextRunPreview}</p>
                                        <p className="text-sm text-muted-foreground">
                                            Runtime execution will later use the same schedule structure, but this first pass keeps it visible and easy to validate.
                                        </p>
                                    </CardContent>
                                </Card>

                                <Card className="border-dashed">
                                    <CardHeader>
                                        <CardTitle className="text-base">Run behavior</CardTitle>
                                    </CardHeader>
                                    <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
                                        <p>Mode: {draft.runMode === "manual" ? "Operator triggered" : "Scheduler triggered"}</p>
                                        <p>Timezone: {draft.timezone}</p>
                                        <p>Recurrence: {draft.runMode === "manual" ? "Manual only" : formatRecurrenceLabel(draft.recurrence)}</p>
                                    </CardContent>
                                </Card>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Audience selector</CardTitle>
                            <CardDescription>
                                Resolve recipients from master data only, keep one recipient per row, and bind channel destinations to master.* fields.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-5">
                            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(220px,0.7fr)]">
                                <Card className="border-dashed">
                                    <CardHeader>
                                        <CardTitle className="text-base">Source</CardTitle>
                                        <CardDescription>
                                            Audience is always sourced from the selected template&apos;s master dataset in the first version.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="flex flex-wrap items-center gap-2">
                                        <Badge variant="secondary">master dataset</Badge>
                                        <Badge variant="outline">{selectedTemplate?.name ?? "Template required"}</Badge>
                                    </CardContent>
                                </Card>

                                <Card className="border-dashed">
                                    <CardHeader>
                                        <CardTitle className="text-base">Audience estimate</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <p className="text-2xl font-medium text-foreground">{audienceEstimate}</p>
                                        <p className="text-sm text-muted-foreground">Estimated recipients after eligibility filters and channel readiness checks.</p>
                                    </CardContent>
                                </Card>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <FieldBlock label="Recipient key" htmlFor="workflow-recipient-key">
                                    <Select value={draft.recipientKeyPath} onValueChange={(value) => updateDraft("recipientKeyPath", value)}>
                                        <SelectTrigger id="workflow-recipient-key" className="w-full">
                                            <SelectValue placeholder="Select recipient key" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>Master fields</SelectLabel>
                                                {WORKFLOW_MASTER_FIELDS.filter((field) => !field.channels).map((field) => (
                                                    <SelectItem key={field.path} value={field.path}>
                                                        {field.path}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </FieldBlock>

                                <FieldBlock label="Selected template source" htmlFor="workflow-source-note">
                                    <div id="workflow-source-note" className="flex min-h-9 items-center rounded-4xl border bg-muted/20 px-3 text-sm text-muted-foreground">
                                        Recipient identities will be joined to compiled statement output later, not sent from raw files.
                                    </div>
                                </FieldBlock>
                            </div>

                            <div className="flex flex-col gap-3">
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-sm font-medium text-foreground">Eligibility filters</h3>
                                        <p className="text-sm text-muted-foreground">Keep filters simple for the first UI pass so the use case is easy to review.</p>
                                    </div>
                                </div>
                                <div className="grid gap-4">
                                    {draft.filters.map((filter) => (
                                        <div key={filter.id} className="grid gap-4 rounded-2xl border bg-muted/10 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
                                            <FieldBlock label="Field" htmlFor={`${filter.id}-field`}>
                                                <Select value={filter.field} onValueChange={(value) => updateFilter(filter.id, "field", value)}>
                                                    <SelectTrigger id={`${filter.id}-field`} className="w-full">
                                                        <SelectValue placeholder="Select a master field" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            <SelectLabel>Filterable fields</SelectLabel>
                                                            {WORKFLOW_MASTER_FIELDS.map((field) => (
                                                                <SelectItem key={field.path} value={field.path}>
                                                                    {field.path}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                            </FieldBlock>

                                            <FieldBlock label="Operator" htmlFor={`${filter.id}-operator`}>
                                                <Select value={filter.operator} onValueChange={(value) => updateFilter(filter.id, "operator", value)}>
                                                    <SelectTrigger id={`${filter.id}-operator`} className="w-full">
                                                        <SelectValue placeholder="Select an operator" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            <SelectLabel>Operators</SelectLabel>
                                                            {FILTER_OPERATOR_OPTIONS.map((option) => (
                                                                <SelectItem key={option.value} value={option.value}>
                                                                    {option.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                            </FieldBlock>

                                            <FieldBlock label="Value" htmlFor={`${filter.id}-value`}>
                                                <Input
                                                    id={`${filter.id}-value`}
                                                    value={filter.value}
                                                    onChange={(event) => updateFilter(filter.id, "value", event.target.value)}
                                                    placeholder="active"
                                                    disabled={filter.operator === "is_empty" || filter.operator === "is_not_empty"}
                                                />
                                            </FieldBlock>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-3">
                                {(Object.keys(CHANNEL_LABELS) as WorkflowChannel[]).map((channel) => (
                                    <FieldBlock key={channel} label={`${CHANNEL_LABELS[channel]} recipient mapping`} htmlFor={`mapping-${channel}`}>
                                        <Select value={draft.channelTargets[channel]} onValueChange={(value) => updateChannelTarget(channel, value)}>
                                            <SelectTrigger id={`mapping-${channel}`} className="w-full">
                                                <SelectValue placeholder={`Select ${CHANNEL_LABELS[channel]} path`} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectLabel>{CHANNEL_LABELS[channel]} fields</SelectLabel>
                                                    {WORKFLOW_MASTER_FIELDS.filter((field) => (field.channels ?? []).includes(channel)).map((field) => (
                                                        <SelectItem key={field.path} value={field.path}>
                                                            {field.path}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </FieldBlock>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Output channels</CardTitle>
                            <CardDescription>
                                Toggle channels on or off, confirm the destination field, and bind each delivery surface to its own channel template.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 xl:grid-cols-3">
                            {(Object.keys(CHANNEL_LABELS) as WorkflowChannel[]).map((channel) => {
                                const validation = getChannelValidation(channel, draft);

                                return (
                                    <Card key={channel} className="h-full border-dashed">
                                        <CardHeader>
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex flex-col gap-1">
                                                    <CardTitle className="text-base">{CHANNEL_LABELS[channel]}</CardTitle>
                                                    <CardDescription>
                                                        {channel === "email"
                                                            ? "Prepare rich message content and attachment placeholders."
                                                            : channel === "whatsapp"
                                                                ? "Reserve a provider template binding and mapped destination field."
                                                                : "Validate short-form messaging for future adapter rollout."}
                                                    </CardDescription>
                                                </div>
                                                <CardAction>
                                                    <Toggle
                                                        variant="outline"
                                                        pressed={draft.channelEnabled[channel]}
                                                        onPressedChange={(pressed) => updateChannelEnabled(channel, pressed)}
                                                    >
                                                        {draft.channelEnabled[channel] ? "Enabled" : "Disabled"}
                                                    </Toggle>
                                                </CardAction>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="flex flex-col gap-4">
                                            <div className="flex items-center gap-2">
                                                <Badge variant={validation.variant}>{validation.label}</Badge>
                                                <span className="text-sm text-muted-foreground">{validation.detail}</span>
                                            </div>

                                            <FieldBlock label="Recipient path" htmlFor={`channel-path-${channel}`}>
                                                <Select value={draft.channelTargets[channel]} onValueChange={(value) => updateChannelTarget(channel, value)}>
                                                    <SelectTrigger id={`channel-path-${channel}`} className="w-full" disabled={!draft.channelEnabled[channel]}>
                                                        <SelectValue placeholder={`Select ${CHANNEL_LABELS[channel]} field`} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            <SelectLabel>{CHANNEL_LABELS[channel]} destination fields</SelectLabel>
                                                            {WORKFLOW_MASTER_FIELDS.filter((field) => (field.channels ?? []).includes(channel)).map((field) => (
                                                                <SelectItem key={field.path} value={field.path}>
                                                                    {field.path}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                            </FieldBlock>

                                            <FieldBlock label="Channel template" htmlFor={`channel-template-${channel}`}>
                                                <Select
                                                    value={draft.channelTemplateIds[channel]}
                                                    onValueChange={(value) => updateChannelTemplate(channel, value)}
                                                >
                                                    <SelectTrigger id={`channel-template-${channel}`} className="w-full" disabled={!draft.channelEnabled[channel]}>
                                                        <SelectValue placeholder={`Select ${CHANNEL_LABELS[channel]} template`} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            <SelectLabel>{CHANNEL_LABELS[channel]} templates</SelectLabel>
                                                            {WORKFLOW_CHANNEL_TEMPLATES[channel].map((template) => (
                                                                <SelectItem key={template.id} value={template.id}>
                                                                    {template.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                            </FieldBlock>

                                            <div className="rounded-2xl border bg-muted/10 p-3 text-sm text-muted-foreground">
                                                <p className="font-medium text-foreground">Validation focus</p>
                                                <p>
                                                    Recipient addresses come from master fields now, while final message rendering will later consume compiled output from statement.*, recipient.*, summary.*, and channelContext.*.
                                                </p>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </CardContent>
                    </Card>
                </div>

                <div className="flex flex-col gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Review and visibility</CardTitle>
                            <CardDescription>
                                The right rail keeps the final shape visible: workflow summary, next run, audience count, and runtime placeholders.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <SummaryRow icon={LegalDocument01Icon} label="Statement template" value={selectedTemplate?.name ?? "Not selected"} />
                            <SummaryRow icon={FolderFileStorageIcon} label="Recipient key" value={draft.recipientKeyPath} />
                            <SummaryRow icon={Settings01Icon} label="Schedule" value={draft.runMode === "manual" ? "Manual only" : `${formatRecurrenceLabel(draft.recurrence)} in ${draft.timezone}`} />
                            <SummaryRow icon={UserMultiple02Icon} label="Audience estimate" value={`${audienceEstimate} recipients`} />
                            <SummaryRow icon={Notification01Icon} label="Enabled channels" value={enabledChannels.length > 0 ? enabledChannels.map((channel) => CHANNEL_LABELS[channel]).join(", ") : "No channels enabled"} />
                            <Separator />
                            <div className="rounded-2xl border bg-muted/10 p-4">
                                <p className="text-sm text-muted-foreground">Next run</p>
                                <p className="mt-1 text-base font-medium text-foreground">{nextRunPreview}</p>
                            </div>
                        </CardContent>
                        <CardFooter className="flex flex-wrap gap-3">
                            <Button variant="outline" onClick={() => setActiveTab("library")}>Back to library</Button>
                            <Button onClick={startNewWorkflow}>Reset draft</Button>
                        </CardFooter>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Recent runs</CardTitle>
                            <CardDescription>
                                Placeholder runtime visibility for schedule review, last results, and future manual re-runs.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {(selectedWorkflow?.recentRuns ?? []).map((run) => (
                                <div key={run.id} className="rounded-2xl border bg-muted/10 p-4">
                                    <div className="flex items-center justify-between gap-3">
                                        <p className="font-medium text-foreground">{run.label}</p>
                                        <Badge variant={run.status === "completed" ? "default" : run.status === "partial" ? "secondary" : "outline"}>
                                            {run.status}
                                        </Badge>
                                    </div>
                                    <p className="mt-1 text-sm text-muted-foreground">Started {run.startedAt}</p>
                                    <p className="mt-2 text-sm text-muted-foreground">{run.recipients} recipients prepared for delivery.</p>
                                </div>
                            ))}
                            {!selectedWorkflow ? (
                                <div className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
                                    Runtime history will appear here once workflow executions are connected to persistence.
                                </div>
                            ) : null}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Delivery results placeholders</CardTitle>
                            <CardDescription>
                                UI-first placeholders preserve the future adapter surface for Email, WhatsApp, and SMS without implying provider support today.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {(selectedWorkflow?.deliveryStats ?? []).map((stat) => (
                                <div key={stat.channel} className="rounded-2xl border bg-muted/10 p-4">
                                    <div className="flex items-center justify-between gap-3">
                                        <p className="font-medium text-foreground">{CHANNEL_LABELS[stat.channel]}</p>
                                        <Badge variant="outline">Placeholder</Badge>
                                    </div>
                                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                        <StatPill label="Delivered" value={String(stat.delivered)} accent="success" />
                                        <StatPill label="Queued" value={String(stat.queued)} accent="muted" />
                                        <StatPill label="Failed" value={String(stat.failed)} accent="warning" />
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>
            </TabsContent>
        </Tabs>
    );
}

type FieldBlockProps = {
    label: string;
    htmlFor: string;
    className?: string;
    children: React.ReactNode;
};

function FieldBlock({ label, htmlFor, className, children }: FieldBlockProps) {
    return (
        <div className={className ? `flex flex-col gap-2 ${className}` : "flex flex-col gap-2"}>
            <Label htmlFor={htmlFor}>{label}</Label>
            {children}
        </div>
    );
}

type OverviewCardProps = {
    icon: typeof Settings01Icon;
    label: string;
    value: string;
    detail: string;
};

function OverviewCard({ icon, label, value, detail }: OverviewCardProps) {
    return (
        <Card className="shadow-xs">
            <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
                <div className="flex flex-col gap-1">
                    <CardDescription className="text-xs uppercase tracking-wide">{label}</CardDescription>
                    <CardTitle className="text-2xl">{value}</CardTitle>
                </div>
                <div className="flex size-10 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                    <HugeiconsIcon icon={icon} size={18} />
                </div>
            </CardHeader>
            <CardContent className="pt-0 text-sm text-muted-foreground">{detail}</CardContent>
        </Card>
    );
}

type SummaryRowProps = {
    icon: typeof Settings01Icon;
    label: string;
    value: string;
};

function SummaryRow({ icon, label, value }: SummaryRowProps) {
    return (
        <div className="flex items-start gap-3 rounded-2xl border bg-muted/10 p-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-background text-muted-foreground">
                <HugeiconsIcon icon={icon} size={16} />
            </div>
            <div className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="text-sm font-medium text-foreground">{value}</p>
            </div>
        </div>
    );
}

type StatPillProps = {
    label: string;
    value: string;
    accent: "success" | "muted" | "warning";
};

function StatPill({ label, value, accent }: StatPillProps) {
    const accentClassName =
        accent === "success"
            ? "bg-primary/10 text-foreground"
            : accent === "warning"
                ? "bg-secondary text-secondary-foreground"
                : "bg-muted text-muted-foreground";

    return (
        <div className={`rounded-2xl px-3 py-2 ${accentClassName}`}>
            <p className="text-xs uppercase tracking-wide">{label}</p>
            <p className="mt-1 text-lg font-medium">{value}</p>
        </div>
    );
}

function getAudienceEstimate(draft: WorkflowDraft) {
    const activeFilters = draft.filters.filter((filter) => filter.field && filter.operator).length;
    const enabledChannels = (Object.keys(draft.channelEnabled) as WorkflowChannel[]).filter(
        (channel) => draft.channelEnabled[channel],
    ).length;

    return 1480 - activeFilters * 96 - Math.max(0, 3 - enabledChannels) * 54;
}

function getNextRunPreview(draft: WorkflowDraft) {
    if (draft.runMode === "manual") {
        return `Manual run in ${draft.timezone} after operator approval`;
    }

    const dateLabel = draft.startDate ? formatDateLabel(draft.startDate) : "Start date required";
    return `${formatRecurrenceLabel(draft.recurrence)} starting ${dateLabel} in ${draft.timezone}`;
}

function formatRecurrenceLabel(recurrence: WorkflowDraft["recurrence"]) {
    if (recurrence === "daily") {
        return "Daily";
    }

    if (recurrence === "weekly") {
        return "Weekly";
    }

    return "Monthly";
}

function formatDateLabel(dateValue: string) {
    const parsedDate = new Date(`${dateValue}T09:00:00`);

    if (Number.isNaN(parsedDate.getTime())) {
        return "an invalid date";
    }

    return new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
    }).format(parsedDate);
}

function resolveTemplateName(templates: WorkflowTemplateOption[], templateId: string) {
    return templates.find((template) => template.id === templateId)?.name ?? "Template pending";
}

function formatStatusLabel(status: WorkflowStatus) {
    return status.charAt(0).toUpperCase() + status.slice(1);
}

function getChannelValidation(channel: WorkflowChannel, draft: WorkflowDraft) {
    if (!draft.channelEnabled[channel]) {
        return {
            label: "Disabled",
            detail: "Channel is excluded from the current workflow run.",
            variant: "outline" as const,
        };
    }

    if (!draft.channelTargets[channel] || !draft.channelTemplateIds[channel]) {
        return {
            label: "Needs setup",
            detail: "Recipient path and channel template are both required.",
            variant: "secondary" as const,
        };
    }

    return {
        label: "Ready",
        detail: "Configuration is complete for the UI-first validation pass.",
        variant: "default" as const,
    };
}