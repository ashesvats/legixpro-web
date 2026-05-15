'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { HugeiconsIcon } from '@hugeicons/react';
import { FileValidationIcon, Settings02Icon } from '@hugeicons/core-free-icons';
import { previewFileHeadersAction } from '@/app/actions/file_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { CsvOptionsDialog } from '@/components/data-source-configuration/CsvOptionsDialog';
import { DatasetStatusBadge, HeaderBadges } from '@/components/data-source-configuration/DataSourceShared';
import {
    DATE_PATH_PATTERNS,
    resolvePathFromSegments,
    splitPathSegments,
    updateDatasetPathSegments,
} from '@/components/data-source-configuration/data-source-configuration.utils';
import type {
    CsvDatasetConfig,
    DatasetValidation,
    DatePathPattern,
    PathSegmentConfig,
} from '@/components/data-source-configuration/data-source-configuration.types';
import { openStorageFileSelector } from '@/stores/storageFileSelectorStore';
import type { StorageFileSelectorItem } from '@/lib/files/file-types';

type DatasetSourceStepProps = {
    dataset: CsvDatasetConfig;
    validation: DatasetValidation;
    readOnly: boolean;
    onChange: (next: CsvDatasetConfig) => void;
};

function normalizeSegment(segment: PathSegmentConfig): PathSegmentConfig {
    const pattern = segment.pattern ?? 'YYYY-MM-DD';
    return {
        ...segment,
        parameterName: segment.isDynamic ? pattern : '',
        pattern: segment.isDynamic ? pattern : undefined,
    };
}

