'use client';

import type { FC } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Add01Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    FloppyDiskIcon,
    Redo02Icon,
    Undo02Icon,
    ViewIcon,
} from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTemplateStore } from '../../stores/useTemplateStore';
import { useEditorStore } from '../../stores/useEditorStore';

interface EditorTopBarProps {
    onSave?: () => void;
    onPreview?: () => void;
}

const STATUS_COLORS: Record<string, string> = {
    draft: 'bg-amber-100 text-amber-700 border-amber-200',
    pending_approval: 'bg-blue-100 text-blue-700 border-blue-200',
    approved: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    published: 'bg-green-100 text-green-700 border-green-200',
    archived: 'bg-zinc-100 text-zinc-500 border-zinc-200',
};

const STATUS_LABELS: Record<string, string> = {
    draft: 'Draft',
    pending_approval: 'Pending Approval',
    approved: 'Approved',
    published: 'Published',
    archived: 'Archived',
};

export const EditorTopBar: FC<EditorTopBarProps> = ({ onSave, onPreview }) => {
    const template = useTemplateStore((s) => s.template);
    const addPage = useTemplateStore((s) => s.addPage);
    const isDirty = useTemplateStore((s) => s.isDirty);

    const canUndo = useEditorStore((s) => s.canUndo);
    const canRedo = useEditorStore((s) => s.canRedo);
    const mode = useEditorStore((s) => s.mode);
    const setMode = useEditorStore((s) => s.setMode);
    const selectedPageId = useEditorStore((s) => s.selectedPageId);

    if (!template) return null;

    const pages = template.pages;
    const currentPageIdx = pages.findIndex((p) => p.id === selectedPageId);
    const currentPage = currentPageIdx === -1 ? 0 : currentPageIdx;
    const statusColor = STATUS_COLORS[template.status] ?? STATUS_COLORS.draft;
    const statusLabel = STATUS_LABELS[template.status] ?? 'Draft';
    const selectPage = useEditorStore.getState().selectPage;

    return (
        <header className="flex items-center justify-between h-12 px-3 border-b border-border bg-background shrink-0 gap-2">
            <div className="flex items-center gap-2 min-w-0">
                <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={currentPage === 0}
                    onClick={() => {
                        const prev = pages[currentPage - 1];
                        if (prev) selectPage(prev.id);
                    }}
                    title="Previous page"
                >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
                </Button>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="min-w-27.5 justify-start text-xs">
                            Page {currentPage + 1} of {pages.length}
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-56">
                        <DropdownMenuLabel>Jump To Page</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {pages.map((page, idx) => (
                            <DropdownMenuItem
                                key={page.id}
                                onClick={() => selectPage(page.id)}
                                className="text-xs"
                            >
                                {page.name || `Page ${idx + 1}`}
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={addPage} className="text-xs">
                            <HugeiconsIcon icon={Add01Icon} size={14} />
                            New Page
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={currentPage >= pages.length - 1}
                    onClick={() => {
                        const next = pages[currentPage + 1];
                        if (next) selectPage(next.id);
                    }}
                    title="Next page"
                >
                    <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
                </Button>

                <Button variant="outline" size="sm" onClick={addPage} className="text-xs">
                    <HugeiconsIcon icon={Add01Icon} size={14} />
                    New Page
                </Button>
            </div>

            <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon-sm" disabled={!canUndo} title="Undo">
                    <HugeiconsIcon icon={Undo02Icon} size={16} />
                </Button>
                <Button variant="ghost" size="icon-sm" disabled={!canRedo} title="Redo">
                    <HugeiconsIcon icon={Redo02Icon} size={16} />
                </Button>

                <Separator orientation="vertical" className="h-6" />

                <ToggleGroup
                    type="single"
                    value={mode}
                    onValueChange={(value) => {
                        if (value === 'edit' || value === 'preview') {
                            setMode(value);
                            if (value === 'preview') onPreview?.();
                        }
                    }}
                    size="sm"
                    variant="outline"
                >
                    <ToggleGroupItem value="edit" className="text-xs">Edit</ToggleGroupItem>
                    <ToggleGroupItem value="preview" className="text-xs">Preview</ToggleGroupItem>
                </ToggleGroup>

                <Separator orientation="vertical" className="h-6" />

                <span className="text-xs text-muted-foreground mx-2">
                    Version: <span className="font-semibold text-foreground">{template.currentVersion}</span>
                </span>

                <Badge variant="outline" className={`text-[10px] font-medium ${statusColor}`}>
                    {statusLabel}
                </Badge>
            </div>

            <div className="flex items-center gap-2">
                <Button
                    size="sm"
                    onClick={onSave}
                    disabled={!isDirty}
                    className="min-w-15"
                >
                    <HugeiconsIcon icon={isDirty ? FloppyDiskIcon : ViewIcon} size={14} />
                    {isDirty ? 'Save' : 'Saved'}
                </Button>
            </div>
        </header>
    );
};
