'use client';

import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import type { WhatsAppLibraryTemplate } from '@/lib/whatsapp-templates/library';
import { extractWhatsAppPlaceholderTokens } from '@/lib/whatsapp-templates/library';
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

type WhatsAppTemplateLibraryClientProps = {
    templates: WhatsAppLibraryTemplate[];
};

export function WhatsAppTemplateLibraryClient({ templates }: WhatsAppTemplateLibraryClientProps) {
    return (
        <div className="flex flex-col gap-6">
            <Card className="overflow-hidden border-none bg-linear-to-br from-emerald-950 via-emerald-900 to-teal-800 text-emerald-50 shadow-sm">
                <CardHeader className="gap-6 md:flex-row md:items-end md:justify-between">
                    <div className="max-w-3xl space-y-2">
                        <CardTitle className="font-heading text-3xl font-medium text-emerald-50">WhatsApp Templates</CardTitle>
                        <CardDescription className="text-sm leading-6 text-emerald-100/80">
                            Browse the mock Meta template library, open a single template review page, and validate placeholder mapping in a WhatsApp-style preview without exposing edit controls.
                        </CardDescription>
                    </div>
                    <Badge variant="secondary" className="border border-white/10 bg-white/12 text-emerald-50">
                        Dummy Facebook library data
                    </Badge>
                </CardHeader>
            </Card>

            <div className="rounded-xl border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Language</TableHead>
                            <TableHead>Placeholders</TableHead>
                            <TableHead>Updated</TableHead>
                            <TableHead>Updated By</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="w-32 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {templates.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={8} className="h-36 text-center text-muted-foreground">
                                    No WhatsApp templates are available yet.
                                </TableCell>
                            </TableRow>
                        ) : (
                            templates.map((template) => {
                                const placeholderCount = extractWhatsAppPlaceholderTokens(template.body).length;

                                return (
                                    <TableRow key={template.id}>
                                        <TableCell>
                                            <div className="space-y-1">
                                                <p className="font-medium text-foreground">{template.name}</p>
                                                <p className="max-w-sm text-sm text-muted-foreground">{template.description}</p>
                                            </div>
                                        </TableCell>
                                        <TableCell>{template.category}</TableCell>
                                        <TableCell>{template.language}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline">{placeholderCount} mapped slots</Badge>
                                        </TableCell>
                                        <TableCell className="text-muted-foreground">
                                            {formatDistanceToNow(template.updatedAt, { addSuffix: true })}
                                        </TableCell>
                                        <TableCell className="text-muted-foreground">{template.updatedBy}</TableCell>
                                        <TableCell>
                                            <Badge variant={template.status === 'Approved' ? 'secondary' : 'outline'}>
                                                {template.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex justify-end gap-2">
                                                <Button asChild size="sm">
                                                    <Link href={`/whatsapp-templates/${template.id}`}>View</Link>
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Separated review flow</CardTitle>
                        <CardDescription>Operators now open a dedicated template page instead of working from a single mixed list-and-detail screen.</CardDescription>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Read-only detail UX</CardTitle>
                        <CardDescription>The single template view is intentionally non-editable while WhatsApp authoring remains out of scope.</CardDescription>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Preview in context</CardTitle>
                        <CardDescription>Each template gets a WhatsApp frame preview so reviewers can validate how resolved content will actually read.</CardDescription>
                    </CardHeader>
                </Card>
            </div>
        </div>
    );
}
