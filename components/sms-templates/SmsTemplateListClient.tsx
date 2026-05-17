'use client';

import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import type { SmsTemplateListItem } from '@/app/actions/sms_template_actions';
import { SmsTemplateCreateDialog } from '@/components/sms-templates/SmsTemplateCreateDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type SmsTemplateListClientProps = {
    templates: SmsTemplateListItem[];
};

export function SmsTemplateListClient({ templates }: SmsTemplateListClientProps) {
    return (
        <div className="flex flex-col gap-6">
            <Card className="overflow-hidden border-none bg-linear-to-br from-slate-950 via-slate-900 to-slate-800 text-slate-50 shadow-sm">
                <CardHeader className="gap-6 md:flex-row md:items-end md:justify-between">
                    <div className="max-w-3xl space-y-2">
                        <CardTitle className="font-heading text-3xl font-medium text-slate-50">SMS Templates</CardTitle>
                        <CardDescription className="text-sm leading-6 text-slate-300">
                            Build reusable SMS content with shared customer placeholders, template-level variable mapping, and dedicated view or edit screens for operational review.
                        </CardDescription>
                    </div>
                    <SmsTemplateCreateDialog trigger={<Button type="button" variant="secondary">Create SMS Template</Button>} />
                </CardHeader>
            </Card>

            <div className="rounded-xl border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Message Preview</TableHead>
                            <TableHead>Variables</TableHead>
                            <TableHead>Updated</TableHead>
                            <TableHead>Updated By</TableHead>
                            <TableHead className="w-40 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {templates.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="h-36 text-center text-muted-foreground">
                                    No SMS templates yet. Create one to define workflow-ready text content and variable mapping.
                                </TableCell>
                            </TableRow>
                        ) : (
                            templates.map((template) => (
                                <TableRow key={template.id}>
                                    <TableCell className="font-medium text-foreground">{template.name}</TableCell>
                                    <TableCell className="max-w-md text-sm text-muted-foreground">{template.bodyPreview}</TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-2">
                                            {template.variableKeys.length === 0 ? (
                                                <Badge variant="outline">No variables</Badge>
                                            ) : (
                                                template.variableKeys.slice(0, 4).map((key) => (
                                                    <Badge key={key} variant="secondary">{key}</Badge>
                                                ))
                                            )}
                                            {template.variableKeys.length > 4 ? <Badge variant="outline">+{template.variableKeys.length - 4}</Badge> : null}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        {formatDistanceToNow(template.updatedAt, { addSuffix: true })}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">{template.updatedBy}</TableCell>
                                    <TableCell>
                                        <div className="flex justify-end gap-2">
                                            <Button asChild variant="outline" size="sm">
                                                <Link href={`/sms-templates/${template.id}`}>View</Link>
                                            </Button>
                                            <Button asChild size="sm">
                                                <Link href={`/sms-templates/${template.id}/edit`}>Edit</Link>
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Dedicated review page</CardTitle>
                        <CardDescription>Open a read-only summary before handing templates to operations or compliance reviewers.</CardDescription>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Variable mapping</CardTitle>
                        <CardDescription>Mix shared customer placeholders with per-template variables, including URLs for statement links.</CardDescription>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">DB-backed drafts</CardTitle>
                        <CardDescription>Templates are stored in the database and can be reopened from the list at any time.</CardDescription>
                    </CardHeader>
                </Card>
            </div>
        </div>
    );
}