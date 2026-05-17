'use client';

import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import type { EmailTemplateListItem } from '@/app/actions/email_template_actions';
import { EmailTemplateCreateDialog } from '@/components/email-templates/EmailTemplateCreateDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type EmailTemplateListClientProps = {
    templates: EmailTemplateListItem[];
};

export function EmailTemplateListClient({ templates }: EmailTemplateListClientProps) {
    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-3xl font-medium text-foreground">Email Templates</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Store MJML email templates, manage customer and template variables, and prepare reusable content for workflow delivery.
                    </p>
                </div>

                <EmailTemplateCreateDialog trigger={<Button type="button">Create Email Template</Button>} />
            </div>

            <div className="rounded-xl border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Subject</TableHead>
                            <TableHead>Variables</TableHead>
                            <TableHead>Updated</TableHead>
                            <TableHead>Updated By</TableHead>
                            <TableHead className="w-24 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {templates.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                                    No email templates yet. Create one to start building workflow-ready email content.
                                </TableCell>
                            </TableRow>
                        ) : (
                            templates.map((template) => (
                                <TableRow key={template.id}>
                                    <TableCell className="font-medium text-foreground">{template.name}</TableCell>
                                    <TableCell className="max-w-sm truncate text-muted-foreground">{template.subject}</TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-2">
                                            {template.variableKeys.length === 0 ? (
                                                <Badge variant="outline">No variables</Badge>
                                            ) : (
                                                template.variableKeys.slice(0, 4).map((key) => (
                                                    <Badge key={key} variant="secondary">{key}</Badge>
                                                ))
                                            )}
                                            {template.variableKeys.length > 4 ? (
                                                <Badge variant="outline">+{template.variableKeys.length - 4}</Badge>
                                            ) : null}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        {formatDistanceToNow(template.updatedAt, { addSuffix: true })}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">{template.updatedBy}</TableCell>
                                    <TableCell className="text-right">
                                        <Button asChild variant="outline" size="sm">
                                            <Link href={`/email-templates/${template.id}/edit`}>Edit</Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}