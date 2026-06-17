"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
    Archive01Icon,
    ArrowDown01Icon,
    ArrowLeft01Icon,
    ArrowReloadHorizontalIcon,
    CheckmarkBadge01Icon,
    CheckmarkCircle01Icon,
    Copy01Icon,
    Download01Icon,
    FileExportIcon,
    FloppyDiskIcon,
    MoreHorizontalIcon,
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
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { StatementEditorTabId, VersionOption, VersionSlot } from "./template-workbench.types";
import { useRouter } from "next/navigation";

type TemplateWorkbenchHeaderProps = {
    templateName: string;
    templateLabels: string[];
    revisionQuery?: string;
    version: number;
    statusMessage: string;
    effectiveSelectedVersionSlot: VersionSlot;
    versionOptions: VersionOption[];
    activeVersionStatus: TemplateStatusView;
    workflowStatus: TemplateStatusView;
    isMutating: boolean;
    isEditing: boolean;
    errorCount: number;
    source: string;
    activeTab: StatementEditorTabId;
    tabs: Array<{ id: StatementEditorTabId; label: string; icon: typeof PlayIcon }>;
    onTabChange: (tab: StatementEditorTabId) => void;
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
    statusMessage,
    effectiveSelectedVersionSlot,
    versionOptions,
    activeVersionStatus,
    workflowStatus,
    isMutating,
    isEditing,
    errorCount,
    source,
    activeTab,
    tabs,
    onTabChange,
    onVersionSlotChange,
    onRefreshPreview,
    onSaveDraft,
    onResetDraft,
    onSubmitForApproval,
    onApproveAndPublish,
    onDownloadPdf,
    onArchive,
}: TemplateWorkbenchHeaderProps) {
    const router = useRouter();

    return (
        <section className="shrink-0 border-b bg-background">
            <div className="flex items-start justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-start gap-3">
                    <Button
                        variant="outline"
                        size="icon"
                        className="mt-0.5 h-9 w-9 rounded-full"
                        onClick={() => {
                            router.back();
                        }}
                    >
                        <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" />
                    </Button>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">{templateName}</h1>
                            <Badge variant="secondary" className="h-6 rounded-full px-2.5 capitalize">
                                {activeVersionStatus.replace("_", " ")}
                            </Badge>
                            {workflowStatus === "published" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
                                    <HugeiconsIcon icon={CheckmarkBadge01Icon} className="size-3.5" />
                                    Live version
                                </span>
                            ) : null}
                        </div>
                        {templateLabels.length ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {templateLabels.slice(0, 4).map((label) => (
                                    <Badge key={label} variant="outline" className="rounded-full px-2 text-[11px]">
                                        {label}
                                    </Badge>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <div className="hidden text-right lg:block">
                        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Last saved</p>
                        <p className="mt-1 text-xs text-foreground">{statusMessage}</p>
                    </div>
                    <div className="hidden md:block">
                        <Select value={effectiveSelectedVersionSlot} onValueChange={(value) => onVersionSlotChange(value as VersionSlot)}>
                            <SelectTrigger className="h-9 min-w-40 rounded-full bg-background text-xs">
                                <SelectValue placeholder="Version" />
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
                    <Button variant="outline" size="sm" className="rounded-full px-3" onClick={onSaveDraft} disabled={isMutating || !isEditing || errorCount > 0}>
                        <HugeiconsIcon icon={FloppyDiskIcon} data-icon="inline-start" />
                        Save Draft
                    </Button>
                    <Button variant="outline" size="sm" className="rounded-full px-3" onClick={onResetDraft} disabled={!isEditing}>
                        <HugeiconsIcon icon={ArrowLeft01Icon} data-icon="inline-start" />
                        Reset Draft
                    </Button>
                    <Button variant="outline" size="sm" className="rounded-full px-3" onClick={onRefreshPreview}>
                        <HugeiconsIcon icon={PlayIcon} data-icon="inline-start" />
                        Refresh Preview
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="rounded-full px-3">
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
                                    <HugeiconsIcon icon={FileExportIcon} />Copy DSL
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
                                <DropdownMenuSubTrigger>Draft Actions</DropdownMenuSubTrigger>
                                <DropdownMenuSubContent>
                                    <DropdownMenuItem onSelect={onSaveDraft} disabled={isMutating || !isEditing || errorCount > 0}>
                                        <HugeiconsIcon icon={FloppyDiskIcon} />Save Draft
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={onResetDraft} disabled={!isEditing}>
                                        <HugeiconsIcon icon={ArrowLeft01Icon} />Reset Draft
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={onApproveAndPublish} disabled={workflowStatus !== "pending_approval" || isMutating}>
                                        <HugeiconsIcon icon={CheckmarkCircle01Icon} />Approve & Publish
                                    </DropdownMenuItem>
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>
                            <DropdownMenuItem onSelect={() => navigator.clipboard?.writeText(source)}>
                                <HugeiconsIcon icon={Copy01Icon} />Duplicate DSL
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            <div className="border-t px-5">
                <div className="flex items-center gap-3 overflow-x-auto py-0.5">
                    <TabsList variant="line" className="h-auto shrink-0 gap-1 border-b-0 bg-transparent p-0">
                        {tabs.map((tab) => (
                            <TabsTrigger
                                key={tab.id}
                                value={tab.id}
                                onClick={() => onTabChange(tab.id)}
                                data-state={activeTab === tab.id ? "active" : "inactive"}
                                className="h-10 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
                            >
                                <HugeiconsIcon icon={tab.icon} className="mr-1.5 size-4" />
                                {tab.label}
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    <div className="ml-auto shrink-0 md:hidden">
                        <Select value={effectiveSelectedVersionSlot} onValueChange={(value) => onVersionSlotChange(value as VersionSlot)}>
                            <SelectTrigger className="h-8 min-w-32 rounded-full bg-background text-xs">
                                <SelectValue placeholder="Version" />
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
                </div>
            </div>
        </section>
    );
}
