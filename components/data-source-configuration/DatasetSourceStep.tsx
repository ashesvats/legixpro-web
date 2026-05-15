'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { HugeiconsIcon } from '@hugeicons/react';
import { FileValidationIcon, Settings02Icon } from '@hugeicons/core-free-icons';
import { previewFileHeadersAction } from '@/app/actions/file_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';
import { CsvOptionsDialog } from '@/components/data-source-configuration/CsvOptionsDialog';
import { DatasetStatusBadge, HeaderBadges } from '@/components/data-source-configuration/DataSourceShared';
import {
    resolvePathTemplate,
    splitPathSegments,
    updateDatasetPathSegments,
} from '@/components/data-source-configuration/data-source-configuration.utils';
import type {
    CsvDatasetConfig,
    DatasetValidation,
    DateFormat,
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

function normalizeSegment(segment: PathSegmentConfig, index: number): PathSegmentConfig {
    const parameterName = segment.parameterName.trim() || `segment_${index + 1}`;
    return {
        ...segment,
        parameterName: segment.isDynamic ? parameterName : '',
    };
}

export function DatasetSourceStep({ dataset, validation, readOnly, onChange }: DatasetSourceStepProps) {
    const [csvDialogOpen, setCsvDialogOpen] = useState(false);
    const [selectionError, setSelectionError] = useState<string | null>(null);
    const hasSelectedFile = dataset.sampleFilePath.trim().length > 0;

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
            const pathTemplate = sampleFilePath;

            onChange({
                ...dataset,
                sampleFileName: selectedFile.name,
                sampleFilePath,
                pathTemplate,
                pathType: 'static',
                pathSegments,
                resolvedSamplePath: resolvePathTemplate(pathTemplate, dataset.dateFormat),
                detectedHeaders: preview.data.headers,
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
                        <CardDescription>Select a sample first, then mark any path segment as dynamic.</CardDescription>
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
                                <p className="text-sm text-muted-foreground">Each field shows the current selected path value. Toggle a segment to replace it with a named parameter.</p>
                            </div>
                            <Badge variant="outline">{dataset.pathType === 'dynamic' ? 'Dynamic path' : 'Static path'}</Badge>
                        </div>

                        <div className="grid gap-3">
                            {dataset.pathSegments.map((segment, index) => (
                                <div key={segment.id} className="grid gap-3 rounded-md border bg-background p-3 lg:grid-cols-[minmax(180px,1fr)_auto_minmax(180px,1fr)]">
                                    <div className="grid gap-2">
                                        <Label htmlFor={`${dataset.id}-segment-${index}`}>Segment {index + 1}</Label>
                                        <Input
                                            id={`${dataset.id}-segment-${index}`}
                                            value={segment.currentValue}
                                            disabled={readOnly}
                                            onChange={(event) => {
                                                const nextSegments = dataset.pathSegments.map((item, itemIndex) => itemIndex === index ? { ...item, currentValue: event.target.value } : item);
                                                updateSegments(nextSegments);
                                            }}
                                        />
                                    </div>
                                    <div className="flex items-end pb-1">
                                        <Toggle
                                            pressed={segment.isDynamic}
                                            disabled={readOnly}
                                            variant="outline"
                                            onPressedChange={(checked) => {
                                                const nextSegments = dataset.pathSegments.map((item, itemIndex) => itemIndex === index ? { ...item, isDynamic: checked } : item);
                                                updateSegments(nextSegments);
                                            }}
                                        >
                                            Dynamic
                                        </Toggle>
                                    </div>
                                    <div className={cn('grid gap-2', !segment.isDynamic && 'opacity-50')}>
                                        <Label htmlFor={`${dataset.id}-parameter-${index}`}>Parameter name</Label>
                                        <Input
                                            id={`${dataset.id}-parameter-${index}`}
                                            value={segment.parameterName}
                                            disabled={readOnly || !segment.isDynamic}
                                            placeholder={`segment_${index + 1}`}
                                            onChange={(event) => {
                                                const nextSegments = dataset.pathSegments.map((item, itemIndex) => itemIndex === index ? { ...item, parameterName: event.target.value } : item);
                                                updateSegments(nextSegments);
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
                    <div className="flex flex-col gap-2">
                        <Label>Resolved Path</Label>
                        <div className="flex min-h-10 items-center rounded-md border bg-muted/40 px-3 font-mono text-sm text-primary">
                            {dataset.resolvedSamplePath || 'Select a sample file'}
                        </div>
                        <p className={cn('text-sm', validation.status === 'invalid' ? 'text-destructive' : 'text-muted-foreground')}>{validation.message}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label>Date Format</Label>
                        <Select
                            value={dataset.dateFormat}
                            disabled={readOnly}
                            onValueChange={(value) => {
                                const dateFormat = value as DateFormat;
                                onChange({
                                    ...dataset,
                                    dateFormat,
                                    resolvedSamplePath: resolvePathTemplate(dataset.pathTemplate, dateFormat),
                                });
                            }}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value="DD-MM-YY">DD-MM-YY</SelectItem>
                                    <SelectItem value="DD-MM-YYYY">DD-MM-YYYY</SelectItem>
                                    <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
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

