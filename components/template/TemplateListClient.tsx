"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import {
    approveTemplate,
    requestTemplateApproval,
    type TemplateListItem,
    type TemplateStatusView,
} from "@/app/actions/template_actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";

type TemplateListClientProps = {
    templates: TemplateListItem[];
};

const statusLabelMap: Record<TemplateStatusView, string> = {
    draft: "Draft",
    pending_approval: "Pending Approval",
    published: "Published",
    archived: "Archived",
};

const statusBadgeVariantMap: Record<TemplateStatusView, "secondary" | "default" | "outline"> = {
    draft: "secondary",
    pending_approval: "outline",
    published: "default",
    archived: "outline",
};

export function TemplateListClient({ templates }: TemplateListClientProps) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [mutatingTemplateId, setMutatingTemplateId] = useState<string | null>(null);

    const onRequestApproval = async (templateId: string) => {
        if (mutatingTemplateId) {
            return;
        }

        setError(null);
        setMutatingTemplateId(templateId);
        try {
            const response = await requestTemplateApproval({ templateId });
            if (!response.success) {
                setError(response.error);
                return;
            }

            router.refresh();
        } finally {
            setMutatingTemplateId(null);
        }
    };

    const onApproveTemplate = async (templateId: string) => {
        if (mutatingTemplateId) {
            return;
        }

        setError(null);
        setMutatingTemplateId(templateId);
        try {
            const response = await approveTemplate({ templateId });
            if (!response.success) {
                setError(response.error);
                return;
            }

            router.refresh();
        } finally {
            setMutatingTemplateId(null);
        }
    };

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold text-foreground">Statement Templates</h1>
                    <p className="text-sm text-muted-foreground">
                        Create and manage banking statement templates with an approval lifecycle.
                    </p>
                </div>

                <Button asChild>
                    <Link href="/statement-template/create">Create Statement Template</Link>
                </Button>
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <div className="rounded-xl border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Labels</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Version</TableHead>
                            <TableHead>Updated</TableHead>
                            <TableHead>Updated By</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {templates.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                                    No templates yet. Create your first template to start editing.
                                </TableCell>
                            </TableRow>
                        ) : null}

                        {templates.map((template) => {
                            const isMutating = mutatingTemplateId === template.id;

                            return (
                                <TableRow key={template.id}>
                                    <TableCell className="font-medium">{template.name}</TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-1">
                                            {template.labels.map((label) => (
                                                <Badge key={`${template.id}-${label}`} variant="secondary">
                                                    {label}
                                                </Badge>
                                            ))}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={statusBadgeVariantMap[template.status]}>{statusLabelMap[template.status]}</Badge>
                                    </TableCell>
                                    <TableCell>v{template.version}</TableCell>
                                    <TableCell>{format(template.updatedAt, "MMM d, yyyy")}</TableCell>
                                    <TableCell>{template.updatedBy}</TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <Button variant="outline" size="sm" asChild>
                                                <Link href={`/statement-template/${template.id}/edit?v=${template.version}`}>Edit</Link>
                                            </Button>

                                            {template.status === "draft" ? (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    disabled={isMutating}
                                                    onClick={() => onRequestApproval(template.id)}
                                                >
                                                    Request Approval
                                                </Button>
                                            ) : null}

                                            {template.status === "pending_approval" ? (
                                                <Button
                                                    size="sm"
                                                    disabled={isMutating}
                                                    onClick={() => onApproveTemplate(template.id)}
                                                >
                                                    Approve & Publish
                                                </Button>
                                            ) : null}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
