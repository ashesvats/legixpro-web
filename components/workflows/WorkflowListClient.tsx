"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import { createWorkflow, type WorkflowListItem, type WorkflowStatusView } from "@/app/actions/workflow_actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

type WorkflowListClientProps = {
    workflows: WorkflowListItem[];
};

const statusLabelMap: Record<WorkflowStatusView, string> = {
    draft: "Draft",
    published: "Published",
    archived: "Archived",
};

const statusBadgeVariantMap: Record<WorkflowStatusView, "secondary" | "default" | "outline"> = {
    draft: "secondary",
    published: "default",
    archived: "outline",
};

export function WorkflowListClient({ workflows }: WorkflowListClientProps) {
    const router = useRouter();
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);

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

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
                <h1 className="text-2xl font-semibold text-foreground">Workflows</h1>
                <p className="text-sm text-muted-foreground">
                    Build statement-generation and dummy communication workflows from semantic JSON backed by a node editor.
                </p>
            </div>

            <div className="grid gap-6 rounded-2xl border bg-card p-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                <div className="space-y-2">
                    <h2 className="text-lg font-medium text-foreground">Create Workflow</h2>
                    <p className="text-sm text-muted-foreground">
                        Start with a draft workflow that includes statement execution plus test email and SMS nodes.
                    </p>
                </div>

                <div className="grid gap-4">
                    <div className="grid gap-2">
                        <Label htmlFor="workflow-name">Workflow name</Label>
                        <Input id="workflow-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Monthly statement test run" />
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
                    <div className="flex justify-end gap-3">
                        <Button variant="outline" asChild>
                            <Link href="/workflows/reports">View Reports</Link>
                        </Button>
                        <Button onClick={onCreateWorkflow} disabled={isCreating}>
                            Create Workflow
                        </Button>
                    </div>
                </div>
            </div>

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
                                        <Button variant="outline" size="sm" asChild>
                                            <Link href={`/workflows/reports?workflowId=${workflow.id}`}>Reports</Link>
                                        </Button>
                                        <Button variant="outline" size="sm" asChild>
                                            <Link href={`/workflows/${workflow.id}/edit?v=${workflow.version}`}>Edit</Link>
                                        </Button>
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
