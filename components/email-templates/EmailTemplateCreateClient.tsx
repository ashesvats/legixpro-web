'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { previewEmailTemplate, updateEmailTemplate } from '@/app/actions/email_template_actions';
import type { EmailTemplateVariableDefinition } from '@/lib/email-templates/variables';
import type {
    EmailTemplatePreviewCustomer,
    EmailTemplatePreviewState,
    EmailTemplateTemplateVariableDraft,
} from '@/components/email-templates/email-template-create.types';
import { EmailTemplateCodeEditor } from '@/components/email-templates/EmailTemplateCodeEditor';
import { EmailTemplatePreview } from '@/components/email-templates/EmailTemplatePreview';
import { EmailTemplateTemplateVariableDialog } from '@/components/email-templates/EmailTemplateTemplateVariableDialog';
import { EmailTemplateTemplateVariablesPanel } from '@/components/email-templates/EmailTemplateTemplateVariablesPanel';
import { useEmailTemplateCreateStore } from '@/stores/emailTemplateCreateStore';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AddToListIcon, AiViewIcon, Alert02Icon, CodeIcon, Edit02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { toast } from 'sonner';

type EmailTemplateCreateClientProps = {
    templateId: string;
    initialName: string;
    initialSubject: string;
    initialMjml: string;
    initialTemplateVariables: EmailTemplateTemplateVariableDraft[];
    initialCustomer: EmailTemplatePreviewCustomer;
    initialPreview: EmailTemplatePreviewState;
    variables: EmailTemplateVariableDefinition[];
};

