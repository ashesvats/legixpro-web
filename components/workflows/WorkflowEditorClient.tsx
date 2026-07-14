"use client";

import "@xyflow/react/dist/style.css";

import { startTransition, useState } from "react";
import { useRouter } from "next/navigation";
import {
    addEdge,
    Background,
    BackgroundVariant,
    Controls,
    Handle,
    MarkerType,
    Position,
    ReactFlow,
    ReactFlowProvider,
    type Connection,
    type Edge,
    type IsValidConnection,
    type Node,
    type NodeChange,
} from "@xyflow/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    Alert01Icon,
    ArrowDown01Icon,
    Calendar01Icon,
    CheckmarkCircle02Icon,
    CloudUploadIcon,
    Copy01Icon,
    File01Icon,
    FloppyDiskIcon,
    Message01Icon,
    PlayCircleIcon,
    PlusSignIcon,
} from "@hugeicons/core-free-icons";
import {
    listWorkflowRuns,
    runWorkflowDryRun,
    runWorkflowNow,
    setWorkflowStatus,
    updateWorkflowDraft,
    type WorkflowEditorCatalogs,
    type WorkflowRunHistoryItem,
    type WorkflowStatusView,
} from "@/app/actions/workflow_actions";
import type { WorkflowExecutionSummary } from "@/lib/workflows/runtime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
    createNodeId,
    getDefaultWorkflowNodeConfig,
    getWorkflowBlockingIssues,
    getWorkflowNodeChannel,
    getWorkflowNodeDescription,
    getWorkflowNodeDisplayLabel,
    getWorkflowNodeRegistryEntry,
    getWorkflowNodeShortLabel,
    isWorkflowConnectionAllowed,
    isCommunicationWorkflowNode,
    planWorkflowExecution,
    type WorkflowDefinition,
    type WorkflowEditorState,
    type WorkflowNode,
    type WorkflowNodeType,
    validateWorkflowDefinition,
} from "@/components/workflows/editor/workflow-definition";
import { cn } from "@/lib/utils";

type WorkflowEditorClientProps = {
    workflowId: string;
    initialName: string;
    initialDescription: string | null;
    initialDefinition: WorkflowDefinition;
    initialEditorState: WorkflowEditorState;
    initialStatus: WorkflowStatusView;
    initialVersion: number;
    catalogs: WorkflowEditorCatalogs;
    initialRuns: WorkflowRunHistoryItem[];
};

type WorkflowNodeCardData = {
    label: string;
    subtitle: string;
    selected: boolean;
    type: WorkflowNodeType;
    configured: boolean;
    availability: "active" | "coming_soon";
    acceptsIncomingConnections: boolean;
    allowsOutgoingConnections: boolean;
};

function getNodeAppearance(type: WorkflowNodeType) {
    if (type === "statement.run_template") {
        return {
            icon: File01Icon,
            iconWrapClassName: "bg-blue-50 text-primary",
            selectedRingClassName: "ring-primary/20",
            selectedBorderClassName: "border-primary shadow-[0_16px_40px_rgba(37,99,235,0.16)]",
        };
    }

    if (type === "communication.sms") {
        return {
            icon: Message01Icon,
            iconWrapClassName: "bg-emerald-50 text-emerald-600",
            selectedRingClassName: "ring-emerald-500/20",
            selectedBorderClassName: "border-emerald-400 shadow-[0_16px_40px_rgba(16,185,129,0.14)]",
        };
    }

    if (type === "communication.whatsapp") {
        return {
            icon: Message01Icon,
            iconWrapClassName: "bg-amber-50 text-amber-700",
            selectedRingClassName: "ring-amber-500/20",
            selectedBorderClassName: "border-amber-400 shadow-[0_16px_40px_rgba(245,158,11,0.16)]",
        };
    }

    return {
        icon: Message01Icon,
        iconWrapClassName: "bg-violet-50 text-violet-600",
        selectedRingClassName: "ring-violet-500/20",
        selectedBorderClassName: "border-violet-400 shadow-[0_16px_40px_rgba(139,92,246,0.14)]",
    };
}

function getNodeConfigured(node: WorkflowNode) {
    if (node.type === "statement.run_template") {
        return Boolean(node.config.statementTemplateId);
    }

    if (node.type === "communication.whatsapp") {
        return false;
    }

    return Boolean(node.config.communicationTemplateId);
}

