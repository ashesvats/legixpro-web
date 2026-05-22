'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { EMAIL_TEMPLATE_VARIABLES } from '@/lib/email-templates/variables';
import {
    createDefaultWhatsAppPlaceholderMapping,
    extractWhatsAppPlaceholderTokens,
    renderWhatsAppTemplate,
    type WhatsAppLibraryTemplate,
} from '@/lib/whatsapp-templates/library';
import { WhatsAppPhoneMockup } from '@/components/whatsapp-templates/WhatsAppPhoneMockup';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

type WhatsAppTemplateViewClientProps = {
    template: WhatsAppLibraryTemplate;
};

export function WhatsAppTemplateViewClient({ template }: WhatsAppTemplateViewClientProps) {
    const [placeholderMapping, setPlaceholderMapping] = useState<Record<string, string>>(() =>
        createDefaultWhatsAppPlaceholderMapping(template),
    );

    const placeholderTokens = useMemo(
        () => extractWhatsAppPlaceholderTokens(template.body),
        [template.body],
    );

    const renderedPreview = useMemo(
        () => renderWhatsAppTemplate(template.body, placeholderMapping, template),
        [placeholderMapping, template],
    );

    const customerMappingOptions = useMemo(
        () => EMAIL_TEMPLATE_VARIABLES.map((entry) => ({
            value: entry.key,
            label: `${entry.label} (${entry.key})`,
        })),
        [],
    );

    const templateMappingOptions = useMemo(
        () => template.templateVariables.map((entry) => ({
            value: `template.${entry.key}`,
            label: `${entry.label} (template.${entry.key})`,
        })),
        [template.templateVariables],
    );

    return (
        <div className="flex flex-col gap-6">
            <Card className="overflow-hidden border-none bg-linear-to-br from-[#0b141a] via-[#111b21] to-[#1f7a64] text-white shadow-sm">
                <CardHeader className="gap-6 lg:flex-row lg:items-start lg:justify-between">
                    <div className="max-w-3xl space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary" className="border border-white/10 bg-white/12 text-white">
                                Read-only review
                            </Badge>
                            <Badge variant={template.status === 'Approved' ? 'secondary' : 'outline'} className="border-white/10 bg-white/12 text-white">
                                {template.status}
                            </Badge>
                            <Badge variant="outline" className="border-white/10 text-white/80">
                                {template.category}
                            </Badge>
                        </div>
                        <div className="space-y-2">
                            <CardTitle className="font-heading text-3xl font-medium text-white">{template.name}</CardTitle>
                            <CardDescription className="max-w-2xl text-sm leading-6 text-white/75">
                                {template.description}
                            </CardDescription>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <Button asChild variant="secondary">
                            <Link href="/whatsapp-templates">Back to Library</Link>
                        </Button>
                    </div>
                </CardHeader>
            </Card>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Last updated</CardTitle>
                        <CardDescription>{formatDistanceToNow(template.updatedAt, { addSuffix: true })}</CardDescription>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">{template.updatedBy}</CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Language</CardTitle>
                        <CardDescription>Current library locale</CardDescription>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">{template.language}</CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Placeholder slots</CardTitle>
                        <CardDescription>{placeholderTokens.length} detected in the template body</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                        {placeholderTokens.map((token) => (
                            <Badge key={token} variant="secondary">{`{{${token}}}`}</Badge>
                        ))}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Template variables</CardTitle>
                        <CardDescription>{template.templateVariables.length} channel-specific sample values</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                        {template.templateVariables.length === 0 ? (
                            <Badge variant="outline">No variables</Badge>
                        ) : (
                            template.templateVariables.map((entry) => <Badge key={entry.key} variant="outline">{entry.label}</Badge>)
                        )}
                    </CardContent>
                </Card>
            </div>

            <Tabs defaultValue="overview" className="gap-4">
                <TabsList variant="line" className="w-full justify-start rounded-none border-b bg-transparent p-0">
                    <TabsTrigger value="overview" className="max-w-fit rounded-none px-1 pb-3 pt-1">Overview</TabsTrigger>
                    <TabsTrigger value="preview" className="max-w-fit rounded-none px-1 pb-3 pt-1">Preview</TabsTrigger>
                    <TabsTrigger value="variables" className="max-w-fit rounded-none px-1 pb-3 pt-1">Variables</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="mt-0 grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(22rem,0.95fr)]">
                    <div className="space-y-6">
                        <Card className="shadow-xs">
                            <CardHeader>
                                <CardTitle>Template copy</CardTitle>
                                <CardDescription>The approved library content with numbered WhatsApp placeholders.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="rounded-2xl border bg-muted/20 px-4 py-3">
                                    <p className="whitespace-pre-wrap text-sm leading-7 text-foreground">{template.body}</p>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="shadow-xs">
                            <CardHeader>
                                <CardTitle>Resolved review notes</CardTitle>
                                <CardDescription>Default mappings use shared customer fields first, then template variables where needed.</CardDescription>
                            </CardHeader>
                            <CardContent className="flex flex-wrap gap-2">
                                {placeholderTokens.map((token) => (
                                    <Badge key={token} variant="outline">{`{{${token}}} -> ${placeholderMapping[token]}`}</Badge>
                                ))}
                            </CardContent>
                        </Card>
                    </div>

                    <Card className="shadow-xs">
                        <CardHeader>
                            <CardTitle>WhatsApp preview</CardTitle>
                            <CardDescription>A device-framed preview for a faster operational review pass.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <WhatsAppPhoneMockup
                                title="LedgixPro Bot"
                                subtitle={`${template.category} template`}
                                message={renderedPreview || 'No preview available.'}
                            />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="preview" className="mt-0 grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(22rem,0.9fr)]">
                    <Card className="shadow-xs">
                        <CardHeader>
                            <CardTitle>Placeholder mapping</CardTitle>
                            <CardDescription>Adjust sample mappings to inspect how the message reads without enabling template editing.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            {placeholderTokens.map((token) => (
                                <div key={token} className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center">
                                    <Label>{`{{${token}}}`}</Label>
                                    <Select
                                        value={placeholderMapping[token] ?? ''}
                                        onValueChange={(value) => {
                                            setPlaceholderMapping((current) => ({
                                                ...current,
                                                [token]: value,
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

                            <div className="rounded-2xl border bg-muted/20 px-4 py-3">
                                <p className="text-sm font-medium text-foreground">Rendered output</p>
                                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{renderedPreview}</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="shadow-xs">
                        <CardHeader>
                            <CardTitle>Message preview</CardTitle>
                            <CardDescription>Preview updates instantly as placeholder mappings change.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <WhatsAppPhoneMockup
                                title="LedgixPro Bot"
                                subtitle={`${template.language} • ${template.status}`}
                                message={renderedPreview || 'No preview available.'}
                            />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="variables" className="mt-0 grid gap-6 xl:grid-cols-2">
                    <Card className="shadow-xs">
                        <CardHeader>
                            <CardTitle>Customer variable catalog</CardTitle>
                            <CardDescription>Shared placeholders available across communication channels.</CardDescription>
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
                            <CardDescription>Channel-specific sample values attached to this template.</CardDescription>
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
                                        {template.templateVariables.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                                    No template variables for this template.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            template.templateVariables.map((entry) => (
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
                </TabsContent>
            </Tabs>
        </div>
    );
}