export function EmailTemplateCreateClient({
    templateId,
    initialName,
    initialSubject,
    initialMjml,
    initialTemplateVariables,
    initialCustomer,
    initialPreview,
    variables,
}: EmailTemplateCreateClientProps) {
    const router = useRouter();
    const [isPreviewPending, startPreviewTransition] = useTransition();
    const [isSavePending, startSaveTransition] = useTransition();
    const [nameDialogOpen, setNameDialogOpen] = useState(false);
    const [draftName, setDraftName] = useState(initialName);
    const [templateVariableDialogOpen, setTemplateVariableDialogOpen] = useState(false);
    const initialize = useEmailTemplateCreateStore((state) => state.initialize);
    const activeTab = useEmailTemplateCreateStore((state) => state.activeTab);
    const name = useEmailTemplateCreateStore((state) => state.name);
    const subject = useEmailTemplateCreateStore((state) => state.subject);
    const mjml = useEmailTemplateCreateStore((state) => state.mjml);
    const templateVariables = useEmailTemplateCreateStore((state) => state.templateVariables);
    const selectedCustomer = useEmailTemplateCreateStore((state) => state.selectedCustomer);
    const error = useEmailTemplateCreateStore((state) => state.error);
    const setName = useEmailTemplateCreateStore((state) => state.setName);
    const setTemplateVariables = useEmailTemplateCreateStore((state) => state.setTemplateVariables);
    const setPreview = useEmailTemplateCreateStore((state) => state.setPreview);
    const setActiveTab = useEmailTemplateCreateStore((state) => state.setActiveTab);
    const setError = useEmailTemplateCreateStore((state) => state.setError);

    useEffect(() => {
        initialize({
            templateId,
            name: initialName,
            subject: initialSubject,
            mjml: initialMjml,
            templateVariables: initialTemplateVariables,
            selectedCustomer: initialCustomer,
            preview: initialPreview,
        });
    }, [initialize, templateId, initialName, initialSubject, initialMjml, initialTemplateVariables, initialCustomer, initialPreview]);

    const renderPreview = () => {
        setError(null);
        startPreviewTransition(async () => {
            const response = await previewEmailTemplate({
                name,
                subject,
                mjml,
                templateVariables,
                customerData: selectedCustomer,
            });

            if (!response.success) {
                setError(response.error);
                toast.error('Preview failed', { description: response.error });
                return;
            }

            setPreview(response.data);
        });
    };

    const handleTabChange = (value: string) => {
        const nextTab = value as 'designer' | 'template-variables' | 'preview';
        setActiveTab(nextTab);

        if (nextTab === 'preview') {
            renderPreview();
        }
    };

    const handleSave = () => {
        setError(null);
        startSaveTransition(async () => {
            const response = await updateEmailTemplate({
                id: templateId,
                name,
                subject,
                mjml,
                templateVariables,
            });

            if (!response.success) {
                setError(response.error);
                toast.error('Template not saved', { description: response.error });
                return;
            }

            toast.success('Email template saved');
            router.refresh();
        });
    };

    const handleNameSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const nextName = draftName.trim();

        if (!nextName) {
            return;
        }

        setName(nextName);
        setNameDialogOpen(false);
    };

    const handleAddTemplateVariable = (variable: EmailTemplateTemplateVariableDraft) => {
        setTemplateVariables([...templateVariables, variable].sort((left, right) => left.key.localeCompare(right.key)));
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex min-w-0 items-center gap-2">
                        <h1 className="truncate font-heading text-3xl font-medium text-foreground">{name}</h1>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => {
                                setDraftName(name);
                                setNameDialogOpen(true);
                            }}
                        >
                            <HugeiconsIcon icon={Edit02Icon} />
                            <span className="sr-only">Edit template name</span>
                        </Button>
                    </div>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Design MJML email markup and manage customer or template-level variables for workflow delivery.
                    </p>
                </div>

                <Button type="button" disabled={isSavePending} onClick={handleSave}>
                    <HugeiconsIcon icon={Tick02Icon} data-icon="inline-start" />
                    {isSavePending ? 'Saving...' : 'Save'}
                </Button>
            </div>

            {error ? (
                <Alert variant="destructive">
                    <HugeiconsIcon icon={Alert02Icon} />
                    <AlertTitle>Template error</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            ) : null}

            <Tabs value={activeTab} onValueChange={handleTabChange} className="gap-4">
                <TabsList>
                    <TabsTrigger value="designer">
                        <HugeiconsIcon icon={CodeIcon} data-icon="inline-start" />
                        Designer
                    </TabsTrigger>
                    <TabsTrigger value="template-variables">
                        <HugeiconsIcon icon={AddToListIcon} data-icon="inline-start" />
                        Template Variables
                    </TabsTrigger>
                    <TabsTrigger value="preview">
                        <HugeiconsIcon icon={AiViewIcon} data-icon="inline-start" />
                        Preview
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="designer">
                    <EmailTemplateCodeEditor
                        customerVariables={variables}
                        templateVariables={templateVariables}
                        onOpenTemplateVariableDialog={() => setTemplateVariableDialogOpen(true)}
                    />
                </TabsContent>

                <TabsContent value="template-variables">
                    <EmailTemplateTemplateVariablesPanel />
                </TabsContent>

                <TabsContent value="preview">
                    <EmailTemplatePreview isPreviewPending={isPreviewPending} />
                </TabsContent>
            </Tabs>

            <Dialog open={nameDialogOpen} onOpenChange={setNameDialogOpen}>
                <DialogContent>
                    <form onSubmit={handleNameSubmit} className="flex flex-col gap-5">
                        <DialogHeader>
                            <DialogTitle>Edit template name</DialogTitle>
                            <DialogDescription>Update the display name for this email template.</DialogDescription>
                        </DialogHeader>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="email-template-display-name">Template name</Label>
                            <Input
                                id="email-template-display-name"
                                value={draftName}
                                onChange={(event) => setDraftName(event.target.value)}
                                autoFocus
                            />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setNameDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={!draftName.trim()}>
                                Save name
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {templateVariableDialogOpen ? (
                <EmailTemplateTemplateVariableDialog
                    open={templateVariableDialogOpen}
                    onOpenChange={setTemplateVariableDialogOpen}
                    variable={null}
                    existingVariables={templateVariables}
                    onSave={handleAddTemplateVariable}
                />
            ) : null}
        </div>
    );
}