function WorkflowNodeCard({ data }: { data: WorkflowNodeCardData }) {
    const appearance = getNodeAppearance(data.type);

    return (
        <div
            className={cn(
                "relative min-w-[320px] rounded-[22px] border border-slate-200/80 bg-white px-5 py-4 shadow-[0_10px_30px_rgba(15,23,42,0.08)] transition-all",
                data.selected
                    ? cn("ring-4", appearance.selectedRingClassName, appearance.selectedBorderClassName)
                    : "hover:border-slate-300/90",
            )}
        >
            <Handle
                type="target"
                position={Position.Left}
                isConnectable={data.acceptsIncomingConnections}
                className={cn(
                    "!size-4 !border-[3px] !border-white shadow-sm",
                    data.acceptsIncomingConnections ? "!bg-primary" : "!bg-slate-300",
                )}
            />
            <div className="flex items-start gap-4">
                <div className={cn("flex size-14 shrink-0 items-center justify-center rounded-2xl", appearance.iconWrapClassName)}>
                    <HugeiconsIcon icon={appearance.icon} strokeWidth={2} size={24} />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-3">
                        <p className="text-xl font-semibold tracking-[-0.02em] text-slate-900">{data.label}</p>
                        {data.availability === "coming_soon" ? (
                            <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-amber-700">
                                Coming soon
                            </Badge>
                        ) : null}
                        {data.configured ? (
                            <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} size={18} className="mt-1 shrink-0 text-emerald-500" />
                        ) : null}
                    </div>
                    <p className="truncate text-sm text-slate-500">{data.subtitle}</p>
                </div>
            </div>
            <Handle
                type="source"
                position={Position.Right}
                isConnectable={data.allowsOutgoingConnections}
                className={cn(
                    "!size-4 !border-[3px] !border-white shadow-sm",
                    data.allowsOutgoingConnections ? "!bg-primary" : "!bg-slate-300",
                )}
            />
        </div>
    );
}

const nodeTypes = {
    workflowNode: WorkflowNodeCard,
};

function getStatementTemplateSubtitle(
    node: Extract<WorkflowNode, { type: "statement.run_template" }>,
    catalogs: WorkflowEditorCatalogs,
) {
    if (!node.config.statementTemplateId) {
        return "Select a published statement template";
    }

    const template = catalogs.statementTemplates.find((entry) => entry.id === node.config.statementTemplateId);
    return template ? template.name : "Missing statement template";
}

function getCommunicationTemplateSubtitle(
    node: Extract<WorkflowNode, { type: "communication.email" | "communication.sms" | "communication.whatsapp" }>,
    catalogs: WorkflowEditorCatalogs,
) {
    const channel = getWorkflowNodeChannel(node);
    const options = channel === "email"
        ? catalogs.emailTemplates
        : channel === "sms"
            ? catalogs.smsTemplates
            : catalogs.whatsappTemplates;

    if (node.type === "communication.whatsapp") {
        return "Visible for roadmap alignment only";
    }

    if (!node.config.communicationTemplateId) {
        return `Select a ${channel} template`;
    }

    const template = options.find((entry) => entry.id === node.config.communicationTemplateId);
    return template ? `${channel.toUpperCase()}: ${template.name}` : "Missing communication template";
}

function getNodeSubtitle(node: WorkflowNode, catalogs: WorkflowEditorCatalogs) {
    return node.type === "statement.run_template"
        ? getStatementTemplateSubtitle(node, catalogs)
        : getCommunicationTemplateSubtitle(node, catalogs);
}

function updateWorkflowNode(
    nodes: WorkflowNode[],
    nodeId: string,
    updater: (node: WorkflowNode) => WorkflowNode,
) {
    return nodes.map((node) => (node.id === nodeId ? updater(node) : node));
}

function toFlowNodes(
    definition: WorkflowDefinition,
    editorState: WorkflowEditorState,
    selectedNodeId: string | null,
    catalogs: WorkflowEditorCatalogs,
): Node<WorkflowNodeCardData>[] {
    return definition.nodes.map((node) => {
        const position = editorState.nodeLayout[node.id] ?? { x: 0, y: 0 };

        return {
            id: node.id,
            type: "workflowNode",
            position,
            data: {
                label: getWorkflowNodeDisplayLabel(node),
                subtitle: getNodeSubtitle(node, catalogs),
                selected: selectedNodeId === node.id,
                type: node.type,
                configured: getNodeConfigured(node),
                availability: getWorkflowNodeRegistryEntry(node.type).availability,
                acceptsIncomingConnections: getWorkflowNodeRegistryEntry(node.type).inputTypes.length > 0,
                allowsOutgoingConnections: getWorkflowNodeRegistryEntry(node.type).outputTypes.length > 0 && !isCommunicationWorkflowNode(node),
            },
        };
    });
}

function toFlowEdges(definition: WorkflowDefinition): Edge[] {
    return definition.edges.map((edge) => ({
        id: `${edge.from}-${edge.to}`,
        source: edge.from,
        target: edge.to,
        animated: true,
        style: {
            stroke: "#94a3b8",
            strokeWidth: 2,
        },
        markerEnd: {
            type: MarkerType.ArrowClosed,
            color: "#94a3b8",
        },
    }));
}

function EditorSurface({
    className,
    children,
}: {
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <section
            className={cn(
                "rounded-[28px] border border-slate-200/80 bg-white/92 shadow-[0_18px_55px_rgba(15,23,42,0.08)] backdrop-blur-sm",
                className,
            )}
        >
            {children}
        </section>
    );
}

function getMessageTone(message: string) {
    const normalizedMessage = message.toLowerCase();

    if (
        normalizedMessage.includes("error")
        || normalizedMessage.includes("failed")
        || normalizedMessage.includes("missing")
        || normalizedMessage.includes("select ")
        || normalizedMessage.includes("cycle")
    ) {
        return "error";
    }

    if (normalizedMessage.includes("warning")) {
        return "warning";
    }

    return "success";
}

