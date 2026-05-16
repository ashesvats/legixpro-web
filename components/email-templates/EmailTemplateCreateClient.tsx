'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createEmailTemplate, previewEmailTemplate } from '@/app/actions/email_template_actions';
import type { EmailTemplateCustomerDataInput } from '@/lib/email-templates/render';
import type { EmailTemplateVariableDefinition } from '@/lib/email-templates/variables';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

type EmailTemplateCreateClientProps = {
    initialName: string;
    initialSubject: string;
    initialMjml: string;
    initialSampleCustomerJson: string;
    initialPreview: {
        subject: string;
        html: string;
        variableKeys: string[];
    };
    variables: EmailTemplateVariableDefinition[];
};

export function EmailTemplateCreateClient({
    initialName,
    initialSubject,
    initialMjml,
    initialSampleCustomerJson,
    initialPreview,
    variables,
}: EmailTemplateCreateClientProps) {
    const router = useRouter();
    const [name, setName] = useState(initialName);
    const [subject, setSubject] = useState(initialSubject);
    const [mjml, setMjml] = useState(initialMjml);
    const [sampleCustomerJson, setSampleCustomerJson] = useState(initialSampleCustomerJson);
    const [preview, setPreview] = useState(initialPreview);
    const [error, setError] = useState<string | null>(null);
    const [isPreviewPending, startPreviewTransition] = useTransition();
    const [isSavePending, startSaveTransition] = useTransition();

    const handleCopyVariable = async (key: string) => {
        try {
            await navigator.clipboard.writeText(`{{${key}}}`);
            toast.success('Variable copied', { description: `Copied {{${key}}} to clipboard.` });
        } catch {
            toast.error('Copy failed', { description: 'Clipboard access is not available in this browser session.' });
        }
    };

    const parseSampleCustomer = (): EmailTemplateCustomerDataInput | null => {
        if (!sampleCustomerJson.trim()) {
            return null;
        }

        try {
            return JSON.parse(sampleCustomerJson) as EmailTemplateCustomerDataInput;
        } catch {
            setError('Sample customer JSON must be valid before previewing the email.');
            toast.error('Preview failed', { description: 'Sample customer JSON must be valid before previewing.' });
            return null;
        }
    };

    const handlePreview = () => {
        const customerData = parseSampleCustomer();
        if (sampleCustomerJson.trim() && !customerData) {
            return;
        }

        setError(null);
        startPreviewTransition(async () => {
            const response = await previewEmailTemplate({
                name,
                subject,
                mjml,
                customerData: customerData ?? undefined,
            });

            if (!response.success) {
                setError(response.error);
                toast.error('Preview failed', { description: response.error });
                return;
            }

            setPreview(response.data);
            toast.success('Preview updated');
        });
    };

    const handleSave = () => {
        setError(null);
        startSaveTransition(async () => {
            const response = await createEmailTemplate({
                name,
                subject,
                mjml,
            });

            if (!response.success) {
                setError(response.error);
                toast.error('Template not created', { description: response.error });
                return;
            }

            toast.success('Email template created');
            router.push('/email-templates');
            router.refresh();
        });
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h1 className="font-heading text-3xl font-medium text-foreground">Create Email Template</h1>
                <p className="max-w-3xl text-sm text-muted-foreground">
                    Design MJML email markup, preview it with customer data, and save reusable templates for workflow delivery.
                </p>
            </div>

            <Card className="shadow-xs">
                <CardHeader>
                    <CardTitle>Template details</CardTitle>
                    <CardDescription>Name the template and define the subject that will be rendered per customer.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="email-template-name">Name</Label>
                        <Input
                            id="email-template-name"
                            placeholder="Monthly statement email"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="email-template-subject">Subject</Label>
                        <Input
                            id="email-template-subject"
                            placeholder="Monthly statement for {{customer.fullName}}"
                            value={subject}
                            onChange={(event) => setSubject(event.target.value)}
                        />
                    </div>
                </CardContent>
            </Card>

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Template error</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            ) : null}

            <div className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
                <div className="flex flex-col gap-6">
                    <Card className="shadow-xs">
                        <CardHeader>
                            <CardTitle>MJML designer</CardTitle>
                            <CardDescription>{'Write MJML directly. Use {{customer.*}} variables anywhere in text nodes or attributes.'}</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="email-template-mjml">MJML</Label>
                                <Textarea
                                    id="email-template-mjml"
                                    value={mjml}
                                    onChange={(event) => setMjml(event.target.value)}
                                    className="min-h-112 font-mono text-xs"
                                />
                            </div>

                            <div className="flex flex-wrap gap-3">
                                <Button type="button" variant="outline" disabled={isPreviewPending} onClick={handlePreview}>
                                    {isPreviewPending ? 'Rendering preview...' : 'Render Preview'}
                                </Button>
                                <Button type="button" disabled={isSavePending} onClick={handleSave}>
                                    {isSavePending ? 'Saving template...' : 'Save Email Template'}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="shadow-xs">
                        <CardHeader>
                            <CardTitle>Preview customer data</CardTitle>
                            <CardDescription>Use the first available customer as a starting point, then edit the JSON to test substitutions.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <Textarea
                                value={sampleCustomerJson}
                                onChange={(event) => setSampleCustomerJson(event.target.value)}
                                className="min-h-64 font-mono text-xs"
                            />
                            <p className="text-xs text-muted-foreground">
                                The stored render method accepts the same customer JSON shape together with a template id.
                            </p>
                        </CardContent>
                    </Card>
                </div>

                <div className="flex flex-col gap-6">
                    <Card className="shadow-xs">
                        <CardHeader>
                            <CardTitle>Available variables</CardTitle>
                            <CardDescription>Customer table fields and metadata paths supported by the email renderer.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {variables.map((variable) => (
                                <div key={variable.key} className="rounded-lg border p-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex flex-col gap-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant="secondary">{variable.key}</Badge>
                                                <span className="text-sm font-medium text-foreground">{variable.label}</span>
                                            </div>
                                            <p className="text-sm text-muted-foreground">{variable.description}</p>
                                            <p className="text-xs text-muted-foreground">Example: {variable.example}</p>
                                        </div>
                                        <Button type="button" variant="outline" size="sm" onClick={() => handleCopyVariable(variable.key)}>
                                            Copy
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    <Card className="shadow-xs">
                        <CardHeader>
                            <CardTitle>Rendered preview</CardTitle>
                            <CardDescription>Current subject and compiled HTML output for the sample customer data.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <div className="rounded-lg border bg-muted/40 p-3">
                                <p className="text-xs uppercase tracking-wide text-muted-foreground">Subject</p>
                                <p className="text-sm font-medium text-foreground">{preview.subject}</p>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {preview.variableKeys.length === 0 ? (
                                    <Badge variant="outline">No variables detected</Badge>
                                ) : (
                                    preview.variableKeys.map((key) => (
                                        <Badge key={key} variant="secondary">{key}</Badge>
                                    ))
                                )}
                            </div>

                            <iframe
                                title="Email template preview"
                                srcDoc={preview.html}
                                className="min-h-152 w-full rounded-lg border bg-white"
                            />
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}