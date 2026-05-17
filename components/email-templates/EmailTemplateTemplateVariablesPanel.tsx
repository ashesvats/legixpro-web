'use client';

import { useState } from 'react';
import type { EmailTemplateTemplateVariableDraft } from '@/components/email-templates/email-template-create.types';
import { EmailTemplateTemplateVariableDialog } from '@/components/email-templates/EmailTemplateTemplateVariableDialog';
import { useEmailTemplateCreateStore } from '@/stores/emailTemplateCreateStore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { AddToListIcon, Edit02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

export function EmailTemplateTemplateVariablesPanel() {
    const templateVariables = useEmailTemplateCreateStore((state) => state.templateVariables);
    const setTemplateVariables = useEmailTemplateCreateStore((state) => state.setTemplateVariables);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingVariable, setEditingVariable] = useState<EmailTemplateTemplateVariableDraft | null>(null);

    const openCreateDialog = () => {
        setEditingVariable(null);
        setDialogOpen(true);
    };

    const openEditDialog = (variable: EmailTemplateTemplateVariableDraft) => {
        setEditingVariable(variable);
        setDialogOpen(true);
    };

    const handleSaveVariable = (variable: EmailTemplateTemplateVariableDraft) => {
        setTemplateVariables(
            editingVariable
                ? templateVariables.map((entry) => entry.key === editingVariable.key ? variable : entry)
                : [...templateVariables, variable].sort((left, right) => left.key.localeCompare(right.key)),
        );
    };

    return (
        <Card className="shadow-xs">
            <CardHeader className="gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <CardTitle>Template variables</CardTitle>
                        <CardDescription>Define values such as file links that are provided when this template is rendered.</CardDescription>
                    </div>
                    <Button type="button" size="sm" onClick={openCreateDialog}>
                        <HugeiconsIcon icon={AddToListIcon} data-icon="inline-start" />
                        Add Variable
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <div className="rounded-xl border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Label</TableHead>
                                <TableHead>Variable</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead className="w-24 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {templateVariables.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-28 text-center text-muted-foreground">
                                        No template variables yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                templateVariables.map((variable) => (
                                    <TableRow key={variable.key}>
                                        <TableCell className="font-medium text-foreground">{variable.label}</TableCell>
                                        <TableCell className="font-mono text-xs text-muted-foreground">{`{{template.${variable.key}}}`}</TableCell>
                                        <TableCell>
                                            <Badge variant="secondary">{variable.type === 'url' ? 'URL' : 'String'}</Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button type="button" variant="ghost" size="icon-sm" onClick={() => openEditDialog(variable)}>
                                                <HugeiconsIcon icon={Edit02Icon} />
                                                <span className="sr-only">Edit variable</span>
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>

            {dialogOpen ? (
                <EmailTemplateTemplateVariableDialog
                    key={editingVariable?.key ?? 'new'}
                    open={dialogOpen}
                    onOpenChange={setDialogOpen}
                    variable={editingVariable}
                    existingVariables={templateVariables}
                    onSave={handleSaveVariable}
                />
            ) : null}
        </Card>
    );
}