function getMessageMeta(message: string) {
    const tone = getMessageTone(message);

    if (tone === "error") {
        return {
            tone,
            title: "Workflow Error",
            icon: Alert01Icon,
            className: "border-rose-200 bg-rose-50 text-rose-700",
            iconWrapClassName: "bg-rose-100 text-rose-600",
            messageClassName: "text-rose-700/90",
        };
    }

    if (tone === "warning") {
        return {
            tone,
            title: "Workflow Warning",
            icon: Alert01Icon,
            className: "border-amber-200 bg-amber-50 text-amber-700",
            iconWrapClassName: "bg-amber-100 text-amber-600",
            messageClassName: "text-amber-700/90",
        };
    }

    return {
        tone,
        title: "Workflow Updated",
        icon: CheckmarkCircle02Icon,
        className: "border-emerald-200 bg-emerald-50 text-emerald-700",
        iconWrapClassName: "bg-emerald-100 text-emerald-600",
        messageClassName: "text-emerald-700/90",
    };
}

const statusLabelMap: Record<WorkflowStatusView, string> = {
    active: "Active",
    inactive: "Inactive",
    archive: "Archive",
};

function formatExecutionSummary(summary: WorkflowExecutionSummary): string {
    const parts: string[] = [];

    for (const result of Object.values(summary.nodeResults)) {
        if (result.kind === "statement") {
            parts.push(`${result.artifacts.length} statement(s) generated, ${result.skippedCustomers.length} skipped`);
            continue;
        }

        const channelLabel = result.channel === "email" ? "emails" : result.channel === "sms" ? "sms" : "whatsapp";
        parts.push(`${channelLabel}: ${result.successCount} sent / ${result.skippedCount} skipped / ${result.failedCount} failed`);
    }

    return parts.join(" · ");
}

