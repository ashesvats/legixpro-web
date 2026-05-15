'use client';

import { HugeiconsIcon } from '@hugeicons/react';
import { AlertCircleIcon, CheckmarkCircle01Icon } from '@hugeicons/core-free-icons';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DatasetValidation, ValidationStatus } from '@/components/data-source-configuration/data-source-configuration.types';

function statusBadgeVariant(status: ValidationStatus) {
    if (status === 'valid') {
        return 'default' as const;
    }

    if (status === 'invalid') {
        return 'destructive' as const;
    }

    return 'outline' as const;
}

export function DatasetStatusBadge({ validation }: { validation: DatasetValidation }) {
    return (
        <Badge variant={statusBadgeVariant(validation.status)}>
            {validation.status === 'valid' ? <HugeiconsIcon icon={CheckmarkCircle01Icon} data-icon="inline-start" /> : null}
            {validation.status === 'invalid' ? <HugeiconsIcon icon={AlertCircleIcon} data-icon="inline-start" /> : null}
            {validation.status === 'valid' ? 'Valid' : validation.status === 'invalid' ? 'Needs attention' : 'Pending'}
        </Badge>
    );
}

export function HeaderBadges({ headers }: { headers: string[] }) {
    if (headers.length === 0) {
        return <p className="text-sm text-muted-foreground">Select and validate a sample CSV to detect headers.</p>;
    }

    return (
        <div className="flex flex-wrap gap-2">
            {headers.map((header) => (
                <Badge key={header} variant="outline">
                    {header}
                </Badge>
            ))}
        </div>
    );
}

export function SummaryCard({ title, rows, headers }: { title: string; rows: Array<[string, string]>; headers?: string[] }) {
    return (
        <Card className="rounded-lg" size="sm">
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                <div className="grid gap-3 text-sm">
                    {rows.map(([label, value]) => (
                        <div key={label} className="grid gap-1 sm:grid-cols-[160px_1fr]">
                            <span className="text-muted-foreground">{label}</span>
                            <span className="break-all font-medium text-foreground">{value}</span>
                        </div>
                    ))}
                </div>
                {headers ? <HeaderBadges headers={headers} /> : null}
            </CardContent>
        </Card>
    );
}
