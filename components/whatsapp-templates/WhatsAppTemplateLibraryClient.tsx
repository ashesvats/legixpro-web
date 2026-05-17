'use client';

import { useMemo, useState } from 'react';
import { EMAIL_TEMPLATE_VARIABLES } from '@/lib/email-templates/variables';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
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

type WhatsAppTemplateVariableType = 'string' | 'url';

type WhatsAppTemplateVariable = {
    key: string;
    label: string;
    type: WhatsAppTemplateVariableType;
    value: string;
};

type WhatsAppLibraryTemplate = {
    id: string;
    name: string;
    category: 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';
    language: string;
    status: 'Approved' | 'Pending';
    body: string;
    templateVariables: WhatsAppTemplateVariable[];
};

const SAMPLE_CUSTOMER_VALUES: Record<string, string> = {
    'customer.uid': 'CUST-100245',
    'customer.firstName': 'Aarav',
    'customer.lastName': 'Sharma',
    'customer.fullName': 'Aarav Sharma',
    'customer.email': 'aarav@example.com',
    'customer.mobile': '+91 98765 43210',
    'customer.whatsapp': '+91 98765 43210',
};

const FACEBOOK_LIBRARY_TEMPLATES: WhatsAppLibraryTemplate[] = [
    {
        id: 'monthly_statement_ready',
        name: 'Monthly Statement Ready',
        category: 'UTILITY',
        language: 'en_US',
        status: 'Approved',
        body: 'Hi {{1}}, your monthly statement for account {{2}} is ready. Download it here: {{3}}',
        templateVariables: [
            {
                key: 'statement_link',
                label: 'Statement Link',
                type: 'url',
                value: 'https://ledgixpro.app/statements/may-2026',
            },
        ],
    },
    {
        id: 'payment_reminder',
        name: 'Payment Reminder',
        category: 'UTILITY',
        language: 'en_US',
        status: 'Approved',
        body: 'Hello {{1}}, your payment for {{2}} is pending. Pay before {{3}} using {{4}}',
        templateVariables: [
            {
                key: 'payment_link',
                label: 'Payment Link',
                type: 'url',
                value: 'https://pay.ledgixpro.app/invoice/INV-1002',
            },
            {
                key: 'due_date',
                label: 'Due Date',
                type: 'string',
                value: '31 May 2026',
            },
        ],
    },
    {
        id: 'delivery_update',
        name: 'Delivery Update',
        category: 'MARKETING',
        language: 'en_IN',
        status: 'Pending',
        body: 'Hi {{1}}, your latest delivery status is {{2}}. Track details here: {{3}}',
        templateVariables: [
            {
                key: 'delivery_status',
                label: 'Delivery Status',
                type: 'string',
                value: 'In transit',
            },
            {
                key: 'tracking_link',
                label: 'Tracking Link',
                type: 'url',
                value: 'https://track.ledgixpro.app/waybill/WB-32122',
            },
        ],
    },
];

function extractPlaceholderTokens(body: string): string[] {
    const tokens = new Set<string>();

    for (const match of body.matchAll(/{{\s*(\d+)\s*}}/g)) {
        if (match[1]) {
            tokens.add(match[1]);
        }
    }

    return [...tokens].sort((left, right) => Number(left) - Number(right));
}

function createDefaultPlaceholderMapping(template: WhatsAppLibraryTemplate): Record<string, string> {
    const tokens = extractPlaceholderTokens(template.body);
    const defaults = [
        'customer.fullName',
        'customer.uid',
        'customer.mobile',
        ...template.templateVariables.map((entry) => `template.${entry.key}`),
        'customer.email',
        'customer.whatsapp',
    ];

    return Object.fromEntries(
        tokens.map((token, index) => [token, defaults[index] ?? defaults[0] ?? 'customer.fullName']),
    );
}

function resolveMappedValue(path: string, template: WhatsAppLibraryTemplate): string {
    if (path.startsWith('customer.')) {
        return SAMPLE_CUSTOMER_VALUES[path] ?? '';
    }

    if (path.startsWith('template.')) {
        const key = path.slice('template.'.length);
        return template.templateVariables.find((entry) => entry.key === key)?.value ?? '';
    }

    return '';
}

function renderWhatsAppTemplate(
    body: string,
    mapping: Record<string, string>,
    template: WhatsAppLibraryTemplate,
): string {
    return body.replace(/{{\s*(\d+)\s*}}/g, (_match, token: string) => {
        const mappedPath = mapping[token];
        if (!mappedPath) {
            return '';
        }

        return resolveMappedValue(mappedPath, template);
    });
}