export function WorkflowEditorClient({
    workflowId,
    initialName,
    initialDescription,
    initialDefinition,
    initialEditorState,
    initialStatus,
    initialVersion,
    catalogs,
    initialRuns,
}: WorkflowEditorClientProps) {
    const router = useRouter();
    const [name, setName] = useState(initialName);
    const [description, setDescription] = useState(initialDescription ?? "");
    const [definition, setDefinition] = useState(initialDefinition);
    const [editorState, setEditorState] = useState(initialEditorState);
    const [status, setStatus] = useState(initialStatus);
    const [version, setVersion] = useState(initialVersion);
    const [runs, setRuns] = useState(initialRuns);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(initialDefinition.nodes[0]?.id ?? null);
    const [message, setMessage] = useState<string | null>(null);
    const [lastRunSummary, setLastRunSummary] = useState<WorkflowExecutionSummary | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
    const [isRunningDry, setIsRunningDry] = useState(false);
    const [isRunningNow, setIsRunningNow] = useState(false);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [rightPanelTab, setRightPanelTab] = useState<"inspector" | "validation" | "runs">("inspector");

    const validationIssues = validateWorkflowDefinition(definition, catalogs);
    const planner = planWorkflowExecution(definition);
    const runBlockingIssues = getWorkflowBlockingIssues(definition, catalogs, "run");
    const selectedNode = definition.nodes.find((node) => node.id === selectedNodeId) ?? null;
    const flowNodes = toFlowNodes(definition, editorState, selectedNodeId, catalogs);
    const flowEdges = toFlowEdges(definition);
    const selectedNodeConnections = selectedNode
        ? definition.edges
            .filter((edge) => edge.from === selectedNode.id)
            .map((edge) => {
                const downstreamNode = definition.nodes.find((node) => node.id === edge.to);
                return downstreamNode ? getWorkflowNodeDisplayLabel(downstreamNode) : edge.to;
            })
        : [];
    const selectedNodeIssues = selectedNode
        ? validationIssues.filter((issue) => issue.path.includes(`nodes.${selectedNode.id}`))
        : [];

    const addNode = (type: WorkflowNodeType) => {
        const nodeId = createNodeId(type, definition.nodes);
        const position = {
            x: 80 + definition.nodes.length * 40,
            y: type === "statement.run_template" ? 140 : type === "communication.email" ? 280 : type === "communication.sms" ? 360 : 440,
        };

        setDefinition((current) => ({
            ...current,
            nodes: [
                ...current.nodes,
                {
                    id: nodeId,
                    type,
                    config: getDefaultWorkflowNodeConfig(type),
                } as WorkflowNode,
            ],
        }));
        setEditorState((current) => ({
            ...current,
            nodeLayout: {
                ...current.nodeLayout,
                [nodeId]: position,
            },
        }));
        setSelectedNodeId(nodeId);
        setRightPanelTab("inspector");
    };

    const removeSelectedNode = () => {
        if (!selectedNode) {
            return;
        }

        setDefinition((current) => ({
            ...current,
            nodes: current.nodes.filter((node) => node.id !== selectedNode.id),
            edges: current.edges.filter((edge) => edge.from !== selectedNode.id && edge.to !== selectedNode.id),
        }));
        setEditorState((current) => {
            const nextNodeLayout = { ...current.nodeLayout };
            delete nextNodeLayout[selectedNode.id];
            return {
                ...current,
                nodeLayout: nextNodeLayout,
            };
        });
        setSelectedNodeId(null);
    };

    const onNodesChange = (changes: NodeChange[]) => {
        for (const change of changes) {
            if (change.type === "select") {
                if (change.selected) {
                    setSelectedNodeId(change.id);
                } else if (selectedNodeId === change.id) {
                    setSelectedNodeId(null);
                }
            }

            if (change.type === "position" && change.position !== undefined) {
                const position = change.position;
                setEditorState((current) => ({
                    ...current,
                    nodeLayout: {
                        ...current.nodeLayout,
                        [change.id]: {
                            x: position.x,
                            y: position.y,
                        },
                    },
                }));
            }
        }
    };

    const onConnect = (connection: Connection) => {
        if (!connection.source || !connection.target) {
            return;
        }

        const fromNode = definition.nodes.find((node) => node.id === connection.source);
        const toNode = definition.nodes.find((node) => node.id === connection.target);
        if (!fromNode || !toNode) {
            return;
        }

        if (!isWorkflowConnectionAllowed(fromNode, toNode)) {
            setMessage(`${getWorkflowNodeDisplayLabel(fromNode)} cannot connect to ${getWorkflowNodeDisplayLabel(toNode)}.`);
            setRightPanelTab("validation");
            return;
        }

        const nextEdges = addEdge(
            {
                source: connection.source,
                target: connection.target,
                sourceHandle: null,
                targetHandle: null,
            },
            flowEdges,
        );

        setDefinition((current) => ({
            ...current,
            edges: nextEdges.map((edge) => ({
                from: edge.source,
                to: edge.target,
            })),
        }));
    };

    const isValidConnection: IsValidConnection = (connection) => {
        if (!connection.source || !connection.target) {
            return false;
        }

        const fromNode = definition.nodes.find((node) => node.id === connection.source);
        const toNode = definition.nodes.find((node) => node.id === connection.target);
        if (!fromNode || !toNode) {
            return false;
        }

        return isWorkflowConnectionAllowed(fromNode, toNode);
    };

    const saveDraft = async () => {
        if (isSaving) {
            return;
        }

        setMessage(null);
        setIsSaving(true);
        try {
            const response = await updateWorkflowDraft({
                workflowId,
                name,
                description,
                definition,
                editorState,
                baseVersion: version,
            });

            if (!response.success) {
                setMessage(response.error);
                return;
            }

            setVersion(response.data.version);
            setStatus(response.data.status);
            setMessage(`Saved draft v${response.data.version}.`);
            startTransition(() => {
                router.refresh();
            });
        } finally {
            setIsSaving(false);
        }
    };

    const changeStatus = async (nextStatus: WorkflowStatusView) => {
        if (isUpdatingStatus || status === nextStatus) {
            return;
        }

        setMessage(null);
        setIsUpdatingStatus(true);
        try {
            const response = await setWorkflowStatus({ workflowId, status: nextStatus });
            if (!response.success) {
                setMessage(response.error);
                return;
            }

            setStatus(response.data.status);
            setMessage(`Workflow marked ${response.data.status}.`);
            startTransition(() => {
                router.refresh();
            });
        } finally {
            setIsUpdatingStatus(false);
        }
    };

    const fetchRuns = async () => {
        const response = await listWorkflowRuns({ workflowId });
        return response.success ? response.data : null;
    };

    const runDry = async () => {
        if (isRunningDry) {
            return;
        }

        setMessage(null);
        setIsRunningDry(true);
        try {
            const saveResponse = await updateWorkflowDraft({
                workflowId,
                name,
                description,
                definition,
                editorState,
                baseVersion: version,
            });

            if (!saveResponse.success) {
                setMessage(saveResponse.error);
                return;
            }

            setVersion(saveResponse.data.version);
            setStatus(saveResponse.data.status);

            const runResponse = await runWorkflowDryRun({ workflowId });
            if (!runResponse.success) {
                setMessage(runResponse.error);
                return;
            }

            setLastRunSummary(runResponse.data);
            setMessage(
                `Test run completed for ${runResponse.data.statementPeriod.from} to ${runResponse.data.statementPeriod.to}. ${formatExecutionSummary(runResponse.data)}`,
            );
            const refreshedRuns = await fetchRuns();
            if (refreshedRuns) {
                setRuns(refreshedRuns);
            }
            startTransition(() => {
                router.refresh();
            });
        } finally {
            setIsRunningDry(false);
        }
    };

    const runNow = async () => {
        if (isRunningNow || status === "archive") {
            return;
        }

        setMessage(null);
        setIsRunningNow(true);
        try {
            const response = await runWorkflowNow({ workflowId });
            if (!response.success) {
                setMessage(response.error);
                return;
            }

            setLastRunSummary(response.data);
            setMessage(
                `Run now completed for ${response.data.statementPeriod.from} to ${response.data.statementPeriod.to}. ${formatExecutionSummary(response.data)}`,
            );
            const refreshedRuns = await fetchRuns();
            if (refreshedRuns) {
                setRuns(refreshedRuns);
                setRightPanelTab("runs");
            }
            startTransition(() => {
                router.refresh();
            });
        } finally {
            setIsRunningNow(false);
        }
    };

    const communicationTemplateOptions = selectedNode && isCommunicationWorkflowNode(selectedNode)
        ? getWorkflowNodeChannel(selectedNode) === "email"
            ? catalogs.emailTemplates
            : getWorkflowNodeChannel(selectedNode) === "sms"
                ? catalogs.smsTemplates
                : catalogs.whatsappTemplates
        : [];

    return (
        <ReactFlowProvider>
            <div className="flex min-h-[calc(100svh-2rem)] flex-col gap-4 p-3 lg:p-4 xl:min-h-0 xl:flex-1 xl:overflow-hidden">
                <div className="flex flex-wrap justify-end gap-3 px-1 py-2">
                    <div className="flex">
                        <Button
                            variant="outline"
                            className="h-11 rounded-r-none px-5"
                            onClick={saveDraft}
                            disabled={isSaving}
                        >
                            <HugeiconsIcon icon={FloppyDiskIcon} strokeWidth={2} size={18} />
                            Save
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    className="-ml-px h-11 rounded-l-none px-3"
                                    aria-label="Open save options"
                                >
                                    <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={2} size={18} />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setIsDetailsOpen(true)}>
                                    Edit Details
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    <Button
                        variant="outline"
                        className="h-11 rounded-2xl px-5"
                        onClick={runDry}
                        disabled={isRunningDry || runBlockingIssues.length > 0 || planner.hasCycle}
                    >
                        <HugeiconsIcon icon={PlayCircleIcon} strokeWidth={2} size={18} />
                        Test
                    </Button>
                    <Button
                        variant="outline"
                        className="h-11 rounded-2xl px-5"
                        onClick={runNow}
                        disabled={isRunningNow || status === "archive"}
                    >
                        <HugeiconsIcon icon={PlayCircleIcon} strokeWidth={2} size={18} />
                        {isRunningNow ? "Running..." : "Run now"}
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                className="h-11 rounded-2xl px-5 shadow-sm"
                                disabled={isUpdatingStatus}
                            >
                                <HugeiconsIcon icon={CloudUploadIcon} strokeWidth={2} size={18} />
                                {statusLabelMap[status]}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem disabled={status === "active"} onClick={() => changeStatus("active")}>
                                Activate
                            </DropdownMenuItem>
                            <DropdownMenuItem disabled={status === "inactive"} onClick={() => changeStatus("inactive")}>
                                Deactivate
                            </DropdownMenuItem>
                            <DropdownMenuItem disabled={status === "archive"} onClick={() => changeStatus("archive")}>
                                Archive
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
                    <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-3xl">
                        <DialogHeader>
                            <DialogTitle>Edit Details</DialogTitle>
                        </DialogHeader>

                        <div className="grid gap-4 lg:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="workflow-editor-name">Workflow name</Label>
                                <Input
                                    id="workflow-editor-name"
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                    className="h-11 rounded-xl"
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label>Trigger cron</Label>
                                <Input
                                    value={definition.trigger.cron}
                                    onChange={(event) =>
                                        setDefinition((current) => ({
                                            ...current,
                                            trigger: {
                                                ...current.trigger,
                                                cron: event.target.value,
                                            },
                                        }))
                                    }
                                    className="h-11 rounded-xl"
                                />
                            </div>
                            <div className="grid gap-2 lg:col-span-2">
                                <Label htmlFor="workflow-editor-description">Description</Label>
                                <Textarea
                                    id="workflow-editor-description"
                                    value={description}
                                    onChange={(event) => setDescription(event.target.value)}
                                    className="min-h-28 rounded-2xl"
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label>Statement period strategy</Label>
                                <Select
                                    value={definition.inputs.statementPeriod.strategy}
                                    onValueChange={(value) =>
                                        setDefinition((current) => ({
                                            ...current,
                                            inputs: {
                                                ...current.inputs,
                                                statementPeriod: {
                                                    strategy: value as WorkflowDefinition["inputs"]["statementPeriod"]["strategy"],
                                                },
                                            },
                                        }))
                                    }
                                >
                                    <SelectTrigger className="h-11 rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="previous_calendar_month">Previous calendar month</SelectItem>
                                        <SelectItem value="previous_calendar_quarter">Previous calendar quarter</SelectItem>
                                        <SelectItem value="previous_calendar_week">Previous calendar week</SelectItem>
                                        <SelectItem value="current_calendar_month">Current calendar month</SelectItem>
                                        <SelectItem value="custom_range">Custom range</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-2">
                                <Label>Execution plan</Label>
                                <div className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600">
                                    {planner.hasCycle ? "Cycle detected" : `${planner.nodeOrder.length} node(s) in topological order`}
                                </div>
                            </div>
                        </div>

                        <div className="grid gap-4 border-t border-slate-200 pt-4">
                            <div className="grid gap-2">
                                <Label>Workflow definition</Label>
                                <Textarea value={JSON.stringify(definition, null, 2)} readOnly className="min-h-64 rounded-2xl font-mono text-xs" />
                            </div>
                            <div className="grid gap-2">
                                <Label>Editor layout state</Label>
                                <Textarea value={JSON.stringify(editorState, null, 2)} readOnly className="min-h-48 rounded-2xl font-mono text-xs" />
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>

                {message ? (
                    <div className={cn("w-full rounded-2xl border px-4 py-4 shadow-sm", getMessageMeta(message).className)}>
                        <div className="flex items-start gap-3">
                            <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-2xl", getMessageMeta(message).iconWrapClassName)}>
                                <HugeiconsIcon icon={getMessageMeta(message).icon} strokeWidth={2} size={18} />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <p className="text-sm font-semibold">{getMessageMeta(message).title}</p>
                                <p className={cn("text-sm leading-6", getMessageMeta(message).messageClassName)}>
                                    {message}
                                </p>
                            </div>
                        </div>
                    </div>
                ) : null}

                {lastRunSummary ? (
                    <div className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
                        <p className="text-sm font-semibold text-slate-900">Last Run Results</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {Object.entries(lastRunSummary.nodeResults).map(([nodeId, result]) => (
                                result.kind === "statement" ? (
                                    <Badge key={nodeId} variant="secondary" className="rounded-full px-3 py-1">
                                        {result.artifacts.length} statement(s) generated · {result.skippedCustomers.length} skipped
                                    </Badge>
                                ) : (
                                    <Badge key={nodeId} variant="secondary" className="rounded-full px-3 py-1">
                                        {result.channel}: {result.successCount} sent · {result.skippedCount} skipped · {result.failedCount} failed
                                    </Badge>
                                )
                            ))}
                        </div>
                    </div>
                ) : null}

                <div className="rounded-2xl border border-sky-200/70 bg-sky-50/80 px-4 py-4 text-sm text-sky-900 shadow-sm">
                    Test runs render statement files and channel payloads, but they never send real email or SMS. Delivery analytics are written to the workflow reports page only.
                </div>

                <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
                    <div className="flex min-h-0 flex-col gap-5">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div className="space-y-1">
                                <h3 className="text-2xl font-semibold tracking-[-0.03em] text-slate-900">Node Sections</h3>
                                <p className="text-sm text-slate-500">
                                    Add nodes to the canvas and connect them to define your workflow.
                                </p>
                            </div>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" className="h-11 rounded-2xl px-4 sm:self-start">
                                        <HugeiconsIcon icon={PlusSignIcon} strokeWidth={2} size={18} />
                                        Add Node
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-72">
                                    <DropdownMenuItem className="gap-3 rounded-xl py-3" onClick={() => addNode("statement.run_template")}>
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-primary">
                                            <HugeiconsIcon icon={File01Icon} strokeWidth={2} size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-medium text-slate-900">Statement Template</p>
                                            <p className="text-xs text-slate-500">Add a statement template execution node</p>
                                        </div>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem className="gap-3 rounded-xl py-3" onClick={() => addNode("communication.email")}>
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                            <HugeiconsIcon icon={Message01Icon} strokeWidth={2} size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-medium text-slate-900">Email</p>
                                            <p className="text-xs text-slate-500">Add a dummy email communication node</p>
                                        </div>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem className="gap-3 rounded-xl py-3" onClick={() => addNode("communication.sms")}>
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                            <HugeiconsIcon icon={Message01Icon} strokeWidth={2} size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-medium text-slate-900">SMS</p>
                                            <p className="text-xs text-slate-500">Add a dummy SMS communication node</p>
                                        </div>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem disabled className="gap-3 rounded-xl py-3 opacity-70">
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                            <HugeiconsIcon icon={Message01Icon} strokeWidth={2} size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-medium text-slate-900">WhatsApp</p>
                                            <p className="text-xs text-slate-500">Coming soon</p>
                                        </div>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>

                        <div className="min-h-[520px] flex-1 overflow-hidden rounded-[24px] border border-slate-200/80 bg-white xl:min-h-0">
                            <ReactFlow
                                nodes={flowNodes}
                                edges={flowEdges}
                                nodeTypes={nodeTypes}
                                fitView
                                fitViewOptions={{ padding: 0.2 }}
                                defaultViewport={editorState.viewport}
                                onNodesChange={onNodesChange}
                                onConnect={onConnect}
                                isValidConnection={isValidConnection}
                                onNodeClick={(_, node) => setSelectedNodeId(node.id)}
                            >
                                <Background
                                    variant={BackgroundVariant.Dots}
                                    gap={26}
                                    size={1.2}
                                    color="#d8e0ea"
                                />
                                <Controls position="bottom-left" />
                            </ReactFlow>
                        </div>
                    </div>

                    <EditorSurface className="min-h-0 overflow-hidden">
                        <Tabs value={rightPanelTab} onValueChange={(value) => setRightPanelTab(value as "inspector" | "validation" | "runs")} className="flex h-full min-h-0 flex-col">
                            <div className="border-b border-slate-200/80 px-5 py-4">
                                <TabsList className="grid h-auto w-full grid-cols-3 rounded-2xl bg-transparent p-0">
                                    <TabsTrigger value="inspector" className="rounded-none border-b-2 border-transparent px-2 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent">
                                        Inspector
                                    </TabsTrigger>
                                    <TabsTrigger value="validation" className="rounded-none border-b-2 border-transparent px-2 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent">
                                        Validation
                                    </TabsTrigger>
                                    <TabsTrigger value="runs" className="rounded-none border-b-2 border-transparent px-2 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent">
                                        Runs
                                    </TabsTrigger>
                                </TabsList>
                            </div>

                            <div className="flex min-h-0 flex-1 flex-col overflow-auto px-5 py-5">
                                <TabsContent value="inspector" className="mt-0 space-y-5">
                                    {selectedNode ? (
                                        <>
                                            <div className="grid gap-2">
                                                <Label>Node Type</Label>
                                                <div className="flex h-11 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">
                                                    <HugeiconsIcon
                                                        icon={selectedNode.type === "statement.run_template" ? File01Icon : Message01Icon}
                                                        strokeWidth={2}
                                                        size={18}
                                                    />
                                                    <span>{getWorkflowNodeDisplayLabel(selectedNode)}</span>
                                                </div>
                                            </div>

                                            <div className="grid gap-2">
                                                <Label>Node ID</Label>
                                                <div className="relative">
                                                    <Input value={selectedNode.id} readOnly className="h-11 rounded-xl pr-11" />
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        className="absolute right-1 top-1 h-9 w-9 rounded-lg px-0"
                                                        onClick={() => navigator.clipboard.writeText(selectedNode.id)}
                                                    >
                                                        <HugeiconsIcon icon={Copy01Icon} strokeWidth={2} size={18} />
                                                    </Button>
                                                </div>
                                            </div>

                                            {selectedNode.type === "statement.run_template" ? (
                                                <>
                                                    <div className="grid gap-2">
                                                        <Label>Statement Template</Label>
                                                        <Select
                                                            value={selectedNode.config.statementTemplateId ?? "__none__"}
                                                            onValueChange={(value) =>
                                                                setDefinition((current) => ({
                                                                    ...current,
                                                                    nodes: updateWorkflowNode(current.nodes, selectedNode.id, (node) => (
                                                                        node.type === "statement.run_template"
                                                                            ? {
                                                                                ...node,
                                                                                config: {
                                                                                    statementTemplateId: value === "__none__" ? null : value,
                                                                                },
                                                                            }
                                                                            : node
                                                                    )),
                                                                }))
                                                            }
                                                        >
                                                            <SelectTrigger className="h-11 rounded-xl">
                                                                <SelectValue placeholder="Choose a statement template" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="__none__">None</SelectItem>
                                                                {catalogs.statementTemplates.map((template) => (
                                                                    <SelectItem key={template.id} value={template.id}>
                                                                        {template.name} ({template.status})
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>

                                                    <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
                                                        <h3 className="text-sm font-semibold text-slate-900">Statement Output Summary</h3>
                                                        {selectedNode.config.statementTemplateId ? (
                                                            (() => {
                                                                const template = catalogs.statementTemplates.find((entry) => entry.id === selectedNode.config.statementTemplateId);
                                                                return template ? (
                                                                    <div className="mt-3 space-y-3">
                                                                        <p className="text-sm text-slate-600">
                                                                            Exposes {template.outputContract.variableKeys.length} normalized variable keys and recipient capabilities for downstream communication nodes.
                                                                        </p>
                                                                        <div className="flex flex-wrap gap-2">
                                                                            {template.outputContract.recipientCapabilities.length > 0 ? template.outputContract.recipientCapabilities.map((capability) => (
                                                                                <Badge key={capability} variant="secondary" className="rounded-full px-3 py-1">
                                                                                    {capability}
                                                                                </Badge>
                                                                            )) : (
                                                                                <span className="text-sm text-slate-500">No recipient capability exposed yet</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <p className="mt-3 text-sm text-slate-500">Selected template metadata is no longer available.</p>
                                                                );
                                                            })()
                                                        ) : (
                                                            <p className="mt-3 text-sm text-slate-500">Pick a statement template to inspect the downstream output contract.</p>
                                                        )}
                                                    </div>
                                                </>
                                            ) : null}

                                            {selectedNode.type === "communication.email" || selectedNode.type === "communication.sms" ? (
                                                <>
                                                    <div className="grid gap-2">
                                                        <Label>Channel</Label>
                                                        <div className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">
                                                            {getWorkflowNodeShortLabel(selectedNode.type)}
                                                        </div>
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label>Communication Template</Label>
                                                        <Select
                                                            value={selectedNode.config.communicationTemplateId ?? "__none__"}
                                                            onValueChange={(value) =>
                                                                setDefinition((current) => ({
                                                                    ...current,
                                                                    nodes: updateWorkflowNode(current.nodes, selectedNode.id, (node) => (
                                                                        node.id === selectedNode.id && isCommunicationWorkflowNode(node)
                                                                            ? {
                                                                                ...node,
                                                                                config: {
                                                                                    ...node.config,
                                                                                    communicationTemplateId: value === "__none__" ? null : value,
                                                                                },
                                                                            }
                                                                            : node
                                                                    )),
                                                                }))
                                                            }
                                                        >
                                                            <SelectTrigger className="h-11 rounded-xl">
                                                                <SelectValue placeholder="Choose a communication template" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="__none__">None</SelectItem>
                                                                {communicationTemplateOptions.map((template) => (
                                                                    <SelectItem key={template.id} value={template.id}>
                                                                        {template.name}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>

                                                    <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
                                                        <h3 className="text-sm font-semibold text-slate-900">Compatibility Summary</h3>
                                                        <div className="mt-3 space-y-2">
                                                            {selectedNodeIssues.length > 0 ? selectedNodeIssues.map((issue, index) => (
                                                                <div key={`${issue.path}-${index}`} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700">
                                                                    {issue.message}
                                                                </div>
                                                            )) : (
                                                                <p className="text-sm text-slate-600">
                                                                    Downstream requirements are satisfied for the current connection and template selection.
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </>
                                            ) : null}

                                            {selectedNode.type === "communication.whatsapp" ? (
                                                <div className="rounded-[20px] border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-800">
                                                    WhatsApp remains part of the workflow model for forward compatibility, but it cannot be added from the palette, published, or executed yet.
                                                </div>
                                            ) : null}

                                            <div className="border-t border-slate-200 pt-4">
                                                <h3 className="text-sm font-semibold text-slate-900">Description</h3>
                                                <p className="mt-2 text-sm leading-6 text-slate-500">
                                                    {getWorkflowNodeDescription(selectedNode)}
                                                </p>
                                            </div>

                                            <div className="border-t border-slate-200 pt-4">
                                                <h3 className="text-sm font-semibold text-slate-900">Downstream Connections</h3>
                                                <div className="mt-3 flex flex-wrap gap-2">
                                                    {selectedNodeConnections.length > 0 ? selectedNodeConnections.map((connection) => (
                                                        <Badge key={connection} variant="secondary" className="rounded-full px-3 py-1">
                                                            {connection}
                                                        </Badge>
                                                    )) : (
                                                        <span className="text-sm text-slate-500">No downstream connections</span>
                                                    )}
                                                </div>
                                            </div>

                                            <Button variant="outline" className="h-11 rounded-2xl" onClick={removeSelectedNode}>
                                                Remove Node
                                            </Button>
                                        </>
                                    ) : (
                                        <div className="rounded-[22px] border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                                            Select a node from the canvas to inspect its configuration.
                                        </div>
                                    )}
                                </TabsContent>

                                <TabsContent value="validation" className="mt-0 space-y-3">
                                    {planner.hasCycle ? (
                                        <div className="rounded-[20px] border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                                            Workflow planner detected a cycle. Remove the loop to restore a valid execution order.
                                        </div>
                                    ) : null}

                                    {validationIssues.length > 0 ? validationIssues.map((issue, index) => (
                                        <div key={`${issue.path}-${index}`} className="rounded-[20px] border border-slate-200 bg-white px-4 py-4">
                                            <div className="flex items-center gap-2">
                                                <Badge variant={issue.severity === "error" ? "destructive" : "secondary"}>{issue.severity}</Badge>
                                                <span className="text-xs text-slate-400">{issue.path}</span>
                                            </div>
                                            <p className="mt-3 text-sm text-slate-700">{issue.message}</p>
                                        </div>
                                    )) : (
                                        <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
                                            No validation issues found.
                                        </div>
                                    )}
                                </TabsContent>

                                <TabsContent value="runs" className="mt-0 space-y-3">
                                    {runs.length > 0 ? runs.map((run) => (
                                        <div key={run.id} className="rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant={run.status === "completed" ? "default" : run.status === "failed" ? "destructive" : "secondary"}>
                                                    {run.status}
                                                </Badge>
                                                <Badge variant="outline">{run.mode}</Badge>
                                            </div>
                                            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                                                <HugeiconsIcon icon={Calendar01Icon} strokeWidth={2} size={15} />
                                                <span>
                                                    Trigger: {run.triggerType}
                                                    {run.completedAt ? ` • ${new Date(run.completedAt).toLocaleString()}` : ""}
                                                </span>
                                            </div>
                                            <div className="mt-3 space-y-2">
                                                {run.steps.map((step) => (
                                                    <div key={step.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                                                        <span className="font-medium text-slate-900">{step.nodeId}</span>
                                                        <Badge variant={step.status === "completed" ? "default" : step.status === "failed" ? "destructive" : "secondary"}>
                                                            {step.status}
                                                        </Badge>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )) : (
                                        <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
                                            No workflow runs yet. Use Test Run to execute the current graph.
                                        </div>
                                    )}
                                </TabsContent>
                            </div>
                        </Tabs>
                    </EditorSurface>
                </div>
            </div>
        </ReactFlowProvider>
    );
}
