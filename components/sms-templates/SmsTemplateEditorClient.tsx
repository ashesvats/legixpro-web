'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AddToListIcon, LinkSquare02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { updateSmsTemplate } from '@/app/actions/sms_template_actions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { EMAIL_TEMPLATE_VARIABLES, TEMPLATE_VARIABLE_KEY_PATTERN } from '@/lib/email-templates/variables';
import { renderSmsTemplateSource } from '@/lib/sms-templates/render';
import {
    normalizeSmsTemplateVariableKey,
    type SmsTemplateTemplateVariableDefinition,
    type SmsTemplateVariableType,
} from '@/lib/sms-templates/variables';
import { toast } from 'sonner';

type SmsTemplateEditorClientProps = {
    templateId: string;
    initialName: string;
    initialBody: string;
    initialTemplateVariables: SmsTemplateTemplateVariableDefinition[];
};

export function SmsTemplateEditorClient({
    templateId,
    initialName,
    initialBody,
    initialTemplateVariables,
}: SmsTemplateEditorClientProps) {
    const router = useRouter();
    const [name, setName] = useState(initialName);
    const [body, setBody] = useState(initialBody);
    const [templateVariables, setTemplateVariables] = useState(initialTemplateVariables);
    const [draftLabel, setDraftLabel] = useState('');
    const [draftKey, setDraftKey] = useState('');
    const [draftType, setDraftType] = useState<SmsTemplateVariableType>('string');
    const [draftSampleValue, setDraftSampleValue] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const preview = useMemo(
        () => renderSmsTemplateSource({ body, templateVariables }),
        [body, templateVariables],
    );

    const appendToken = (path: string) => {
        setBody((current) => {
            const suffix = current.trimEnd().endsWith(' ') || current.length === 0 ? '' : ' ';
            return `${current}${suffix}{{${path}}}`;
        });
    };

    const handleAddVariable = () => {
        const label = draftLabel.trim();
        const key = normalizeSmsTemplateVariableKey(draftKey);

        if (!label) {
            setError('Variable label is required.');
            return;
        }

        if (!TEMPLATE_VARIABLE_KEY_PATTERN.test(key)) {
            setError('Variable key must start with a letter and contain only letters, numbers, or underscores.');
            return;
        }

        if (templateVariables.some((entry) => entry.key === key)) {
            setError('A template variable with this key already exists.');
            return;
        }

        setTemplateVariables((current) => [
            ...current,
            {
                key,
                label,
                type: draftType,
                sampleValue: draftSampleValue.trim(),
            },
        ].sort((left, right) => left.key.localeCompare(right.key)));
        setDraftLabel('');
        setDraftKey('');
        setDraftType('string');
        setDraftSampleValue('');
        setError(null);
    };

    const handleSave = () => {
        setError(null);

        startTransition(async () => {
            const response = await updateSmsTemplate({
                id: templateId,
                name,
                body,
                templateVariables,
            });

            if (!response.success) {
                setError(response.error);
                toast.error('Template not saved', { description: response.error });
                return;
            }

            toast.success('SMS template saved');
            router.push(`/sms-templates/${response.data.id}`);
            router.refresh();
        });
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-2">
                    <h1 className="font-heading text-3xl font-medium text-foreground">Edit SMS Template</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Refine message copy, manage variable mapping, and verify the rendered SMS before publishing it into workflows.
                    </p>
                </div>
                <Button type="button" disabled={isPending} onClick={handleSave}>
                    <HugeiconsIcon icon={Tick02Icon} data-icon="inline-start" />
                    {isPending ? 'Saving...' : 'Save Template'}
                </Button>
            </div>

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Template error</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            ) : null}

            <Tabs defaultValue="edit-template" className="gap-5">
                <TabsList>
                    <TabsTrigger value="edit-template">Edit Template</TabsTrigger>
                    <TabsTrigger value="variables">Variables</TabsTrigger>
                </TabsList>

                <TabsContent value="edit-template">
                    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(22rem,0.85fr)]">
                        <Card className="shadow-xs">
                            <CardHeader className="gap-4">
                                <div className="flex flex-col gap-1">
                                    <CardTitle>Template editor</CardTitle>
                                    <CardDescription>Write the SMS body and insert customer placeholders from a focused editor toolbar.</CardDescription>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button type="button" variant="outline" size="sm">
                                                <HugeiconsIcon icon={AddToListIcon} data-icon="inline-start" />
                                                Insert Variable
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent className="w-80" align="start">
                                            <DropdownMenuGroup>
                                                <DropdownMenuLabel>Customer variables</DropdownMenuLabel>
                                                {EMAIL_TEMPLATE_VARIABLES.map((field) => (
                                                    <DropdownMenuItem key={field.key} onSelect={() => appendToken(field.key)}>
                                                        <div className="flex min-w-0 flex-col gap-0.5">
                                                            <span className="font-medium">{field.label}</span>
                                                            <span className="truncate text-xs text-muted-foreground">{field.key}</span>
                                                        </div>
                                                    </DropdownMenuItem>
                                                ))}
                                            </DropdownMenuGroup>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="sms-template-name">Template name</Label>
                                    <Input
                                        id="sms-template-name"
                                        value={name}
                                        onChange={(event) => setName(event.target.value)}
                                        placeholder="Monthly reminder SMS"
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="sms-template-body">SMS body</Label>
                                    <Textarea
                                        id="sms-template-body"
                                        value={body}
                                        onChange={(event) => setBody(event.target.value)}
                                        placeholder="Hi {{customer.firstName}}, your statement is ready at {{template.statement_link}}"
                                        className="min-h-96"
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="shadow-xs">
                            <CardHeader>
                                <CardTitle>Rendered preview</CardTitle>
                                <CardDescription>Preview uses sample customer values and the current variable mapping configuration.</CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-4">
                                <div className="rounded-2xl border bg-card px-4 py-3">
                                    <p className="whitespace-pre-wrap text-sm leading-6 text-foreground">{preview.body || 'No SMS content yet.'}</p>
                                </div>

                                <div className="space-y-2">
                                    <p className="text-sm font-medium text-foreground">Detected placeholders</p>
                                    <div className="flex flex-wrap gap-2">
                                        {preview.variableKeys.length === 0 ? (
                                            <Badge variant="outline">No variables detected</Badge>
                                        ) : (
                                            preview.variableKeys.map((key) => <Badge key={key} variant="secondary">{key}</Badge>)
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                                        <HugeiconsIcon icon={LinkSquare02Icon} />
                                        Detected links
                                    </div>
                                    {preview.detectedLinks.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">No links found in the rendered SMS.</p>
                                    ) : (
                                        <div className="flex flex-wrap gap-2">
                                            {preview.detectedLinks.map((link) => <Badge key={link} variant="secondary">{link}</Badge>)}
                                        </div>
                                    )}
                                </div>

                                {preview.missingKeys.length > 0 ? (
                                    <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                                        <p className="text-sm font-medium">Missing mappings</p>
                                        <div className="flex flex-wrap gap-2">
                                            {preview.missingKeys.map((key) => <Badge key={key} variant="outline">{key}</Badge>)}
                                        </div>
                                    </div>
                                ) : null}
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                <TabsContent value="variables">
                    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
                        <Card className="shadow-xs">
                            <CardHeader>
                                <CardTitle>Template variables</CardTitle>
                                <CardDescription>Define values that are unique to this SMS template, including trackable or expiring links.</CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-4">
                                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11rem]">
                                    <div className="grid gap-2">
                                        <Label htmlFor="sms-variable-label">Label</Label>
                                        <Input
                                            id="sms-variable-label"
                                            value={draftLabel}
                                            onChange={(event) => {
                                                const value = event.target.value;
                                                setDraftLabel(value);
                                                if (!draftKey.trim()) {
                                                    setDraftKey(normalizeSmsTemplateVariableKey(value));
                                                }
                                            }}
                                            placeholder="Statement link"
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="sms-variable-key">Key</Label>
                                        <Input
                                            id="sms-variable-key"
                                            value={draftKey}
                                            onChange={(event) => setDraftKey(normalizeSmsTemplateVariableKey(event.target.value))}
                                            placeholder="statement_link"
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label>Type</Label>
                                        <Select value={draftType} onValueChange={(value) => setDraftType(value as SmsTemplateVariableType)}>
                                            <SelectTrigger className="w-full">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="string">String</SelectItem>
                                                    <SelectItem value="url">URL</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3 md:flex-row md:items-end">
                                    <div className="grid flex-1 gap-2">
                                        <Label htmlFor="sms-variable-sample-value">Sample value</Label>
                                        <Input
                                            id="sms-variable-sample-value"
                                            value={draftSampleValue}
                                            onChange={(event) => setDraftSampleValue(event.target.value)}
                                            placeholder={draftType === 'url' ? 'https://example.com/statement' : '31 May 2026'}
                                        />
                                    </div>
                                    <Button type="button" onClick={handleAddVariable}>
                                        <HugeiconsIcon icon={AddToListIcon} data-icon="inline-start" />
                                        Add Variable
                                    </Button>
                                </div>

                                <div className="rounded-xl border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Label</TableHead>
                                                <TableHead>Placeholder</TableHead>
                                                <TableHead>Type</TableHead>
                                                <TableHead>Sample Value</TableHead>
                                                <TableHead className="w-20 text-right">Action</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {templateVariables.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                                                        No template variables yet.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                templateVariables.map((variable) => (
                                                    <TableRow key={variable.key}>
                                                        <TableCell className="font-medium text-foreground">{variable.label}</TableCell>
                                                        <TableCell className="font-mono text-xs text-muted-foreground">{`{{template.${variable.key}}}`}</TableCell>
                                                        <TableCell>
                                                            <Badge variant="outline">{variable.type === 'url' ? 'URL' : 'String'}</Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <Input
                                                                value={variable.sampleValue}
                                                                onChange={(event) => {
                                                                    const nextValue = event.target.value;
                                                                    setTemplateVariables((current) => current.map((entry) => (
                                                                        entry.key === variable.key ? { ...entry, sampleValue: nextValue } : entry
                                                                    )));
                                                                }}
                                                                placeholder={variable.type === 'url' ? 'https://example.com' : 'Variable value'}
                                                            />
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => setTemplateVariables((current) => current.filter((entry) => entry.key !== variable.key))}
                                                            >
                                                                Remove
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="shadow-xs">
                            <CardHeader>
                                <CardTitle>Customer variables</CardTitle>
                                <CardDescription>These shared placeholders are available inside the editor insert dropdown.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="rounded-xl border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Field</TableHead>
                                                <TableHead>Placeholder</TableHead>
                                                <TableHead>Sample</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {EMAIL_TEMPLATE_VARIABLES.map((field) => (
                                                <TableRow key={field.key}>
                                                    <TableCell className="font-medium text-foreground">{field.label}</TableCell>
                                                    <TableCell className="font-mono text-xs text-muted-foreground">{`{{${field.key}}}`}</TableCell>
                                                    <TableCell className="text-muted-foreground">{field.example}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}