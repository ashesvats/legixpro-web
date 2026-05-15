'use client';

import { HugeiconsIcon } from '@hugeicons/react';
import { ApiIcon, File01Icon, FileValidationIcon } from '@hugeicons/core-free-icons';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { DataSourceType } from '@/components/data-source-configuration/data-source-configuration.types';

const sourceTypes: Array<{
    id: DataSourceType;
    title: string;
    description: string;
    icon: typeof FileValidationIcon;
    enabled: boolean;
}> = [
        { id: 'csv', title: 'CSV', description: 'Upload or select delimited files for master and transaction data.', icon: FileValidationIcon, enabled: true },
        { id: 'text', title: 'Text', description: 'Fixed-width or plain text sources can reuse the same dataset steps later.', icon: File01Icon, enabled: false },
        { id: 'api', title: 'API', description: 'HTTP data sources will plug into the same mapping flow in a future iteration.', icon: ApiIcon, enabled: false },
    ];

type SourceTypeStepProps = {
    value: DataSourceType;
    readOnly: boolean;
    onChange: (sourceType: DataSourceType) => void;
};

export function SourceTypeStep({ value, readOnly, onChange }: SourceTypeStepProps) {
    return (
        <div className="grid gap-4 lg:grid-cols-3">
            {sourceTypes.map((sourceType) => {
                const isSelected = sourceType.id === value;
                return (
                    <button
                        key={sourceType.id}
                        type="button"
                        disabled={readOnly || !sourceType.enabled}
                        onClick={() => onChange(sourceType.id)}
                        className={cn(
                            'flex min-h-48 flex-col justify-between rounded-lg border bg-background p-5 text-left transition-colors',
                            isSelected && 'border-primary bg-primary/10',
                            !isSelected && sourceType.enabled && 'hover:bg-muted/40',
                            !sourceType.enabled && 'cursor-not-allowed opacity-60',
                        )}
                    >
                        <span className="flex flex-col gap-4">
                            <span className="flex items-start justify-between gap-3">
                                <span className={cn(
                                    'flex size-11 items-center justify-center rounded-lg border bg-background text-muted-foreground',
                                    isSelected && 'border-primary text-primary',
                                )}>
                                    <HugeiconsIcon icon={sourceType.icon} />
                                </span>
                                <Badge variant={sourceType.enabled ? 'default' : 'outline'}>{sourceType.enabled ? 'Active' : 'Later'}</Badge>
                            </span>
                            <span className="flex flex-col gap-1">
                                <span className="text-base font-semibold text-foreground">{sourceType.title}</span>
                                <span className="text-sm leading-6 text-muted-foreground">{sourceType.description}</span>
                            </span>
                        </span>
                    </button>
                );
            })}

            <Card className="rounded-lg lg:col-span-3" size="sm">
                <CardHeader>
                    <CardTitle>Shared Dataset Flow</CardTitle>
                    <CardDescription>
                        Master data, transaction data, key mapping, and review stay consistent across source types. CSV is active now; text and API keep their place without changing the wizard shape later.
                    </CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                    Pick CSV to configure sample files, dynamic path segments, delimiter settings, and detected headers.
                </CardContent>
            </Card>
        </div>
    );
}
