'use client';

import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DatasetStatusBadge } from '@/components/data-source-configuration/DataSourceShared';
import type { DatasetValidation, TemplateDataSourceConfiguration } from '@/components/data-source-configuration/data-source-configuration.types';

type KeyMappingStepProps = {
    config: TemplateDataSourceConfiguration;
    validation: DatasetValidation;
    readOnly: boolean;
    onChange: (config: TemplateDataSourceConfiguration) => void;
};

export function KeyMappingStep({ config, validation, readOnly, onChange }: KeyMappingStepProps) {
    const masterHeaders = config.sources.master.detectedHeaders;
    const transactionHeaders = config.sources.transaction.detectedHeaders;

    return (
        <Card className="rounded-lg" size="sm">
            <CardHeader className="border-b">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <CardTitle>Key Mapping</CardTitle>
                        <CardDescription>Connect the master dataset to transaction rows for statement generation.</CardDescription>
                    </div>
                    <DatasetStatusBadge validation={validation} />
                </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
                <div className="grid items-end gap-4 lg:grid-cols-[1fr_auto_1fr]">
                    <div className="flex flex-col gap-2">
                        <Label>Master Primary Key</Label>
                        <Select
                            value={config.keyMapping.masterPrimaryKey}
                            disabled={readOnly || masterHeaders.length === 0}
                            onValueChange={(value) => onChange({
                                ...config,
                                keyMapping: { ...config.keyMapping, masterPrimaryKey: value },
                            })}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select master key" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {masterHeaders.map((header) => (
                                        <SelectItem key={header} value={header}>{header}</SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex h-9 items-center justify-center text-muted-foreground">
                        <HugeiconsIcon icon={ArrowRight01Icon} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label>Transaction Foreign Key</Label>
                        <Select
                            value={config.keyMapping.transactionForeignKey}
                            disabled={readOnly || transactionHeaders.length === 0}
                            onValueChange={(value) => onChange({
                                ...config,
                                keyMapping: { ...config.keyMapping, transactionForeignKey: value },
                            })}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select transaction key" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {transactionHeaders.map((header) => (
                                        <SelectItem key={header} value={header}>{header}</SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                    <span className="font-medium">master.{config.keyMapping.masterPrimaryKey || 'primary_key'}</span>
                    <span className="px-2 text-muted-foreground">maps to</span>
                    <span className="font-medium">transaction.{config.keyMapping.transactionForeignKey || 'foreign_key'}</span>
                </div>
            </CardContent>
        </Card>
    );
}