export function WhatsAppTemplateLibraryClient() {
    const [selectedTemplateId, setSelectedTemplateId] = useState(
        FACEBOOK_LIBRARY_TEMPLATES[0]?.id ?? '',
    );
    const [templateMappings, setTemplateMappings] = useState<Record<string, Record<string, string>>>(() =>
        Object.fromEntries(
            FACEBOOK_LIBRARY_TEMPLATES.map((template) => [
                template.id,
                createDefaultPlaceholderMapping(template),
            ]),
        ),
    );

    const selectedTemplate = useMemo(
        () => FACEBOOK_LIBRARY_TEMPLATES.find((template) => template.id === selectedTemplateId) ?? null,
        [selectedTemplateId],
    );

    const placeholderMapping = useMemo(() => {
        if (!selectedTemplate) {
            return {};
        }

        return templateMappings[selectedTemplate.id] ?? createDefaultPlaceholderMapping(selectedTemplate);
    }, [selectedTemplate, templateMappings]);

    const placeholderTokens = useMemo(
        () => selectedTemplate ? extractPlaceholderTokens(selectedTemplate.body) : [],
        [selectedTemplate],
    );

    const renderedPreview = useMemo(() => {
        if (!selectedTemplate) {
            return '';
        }

        return renderWhatsAppTemplate(selectedTemplate.body, placeholderMapping, selectedTemplate);
    }, [placeholderMapping, selectedTemplate]);

    const customerMappingOptions = useMemo(
        () => EMAIL_TEMPLATE_VARIABLES.map((entry) => ({
            value: entry.key,
            label: `${entry.label} (${entry.key})`,
        })),
        [],
    );

    const templateMappingOptions = useMemo(
        () => selectedTemplate
            ? selectedTemplate.templateVariables.map((entry) => ({
                value: `template.${entry.key}`,
                label: `${entry.label} (template.${entry.key})`,
            }))
            : [],
        [selectedTemplate],
    );

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <h1 className="font-heading text-3xl font-medium text-foreground">WhatsApp Templates</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Select a template from the Facebook library, map placeholders with customer fields,
                        and prepare channel-ready payloads.
                    </p>
                </div>
                <Badge variant="secondary">Dummy Facebook library data</Badge>
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <Card className="shadow-xs">
                    <CardHeader>
                        <CardTitle>Facebook template library</CardTitle>
                        <CardDescription>
                            Integration is not wired yet, so this list uses local dummy templates.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-xl border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Name</TableHead>
                                        <TableHead>Category</TableHead>
                                        <TableHead>Language</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="w-24 text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {FACEBOOK_LIBRARY_TEMPLATES.map((template) => {
                                        const active = template.id === selectedTemplateId;

                                        return (
                                            <TableRow key={template.id} data-state={active ? 'selected' : undefined}>
                                                <TableCell className="font-medium text-foreground">{template.name}</TableCell>
                                                <TableCell>{template.category}</TableCell>
                                                <TableCell>{template.language}</TableCell>
                                                <TableCell>
                                                    <Badge variant={template.status === 'Approved' ? 'secondary' : 'outline'}>
                                                        {template.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant={active ? 'secondary' : 'outline'}
                                                        onClick={() => setSelectedTemplateId(template.id)}
                                                    >
                                                        {active ? 'Selected' : 'Use'}
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                <Card className="shadow-xs">
                    <CardHeader>
                        <CardTitle>Placeholder mapping</CardTitle>
                        <CardDescription>
                            Map WhatsApp placeholders to customer-level fields and template-level variables.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        {selectedTemplate ? (
                            <>
                                <div className="rounded-2xl border bg-muted/20 p-4">
                                    <p className="text-sm font-medium text-foreground">Selected template body</p>
                                    <p className="mt-2 text-sm text-muted-foreground">{selectedTemplate.body}</p>
                                </div>

                                {placeholderTokens.map((token) => (
                                    <div key={token} className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center">
                                        <Label>{`{{${token}}}`}</Label>
                                        <Select
                                            value={placeholderMapping[token] ?? ''}
                                            onValueChange={(value) => {
                                                if (!selectedTemplate) {
                                                    return;
                                                }

                                                setTemplateMappings((current) => ({
                                                    ...current,
                                                    [selectedTemplate.id]: {
                                                        ...(current[selectedTemplate.id] ?? createDefaultPlaceholderMapping(selectedTemplate)),
                                                        [token]: value,
                                                    },
                                                }));
                                            }}
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Select mapping" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectLabel>Customer fields</SelectLabel>
                                                    {customerMappingOptions.map((option) => (
                                                        <SelectItem key={option.value} value={option.value}>
                                                            {option.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                                <SelectSeparator />
                                                <SelectGroup>
                                                    <SelectLabel>Template variables</SelectLabel>
                                                    {templateMappingOptions.length === 0 ? (
                                                        <SelectItem value="__no_template_variables" disabled>
                                                            No template variables
                                                        </SelectItem>
                                                    ) : (
                                                        templateMappingOptions.map((option) => (
                                                            <SelectItem key={option.value} value={option.value}>
                                                                {option.label}
                                                            </SelectItem>
                                                        ))
                                                    )}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                ))}
                            </>
                        ) : (
                            <p className="text-sm text-muted-foreground">Select a template from the library to start mapping.</p>
                        )}
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
                <Card className="shadow-xs">
                    <CardHeader>
                        <CardTitle>Customer-level fields</CardTitle>
                        <CardDescription>
                            Shared mapping contract from the email template module.
                        </CardDescription>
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

                <Card className="shadow-xs">
                    <CardHeader>
                        <CardTitle>Template-level variables</CardTitle>
                        <CardDescription>
                            These values are channel specific and attached to each template.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-xl border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Label</TableHead>
                                        <TableHead>Placeholder</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Sample value</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {!selectedTemplate || selectedTemplate.templateVariables.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                                No template-level variables for the selected template.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        selectedTemplate.templateVariables.map((entry) => (
                                            <TableRow key={entry.key}>
                                                <TableCell className="font-medium text-foreground">{entry.label}</TableCell>
                                                <TableCell className="font-mono text-xs text-muted-foreground">{`{{template.${entry.key}}}`}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{entry.type === 'url' ? 'URL' : 'String'}</Badge>
                                                </TableCell>
                                                <TableCell className="text-muted-foreground">{entry.value}</TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card className="shadow-xs">
                <CardHeader>
                    <CardTitle>Rendered WhatsApp preview</CardTitle>
                    <CardDescription>
                        Preview output after placeholder mapping with sample customer and template values.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="rounded-2xl border bg-card px-4 py-3">
                        <p className="whitespace-pre-wrap text-sm leading-6 text-foreground">{renderedPreview || 'No preview available.'}</p>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
