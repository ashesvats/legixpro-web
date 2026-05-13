"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
    Archive01Icon,
    ArrowDown01Icon,
    ArrowLeft01Icon,
    ArrowReloadHorizontalIcon,
    CheckmarkCircle01Icon,
    Copy01Icon,
    Download01Icon,
    FileExportIcon,
    FloppyDiskIcon,
    MoreHorizontalIcon,
    PencilEdit02Icon,
    PlayIcon,
} from "@hugeicons/core-free-icons";
import type { TemplateStatusView } from "@/app/actions/template_actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { statusLabelMap } from "./template-workbench.constants";
import type { VersionOption, VersionSlot } from "./template-workbench.types";

type TemplateWorkbenchHeaderProps = {
    templateName: string;
    templateLabels: string[];
    revisionQuery?: string;
    statusMessage: string;
    version: number;
    effectiveSelectedVersionSlot: VersionSlot;
    versionOptions: VersionOption[];
    activeVersionStatus: TemplateStatusView;
    workflowStatus: TemplateStatusView;
    isMutating: boolean;
    isEditing: boolean;
    errorCount: number;
    source: string;
    onVersionSlotChange: (slot: VersionSlot) => void;
    onRefreshPreview: () => void;
    onSaveDraft: () => void;
    onResetDraft: () => void;
    onSubmitForApproval: () => void;
    onApproveAndPublish: () => void;
    onDownloadPdf: () => void;
    onArchive: () => void;
};

export function TemplateWorkbenchHeader({
    templateName,
    templateLabels,
    revisionQuery,
    statusMessage,
    version,
    effectiveSelectedVersionSlot,
    versionOptions,
    activeVersionStatus,
    workflowStatus,
    isMutating,
    isEditing,
    errorCount,
    source,
    onVersionSlotChange,
    onRefreshPreview,
    onSaveDraft,
    onResetDraft,
    onSubmitForApproval,
    onApproveAndPublish,
    onDownloadPdf,
    onArchive,
}: TemplateWorkbenchHeaderProps) {
    return (
        <section className="flex shrink-0 items-start justify-between gap-4 border-b bg-background px-5 py-4">
            <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                    <h1 className="truncate text-2xl font-semibold tracking-normal">{templateName}</h1>
                    <Button variant="ghost" size="icon" aria-label="Rename template">
                        <HugeiconsIcon icon={PencilEdit02Icon} />
                    </Button>
                    <Select value={effectiveSelectedVersionSlot} onValueChange={(value) => onVersionSlotChange(value as VersionSlot)}>
                        <SelectTrigger className="h-9 w-32 bg-background text-xs">
                            <SelectValue placeholder="Select version" />
                        </SelectTrigger>
                        <SelectContent>
                            {versionOptions.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                    {option.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-emerald-500" />
                        {statusLabelMap[activeVersionStatus]}
                    </span>
                    <span>•</span>
                    <span>{statusMessage}</span>
                    {revisionQuery ? <Badge variant="outline">route v={revisionQuery}</Badge> : null}
                    <Badge variant="outline">v{version}</Badge>
                    {templateLabels.map((label) => (
                        <Badge key={label} variant="secondary">{label}</Badge>
                    ))}
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
                <Button variant="outline" size="sm" onClick={onRefreshPreview}>
                    <HugeiconsIcon icon={PlayIcon} data-icon="inline-start" />Preview
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm">
                            <HugeiconsIcon icon={MoreHorizontalIcon} data-icon="inline-start" />
                            Actions
                            <HugeiconsIcon icon={ArrowDown01Icon} data-icon="inline-end" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuGroup>
                            <DropdownMenuItem onSelect={onDownloadPdf} disabled={errorCount > 0}>
                                <HugeiconsIcon icon={Download01Icon} />Download PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => navigator.clipboard?.writeText(source)}>
                                <HugeiconsIcon icon={FileExportIcon} />Export DSL
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => navigator.clipboard?.writeText(source)}>
                                <HugeiconsIcon icon={Copy01Icon} />Duplicate Template
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onSubmitForApproval} disabled={workflowStatus !== "draft" || isMutating}>
                                <HugeiconsIcon icon={ArrowReloadHorizontalIcon} />Request Approval
                            </DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onSelect={onArchive}>
                                <HugeiconsIcon icon={Archive01Icon} />Archive
                            </DropdownMenuItem>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuSub>
                            <DropdownMenuSubTrigger>More Actions</DropdownMenuSubTrigger>
                            <DropdownMenuSubContent>
                                <DropdownMenuItem onSelect={onSaveDraft} disabled={isMutating || !isEditing || errorCount > 0}>
                                    <HugeiconsIcon icon={FloppyDiskIcon} />Save Draft
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={onResetDraft} disabled={!isEditing}>
                                    <HugeiconsIcon icon={ArrowLeft01Icon} />Reset Sample
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={onApproveAndPublish} disabled={workflowStatus !== "pending_approval" || isMutating}>
                                    <HugeiconsIcon icon={CheckmarkCircle01Icon} />Approve & Publish
                                </DropdownMenuItem>
                            </DropdownMenuSubContent>
                        </DropdownMenuSub>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </section>
    );
}
