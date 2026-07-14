"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import {
    createWorkflow,
    runWorkflowNow,
    setWorkflowStatus,
    type WorkflowListItem,
    type WorkflowStatusView,
} from "@/app/actions/workflow_actions";
import type { WorkflowExecutionSummary } from "@/lib/workflows/runtime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { AddToListIcon, ArrowDown01Icon, PlayCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

type WorkflowListClientProps = {
    workflows: WorkflowListItem[];
};

const statusLabelMap: Record<WorkflowStatusView, string> = {
    active: "Active",
    inactive: "Inactive",
    archive: "Archive",
};

const statusBadgeVariantMap: Record<WorkflowStatusView, "secondary" | "default" | "outline"> = {
    active: "default",
    inactive: "secondary",
    archive: "outline",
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

export function WorkflowListClient({ workflows }: WorkflowListClientProps) {
    const router = useRouter();
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [runMessage, setRunMessage] = useState<string | null>(null);
    const [runningWorkflowId, setRunningWorkflowId] = useState<string | null>(null);
    const [updatingStatusWorkflowId, setUpdatingStatusWorkflowId] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

    const onCreateWorkflow = async () => {
        if (isCreating) {
            return;
        }

        setError(null);
        setIsCreating(true);
        try {
            const response = await createWorkflow({
                name,
                description,
            });

            if (!response.success) {
                setError(response.error);
                return;
            }

            router.push(`/workflows/${response.data.id}/edit?v=${response.data.version}`);
            router.refresh();
        } finally {
            setIsCreating(false);
        }
    };

    const onRunWorkflowNow = async (workflow: WorkflowListItem) => {
        if (workflow.status === "archive" || runningWorkflowId) {
            return;
        }

        setError(null);
        setRunMessage(null);
        setRunningWorkflowId(workflow.id);
        try {
            const response = await runWorkflowNow({ workflowId: workflow.id });
            if (!response.success) {
                setRunMessage(response.error);
                return;
            }

            setRunMessage(
                `Run now completed for ${workflow.name}: ${response.data.statementPeriod.from} to ${response.data.statementPeriod.to}. ${formatExecutionSummary(response.data)}`,
            );
            router.refresh();
        } finally {
            setRunningWorkflowId(null);
        }
    };

    const onChangeWorkflowStatus = async (workflow: WorkflowListItem, nextStatus: WorkflowStatusView) => {
        if (updatingStatusWorkflowId || workflow.status === nextStatus) {
            return;
        }

        setError(null);
        setUpdatingStatusWorkflowId(workflow.id);
        try {
            const response = await setWorkflowStatus({ workflowId: workflow.id, status: nextStatus });
            if (!response.success) {
                setError(response.error);
                return;
            }

            router.refresh();
        } finally {
            setUpdatingStatusWorkflowId(null);
        }
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="font-heading text-3xl font-medium text-foreground">Workflows</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Build and manage statement-generation workflows.
                    </p>
                </div>
                <div className="flex gap-3">
                    <Button variant="outline" asChild>
                        <Link href="/workflows/reports">View Reports</Link>
                    </Button>
                    <Button onClick={() => setIsCreateDialogOpen(true)}>
                        <HugeiconsIcon icon={AddToListIcon} strokeWidth={2} size={18} />
                        Create Workflow
                    </Button>
                </div>
            </div>

            {runMessage ? (
                <div className="rounded-xl border border-slate-200 bg-card px-4 py-3 text-sm text-muted-foreground">
                    {runMessage}
                </div>
            ) : null}

            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Create Workflow</DialogTitle>
                        <DialogDescription>
                            Enter a name and description to create a draft workflow.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="workflow-name">Workflow name</Label>
                            <Input
                                id="workflow-name"
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                placeholder="Monthly statement test run"
                                autoFocus
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="workflow-description">Description</Label>
                            <Textarea
                                id="workflow-description"
                                value={description}
                                onChange={(event) => setDescription(event.target.value)}
                                placeholder="Generate monthly statements and create dummy email and SMS delivery records."
                                className="min-h-24"
                            />
                        </div>
                        {error ? <p className="text-sm text-destructive">{error}</p> : null}
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                            Cancel
                        </Button>
                        <Button onClick={onCreateWorkflow} disabled={isCreating}>
                            <HugeiconsIcon icon={AddToListIcon} strokeWidth={2} size={18} />
                            {isCreating ? "Creating..." : "Create Workflow"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="rounded-xl border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Version</TableHead>
                            <TableHead>Updated</TableHead>
                            <TableHead>Updated By</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {workflows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                                    No workflows yet. Create one to open the node editor.
                                </TableCell>
                            </TableRow>
                        ) : null}

                        {workflows.map((workflow) => (
                            <TableRow key={workflow.id}>
                                <TableCell className="font-medium">{workflow.name}</TableCell>
                                <TableCell className="max-w-md text-sm text-muted-foreground">
                                    {workflow.description || "No description"}
                                </TableCell>
                                <TableCell>
                                    <Badge variant={statusBadgeVariantMap[workflow.status]}>{statusLabelMap[workflow.status]}</Badge>
                                </TableCell>
                                <TableCell>v{workflow.version}</TableCell>
                                <TableCell>{format(workflow.updatedAt, "MMM d, yyyy")}</TableCell>
                                <TableCell>{workflow.updatedBy}</TableCell>
                                <TableCell className="text-right">
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => onRunWorkflowNow(workflow)}
                                            disabled={workflow.status === "archive" || runningWorkflowId !== null}
                                        >
                                            <HugeiconsIcon icon={PlayCircleIcon} strokeWidth={2} size={16} />
                                            {runningWorkflowId === workflow.id ? "Running..." : "Run now"}
                                        </Button>
                                        <Button variant="outline" size="sm" asChild>
                                            <Link href={`/workflows/reports?workflowId=${workflow.id}`}>Reports</Link>
                                        </Button>
                                        <Button variant="outline" size="sm" asChild>
                                            <Link href={`/workflows/${workflow.id}/edit?v=${workflow.version}`}>Edit</Link>
                                        </Button>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={updatingStatusWorkflowId !== null}
                                                    aria-label="Change workflow status"
                                                >
                                                    <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={2} size={16} />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem
                                                    disabled={workflow.status === "active"}
                                                    onClick={() => onChangeWorkflowStatus(workflow, "active")}
                                                >
                                                    Activate
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    disabled={workflow.status === "inactive"}
                                                    onClick={() => onChangeWorkflowStatus(workflow, "inactive")}
                                                >
                                                    Deactivate
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    disabled={workflow.status === "archive"}
                                                    onClick={() => onChangeWorkflowStatus(workflow, "archive")}
                                                >
                                                    Archive
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
