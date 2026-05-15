'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Csv01Icon,
    File01Icon,
    Folder01Icon,
    Image01Icon,
    Pdf01Icon,
    Search01Icon,
    TextIcon,
    Time01Icon,
    Xls01Icon,
} from '@hugeicons/core-free-icons';
import { searchStorageFileSelectorItemsAction } from '@/app/actions/file_actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';
import type { StorageFileSelectorItem } from '@/lib/files/file-types';

export type StorageFileSelectorProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title?: string;
    description?: string;
    allowedExtensions?: string[];
    allowedMimeTypes?: string[];
    allowFolderSelection?: boolean;
    basePath?: string;
    recentOnly?: boolean;
    confirmLabel?: string;
    onSelect: (item: StorageFileSelectorItem) => void;
};

function formatBytes(bytes: number | null): string {
    if (!bytes) {
        return '-';
    }

    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex += 1;
    }

    return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDate(value: Date | string | null): string {
    if (!value) {
        return '-';
    }

    return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

function fileIcon(item: StorageFileSelectorItem) {
    if (item.type === 'FOLDER') {
        return Folder01Icon;
    }

    const extension = item.extension?.toLowerCase();
    const mimeType = item.mimeType?.toLowerCase() ?? '';
    if (extension === '.csv') {
        return Csv01Icon;
    }
    if (extension === '.xls' || extension === '.xlsx') {
        return Xls01Icon;
    }
    if (extension === '.pdf') {
        return Pdf01Icon;
    }
    if (mimeType.startsWith('image/')) {
        return Image01Icon;
    }
    if (mimeType.startsWith('text/') || extension === '.txt') {
        return TextIcon;
    }

    return File01Icon;
}

function canSelect(item: StorageFileSelectorItem, allowFolderSelection: boolean): boolean {
    return item.type === 'FILE' || allowFolderSelection;
}

export function StorageFileSelector({
    open,
    onOpenChange,
    title = 'Select Storage File',
    description = 'Choose a file from managed storage.',
    allowedExtensions,
    allowedMimeTypes,
    allowFolderSelection = false,
    basePath,
    recentOnly = false,
    confirmLabel = 'Select file',
    onSelect,
}: StorageFileSelectorProps) {
    const [query, setQuery] = useState('');
    const [showRecent, setShowRecent] = useState(recentOnly);
    const [items, setItems] = useState<StorageFileSelectorItem[]>([]);
    const [selectedItem, setSelectedItem] = useState<StorageFileSelectorItem | null>(null);
    const [isPending, startTransition] = useTransition();

    const filterSummary = useMemo(() => {
        const parts = [basePath ? `Base: ${basePath}` : null, allowedExtensions?.length ? allowedExtensions.join(', ') : null].filter(Boolean);
        return parts.length > 0 ? parts.join(' | ') : 'All managed files';
    }, [allowedExtensions, basePath]);

    const loadItems = useCallback(() => {
        startTransition(async () => {
            const response = await searchStorageFileSelectorItemsAction({
                query,
                basePath,
                allowedExtensions,
                allowedMimeTypes,
                allowFolderSelection,
                recentOnly: showRecent,
                limit: 75,
            });

            if (!response.success) {
                toast.error('Unable to load storage files', { description: response.error });
                return;
            }

            setItems(response.data.items);
            setSelectedItem((current) => response.data.items.find((item) => item.id === current?.id) ?? null);
        });
    }, [allowedExtensions, allowedMimeTypes, allowFolderSelection, basePath, query, showRecent]);

    useEffect(() => {
        if (!open) {
            return;
        }

        loadItems();
    }, [loadItems, open]);

    const handleConfirm = () => {
        if (!selectedItem) {
            toast.error('Select a file first');
            return;
        }

        onSelect(selectedItem);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-3xl p-0 sm:max-w-4xl">
                <DialogHeader className="border-b px-6 py-4">
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 px-6 py-4">
                    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                        <div className="relative">
                            <HugeiconsIcon icon={Search01Icon} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search by name or path"
                                className="pl-10"
                            />
                        </div>
                        <Toggle pressed={showRecent} onPressedChange={setShowRecent} variant="outline" aria-label="Show recent files">
                            <HugeiconsIcon icon={Time01Icon} data-icon="inline-start" />
                            Recent
                        </Toggle>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm text-muted-foreground">{filterSummary}</p>
                        <Badge variant="outline">{items.length} results</Badge>
                    </div>

                    <div className="max-h-115 overflow-auto rounded-md border">
                        {items.length > 0 ? (
                            <div className="divide-y">
                                {items.map((item) => {
                                    const selectable = canSelect(item, allowFolderSelection);
                                    const isSelected = selectedItem?.id === item.id;

                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            disabled={!selectable}
                                            onClick={() => setSelectedItem(item)}
                                            onDoubleClick={() => {
                                                if (selectable) {
                                                    onSelect(item);
                                                }
                                            }}
                                            className={cn(
                                                'grid w-full gap-3 px-4 py-3 text-left transition-colors md:grid-cols-[minmax(0,1fr)_110px_130px]',
                                                selectable ? 'hover:bg-muted/70' : 'cursor-not-allowed opacity-60',
                                                isSelected && 'bg-primary/10 hover:bg-primary/10',
                                            )}
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                                                    <HugeiconsIcon icon={fileIcon(item)} />
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-medium text-foreground">{item.name}</span>
                                                    <span className="block truncate text-xs text-muted-foreground">{item.path}</span>
                                                </span>
                                            </div>
                                            <span className="flex items-center text-xs text-muted-foreground">{item.type === 'FOLDER' ? 'Folder' : formatBytes(item.sizeBytes)}</span>
                                            <span className="flex items-center text-xs text-muted-foreground">{formatDate(item.updatedAt)}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="flex min-h-44 items-center justify-center px-4 text-center text-sm text-muted-foreground">
                                {isPending ? 'Loading storage files...' : 'No matching files found.'}
                            </div>
                        )}
                    </div>
                </div>

                <DialogFooter className="border-t px-6 py-4">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button type="button" onClick={handleConfirm} disabled={!selectedItem || isPending}>
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
