import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import type { SmsTemplateViewData } from '@/app/actions/sms_template_actions';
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
import { EMAIL_TEMPLATE_VARIABLES } from '@/lib/email-templates/variables';

type SmsTemplateViewClientProps = {
    template: SmsTemplateViewData;
};

export function SmsTemplateViewClient({ template }: SmsTemplateViewClientProps) {
    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                    <h1 className="font-heading text-3xl font-medium text-foreground">{template.name}</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Review the current SMS message, variable mapping, and rendered output before routing it into delivery workflows.
                    </p>
                </div>
                <Button asChild>
                    <Link href={`/sms-templates/${template.id}/edit`}>Edit Template</Link>
                </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Last updated</CardTitle>
                        <CardDescription>{formatDistanceToNow(template.updatedAt, { addSuffix: true })}</CardDescription>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">{template.updatedBy}</CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Placeholders</CardTitle>
                        <CardDescription>{template.preview.variableKeys.length} detected in this template</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                        {template.preview.variableKeys.length === 0 ? (
                            <Badge variant="outline">No variables</Badge>
                        ) : (
                            template.preview.variableKeys.map((key) => <Badge key={key} variant="secondary">{key}</Badge>)
                        )}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Rendered links</CardTitle>
                        <CardDescription>{template.preview.detectedLinks.length} link values resolved in preview</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap gap-2">
                        {template.preview.detectedLinks.length === 0 ? (
                            <Badge variant="outline">No links</Badge>
                        ) : (
                            template.preview.detectedLinks.map((link) => <Badge key={link} variant="secondary">{link}</Badge>)
                        )}
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(22rem,0.9fr)]">
                <Card className="shadow-xs">
                    <CardHeader>
                        <CardTitle>SMS body</CardTitle>
                        <CardDescription>The authoring source with placeholder tokens.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-2xl border bg-muted/20 px-4 py-3">
                            <p className="whitespace-pre-wrap text-sm leading-6 text-foreground">{template.body}</p>
                        </div>
                    </CardContent>
                </Card>

                <Card className="shadow-xs">
                    <CardHeader>
                        <CardTitle>Rendered preview</CardTitle>
                        <CardDescription>Preview uses sample customer values and the stored template variable sample values.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="rounded-2xl border bg-card px-4 py-3">
                            <p className="whitespace-pre-wrap text-sm leading-6 text-foreground">{template.preview.body}</p>
                        </div>

                        {template.preview.missingKeys.length > 0 ? (
                            <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                                <p className="text-sm font-medium">Missing mappings</p>
                                <div className="flex flex-wrap gap-2">
                                    {template.preview.missingKeys.map((key) => <Badge key={key} variant="outline">{key}</Badge>)}
                                </div>
                            </div>
                        ) : null}
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
                <Card className="shadow-xs">
                    <CardHeader>
                        <CardTitle>Template variables</CardTitle>
                        <CardDescription>Template-scoped values that can be updated without changing the core SMS copy.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-xl border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Label</TableHead>
                                        <TableHead>Placeholder</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Sample Value</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {template.templateVariables.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                                No template variables defined.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        template.templateVariables.map((variable) => (
                                            <TableRow key={variable.key}>
                                                <TableCell className="font-medium text-foreground">{variable.label}</TableCell>
                                                <TableCell className="font-mono text-xs text-muted-foreground">{`{{template.${variable.key}}}`}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{variable.type === 'url' ? 'URL' : 'String'}</Badge>
                                                </TableCell>
                                                <TableCell className="text-muted-foreground">{variable.sampleValue || 'Not set'}</TableCell>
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
            </div>
        </div>
    );
}