export function DatasetSourceStep({ dataset, validation, readOnly, onChange }: DatasetSourceStepProps) {
    const [csvDialogOpen, setCsvDialogOpen] = useState(false);
    const [selectionError, setSelectionError] = useState<string | null>(null);
    const hasSelectedFile = dataset.sampleFilePath.trim().length > 0;
    const dynamicSegments = dataset.pathSegments.filter((segment) => segment.isDynamic);

    const handleSelectFile = async (selectedFile: StorageFileSelectorItem) => {
        setSelectionError(null);
        try {
            const preview = await previewFileHeadersAction({
                fileNodeId: selectedFile.id,
                delimiter: dataset.csv.delimiter,
                textQualifier: dataset.csv.textQualifier,
                escapeCharacter: dataset.csv.escapeCharacter,
            });

            if (!preview.success) {
                throw new Error(preview.error);
            }

            const sampleFilePath = selectedFile.path;
            const pathSegments = splitPathSegments(sampleFilePath);
            const nextDataset = updateDatasetPathSegments({
                ...dataset,
                sampleFileNodeId: selectedFile.id,
                sampleFileName: selectedFile.name,
                sampleFilePath,
                detectedHeaders: preview.data.headers,
            }, pathSegments);

            onChange({
                ...nextDataset,
                resolvedSamplePath: resolvePathFromSegments(pathSegments),
            });
            toast.success(`${selectedFile.name} selected`, {
                description: preview.data.headers.length > 0 ? `${preview.data.headers.length} CSV headers detected.` : 'No headers detected from the first row.',
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to read CSV headers from the selected file.';
            setSelectionError(message);
            toast.error('CSV selection failed', { description: message });
        }
    };

    const updateSegments = (pathSegments: PathSegmentConfig[]) => {
        onChange(updateDatasetPathSegments(dataset, pathSegments.map(normalizeSegment)));
    };

    const openSelector = () => {
        openStorageFileSelector({
            title: `Select ${dataset.label} CSV`,
            description: 'Choose a CSV file from managed storage so headers can be detected before making the path dynamic.',
            allowedExtensions: ['.csv'],
            allowedMimeTypes: ['text/csv'],
            allowFolderSelection: false,
            confirmLabel: 'Use selected CSV',
            onSelect: handleSelectFile,
        });
    };

    return (
        <Card className="rounded-lg" size="sm">
            <CardHeader className="border-b">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <CardTitle>{dataset.label}</CardTitle>
                        <CardDescription>Select a sample first. Date-like path segments are detected automatically.</CardDescription>
                    </div>
                    <DatasetStatusBadge validation={validation} />
                </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="flex flex-col gap-2">
                        <Label>Select CSV File</Label>
                        <div className="flex min-h-10 items-center rounded-md border bg-muted/30 px-3 text-sm">
                            {dataset.sampleFileName ? (
                                <span className="truncate font-medium text-foreground">{dataset.sampleFilePath || dataset.sampleFileName}</span>
                            ) : (
                                <span className="text-muted-foreground">No sample selected</span>
                            )}
                        </div>
                        {selectionError ? <p className="text-sm text-destructive">{selectionError}</p> : null}
                    </div>
                    <div className="flex items-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setCsvDialogOpen(true)} disabled={readOnly}>
                            <HugeiconsIcon icon={Settings02Icon} data-icon="inline-start" />
                            CSV Options
                        </Button>
                        <Button type="button" onClick={openSelector} disabled={readOnly}>
                            <HugeiconsIcon icon={FileValidationIcon} data-icon="inline-start" />
                            Select File
                        </Button>
                    </div>
                </div>

                {hasSelectedFile ? (
                    <div className="grid gap-3 rounded-lg border bg-muted/20 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-col gap-1">
                                <Label>File Path Builder</Label>
                                <p className="text-sm text-muted-foreground">Date-like segments are converted into dynamic placeholders. The resolved path uses the selected file&apos;s current values.</p>
                            </div>
                            <Badge variant="outline">{dataset.pathType === 'dynamic' ? 'Dynamic path' : 'Static path'}</Badge>
                        </div>

                        {dynamicSegments.length > 0 ? (
                            <div className="rounded-md border bg-background">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Current text</TableHead>
                                            <TableHead>Pattern</TableHead>
                                            <TableHead>Placeholder</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {dynamicSegments.map((segment) => (
                                            <TableRow key={segment.id}>
                                                <TableCell className="font-mono text-sm">{segment.currentValue}</TableCell>
                                                <TableCell className="min-w-48">
                                                    <Select
                                                        value={segment.pattern ?? 'YYYY-MM-DD'}
                                                        disabled={readOnly}
                                                        onValueChange={(value) => {
                                                            const pattern = value as DatePathPattern;
                                                            const nextSegments = dataset.pathSegments.map((item) => item.id === segment.id
                                                                ? { ...item, isDynamic: true, pattern, parameterName: pattern }
                                                                : item);
                                                            updateSegments(nextSegments);
                                                        }}
                                                    >
                                                        <SelectTrigger className="w-full">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {DATE_PATH_PATTERNS.map((pattern) => (
                                                                <SelectItem key={pattern.value} value={pattern.value}>{pattern.label}</SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </TableCell>
                                                <TableCell className="font-mono text-sm text-primary">{`{${segment.pattern ?? 'YYYY-MM-DD'}}`}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <div className="rounded-md border bg-background px-4 py-3 text-sm text-muted-foreground">
                                No date pattern was detected in this path. The path will be treated as static.
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label>Dynamic Path Template</Label>
                            <div className="flex min-h-10 items-center rounded-md border bg-background px-3 font-mono text-sm text-primary">
                                {dataset.pathTemplate || dataset.sampleFilePath}
                            </div>
                        </div>
                    </div>
                ) : null}

                <div className="grid gap-4">
                    <div className="flex flex-col gap-2">
                        <Label>Resolved Path</Label>
                        <div className="flex min-h-10 items-center rounded-md border bg-muted/40 px-3 font-mono text-sm text-primary">
                            {dataset.resolvedSamplePath || 'Select a sample file'}
                        </div>
                        <p className={cn('text-sm', validation.status === 'invalid' ? 'text-destructive' : 'text-muted-foreground')}>{validation.message}</p>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label>Detected Headers</Label>
                        <span className="text-xs text-muted-foreground">Delimiter: {dataset.csv.delimiter === '\t' ? 'Tab' : dataset.csv.delimiter}</span>
                    </div>
                    <HeaderBadges headers={dataset.detectedHeaders} />
                </div>

                <CsvOptionsDialog
                    open={csvDialogOpen}
                    value={dataset.csv}
                    onOpenChange={setCsvDialogOpen}
                    onSave={(csv) => onChange({ ...dataset, csv })}
                />
            </CardContent>
        </Card>
    );
}

