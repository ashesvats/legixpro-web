'use client';

import { useState } from 'react';
import { useEmailTemplateCreateStore } from '@/stores/emailTemplateCreateStore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { EmailTemplateSelectCustomerDialog } from '@/components/email-templates/EmailTemplateSelectCustomerDialog';
import { AiViewIcon, UserGroupIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

type EmailTemplatePreviewProps = {
    isPreviewPending: boolean;
};

export function EmailTemplatePreview({
    isPreviewPending,
}: EmailTemplatePreviewProps) {
    const [customerDialogOpen, setCustomerDialogOpen] = useState(false);
    const preview = useEmailTemplateCreateStore((state) => state.preview);
    const selectedCustomer = useEmailTemplateCreateStore((state) => state.selectedCustomer);

    return (
        <Card className="shadow-xs">
            <CardHeader className="gap-4">
                <div className="flex flex-col gap-1">
                    <CardTitle>Preview</CardTitle>
                    <CardDescription>Render the current template with a selected customer record.</CardDescription>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-background text-muted-foreground">
                            <HugeiconsIcon icon={UserGroupIcon} />
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{selectedCustomer.fullName || selectedCustomer.uid}</p>
                            <p className="truncate text-xs text-muted-foreground">{selectedCustomer.email ?? selectedCustomer.mobile ?? selectedCustomer.uid}</p>
                        </div>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => setCustomerDialogOpen(true)}>
                        Select Customer
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                    <div className="flex flex-col gap-4 rounded-xl border bg-muted/20 p-4">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                            <HugeiconsIcon icon={AiViewIcon} />
                            Rendered output
                        </div>
                        <Separator />
                        <div className="flex flex-col gap-1">
                            <span className="text-xs uppercase text-muted-foreground">Subject</span>
                            <p className="text-sm font-medium text-foreground">{preview.subject || 'Render the preview to see the subject.'}</p>
                        </div>
                        <div className="flex flex-col gap-2">
                            <span className="text-xs uppercase text-muted-foreground">Detected variables</span>
                            <div className="flex flex-wrap gap-2">
                                {preview.variableKeys.length === 0 ? (
                                    <Badge variant="outline">No variables detected</Badge>
                                ) : (
                                    preview.variableKeys.map((key) => (
                                        <Badge key={key} variant="secondary">{key}</Badge>
                                    ))
                                )}
                            </div>
                        </div>
                        {isPreviewPending ? <p className="text-sm text-muted-foreground">Rendering preview...</p> : null}
                    </div>

                    <iframe
                        title="Email template preview"
                        srcDoc={preview.html}
                        className="min-h-160 w-full rounded-xl border bg-white"
                    />
                </div>

                <EmailTemplateSelectCustomerDialog open={customerDialogOpen} onOpenChange={setCustomerDialogOpen} />
            </CardContent>
        </Card>
    );
}
