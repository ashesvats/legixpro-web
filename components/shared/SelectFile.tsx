'use client';

import { useState, type ComponentProps, type ReactElement } from 'react';
import { useRouter } from 'next/navigation';
import { useFiles } from '@/hooks/useFiles';
import { cn } from '@/lib/utils';
import { normalizeFilePickerAccept, type FilePickerOptions } from '@/lib/files/file-browser-service';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type SelectFileProps = {
    buttonVariant?: ComponentProps<typeof Button>['variant'];
    className?: string;
    confirmLabel?: string;
    description?: string;
    disabled?: boolean;
    onOpenChange?: (open: boolean) => void;
    onSelect?: (files: ReturnType<typeof useFiles>['files']) => void | Promise<void>;
    onSelectionChange?: (files: ReturnType<typeof useFiles>['files']) => void | Promise<void>;
    onUploadComplete?: (uploadedIds: string[]) => void | Promise<void>;
    open?: boolean;
    pickerOptions?: FilePickerOptions;
    showTrigger?: boolean;
    title?: string;
    trigger?: ReactElement;
    triggerLabel?: string;
    uploadFolderId?: string;
};

function formatBytes(sizeBytes: number): string {
    if (sizeBytes < 1024) {
        return `${sizeBytes} B`;
    }

    const units = ['KB', 'MB', 'GB', 'TB'];
    let value = sizeBytes / 1024;
    let unitIndex = 0;

    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }

    return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function resolveBrowseLabel(pickerOptions?: FilePickerOptions): string {
    if (pickerOptions?.directory) {
        return 'Browse folder';
    }

    return pickerOptions?.multiple ? 'Browse files' : 'Browse file';
}

function resolveAcceptLabel(pickerOptions?: FilePickerOptions): string {
    const acceptValue = normalizeFilePickerAccept(pickerOptions?.accept);
    return acceptValue.length > 0 ? acceptValue : 'Any file type';
}

export function SelectFile({
    buttonVariant = 'outline',
    className,
    confirmLabel,
    description = 'Select files from your device and confirm the selection.',
    disabled = false,
    onOpenChange,
    onSelect,
    onSelectionChange,
    onUploadComplete,
    open,
    pickerOptions,
    showTrigger = true,
    title = 'Select file',
    trigger,
    triggerLabel = 'Select file',
    uploadFolderId,
}: SelectFileProps) {
    const router = useRouter();
    const [internalOpen, setInternalOpen] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const dialogOpen = open ?? internalOpen;
    const {
        clearFiles,
        error,
        files,
        hasSelection,
        isPicking,
        isUploading,
        openPicker,
        uploadFiles,
    } = useFiles({
        ...pickerOptions,
        uploadFolderId,
    });

    const setDialogOpen = (nextOpen: boolean) => {
        if (open === undefined) {
            setInternalOpen(nextOpen);
        }

        onOpenChange?.(nextOpen);
    };

    const handleBrowse = async () => {
        setActionError(null);
        const selectedFiles = await openPicker();
        if (selectedFiles.length > 0) {
            await onSelectionChange?.(selectedFiles);
        }
    };

    const handleConfirm = async () => {
        setActionError(null);

        try {
            if (uploadFolderId) {
                const result = await uploadFiles(uploadFolderId);
                if (!result.success) {
                    setActionError(result.error);
                    return;
                }

                await onUploadComplete?.(result.uploadedIds);
                router.refresh();
                setDialogOpen(false);
                return;
            }

            await onSelect?.(files);
            setDialogOpen(false);
        } catch (confirmError) {
            setActionError(confirmError instanceof Error ? confirmError.message : 'Unable to complete the file action.');
        }
    };

    const primaryActionLabel = confirmLabel ?? (uploadFolderId ? 'Upload selected files' : 'Use selection');
    const browseLabel = resolveBrowseLabel(pickerOptions);
    const summaryError = actionError ?? error;

    return (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            {showTrigger ? (
                trigger ? (
                    <DialogTrigger asChild>{trigger}</DialogTrigger>
                ) : (
                    <DialogTrigger asChild>
                        <Button variant={buttonVariant} disabled={disabled}>
                            {triggerLabel}
                        </Button>
                    </DialogTrigger>
                )
            ) : null}

            <DialogContent className={cn('sm:max-w-3xl', className)}>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>

                <div className="flex flex-col gap-4">
                    {summaryError ? (
                        <Alert variant="destructive">
                            <AlertTitle>File selection failed</AlertTitle>
                            <AlertDescription>{summaryError}</AlertDescription>
                        </Alert>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                        <Badge variant="secondary">{pickerOptions?.directory ? 'Folder mode' : 'File mode'}</Badge>
                        <Badge variant="secondary">{pickerOptions?.multiple || pickerOptions?.directory ? 'Multiple allowed' : 'Single selection'}</Badge>
                        <Badge variant="secondary">{resolveAcceptLabel(pickerOptions)}</Badge>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Selection</CardTitle>
                            <CardDescription>
                                {hasSelection ? `${files.length} item${files.length === 1 ? '' : 's'} selected.` : 'No files selected yet.'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <div className="flex flex-wrap gap-2">
                                <Button type="button" onClick={handleBrowse} disabled={disabled || isPicking || isUploading}>
                                    {isPicking ? 'Opening picker…' : browseLabel}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={clearFiles}
                                    disabled={!hasSelection || isPicking || isUploading}
                                >
                                    Clear selection
                                </Button>
                            </div>

                            {hasSelection ? (
                                <div className="max-h-72 overflow-auto rounded-md border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Name</TableHead>
                                                <TableHead>Relative path</TableHead>
                                                <TableHead>Type</TableHead>
                                                <TableHead className="text-right">Size</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {files.map((selectedFile) => (
                                                <TableRow key={`${selectedFile.relativePath ?? selectedFile.name}-${selectedFile.lastModified}`}>
                                                    <TableCell className="font-medium">{selectedFile.name}</TableCell>
                                                    <TableCell className="max-w-56 truncate text-muted-foreground">
                                                        {selectedFile.relativePath ?? '—'}
                                                    </TableCell>
                                                    <TableCell>{selectedFile.mimeType || selectedFile.extension || 'Unknown'}</TableCell>
                                                    <TableCell className="text-right">{formatBytes(selectedFile.sizeBytes)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    Use {browseLabel.toLowerCase()} to choose a file, multiple files, or an entire folder from your device.
                                </p>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={isPicking || isUploading}>
                        Cancel
                    </Button>
                    <Button type="button" onClick={handleConfirm} disabled={!hasSelection || isPicking || isUploading}>
                        {isUploading ? 'Uploading…' : primaryActionLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
