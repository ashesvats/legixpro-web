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
    PlayIcon,
} from "@hugeicons/core-free-icons";
import Link from "next/link";
import type { TemplateStatusView } from "@/app/actions/template_actions";
import { Button } from "@/components/ui/button";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { StatementEditorTabId, VersionOption, VersionSlot } from "./template-workbench.types";

type TemplateWorkbenchHeaderProps = {
    templateName: string;
    revisionQuery?: string;
    version: number;
    statusMessage: string;
    effectiveSelectedVersionSlot: VersionSlot;
    versionOptions: VersionOption[];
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
    statusMessage,
    effectiveSelectedVersionSlot,
    versionOptions,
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
    return (
        <section className="shrink-0 border-b bg-background">
            <header className="flex h-14 shrink-0 items-center gap-2 border-b">
                <div className="flex flex-1 items-center gap-2 px-3">
                    <SidebarTrigger />
                    <Separator
                        orientation="vertical"
                        className="mr-2 data-[orientation=vertical]:h-4"
                    />
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link href="/statement-template">Statement Templates</Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem>
                                <BreadcrumbPage className="line-clamp-1">{templateName}</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>
            </header>
            <div className="flex items-center justify-between gap-3 overflow-x-auto border-t px-5 py-2">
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
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="rounded-full px-3" disabled={isMutating || !isEditing}>
                                <HugeiconsIcon icon={FloppyDiskIcon} data-icon="inline-start" />
                                Save Draft
                                <HugeiconsIcon icon={ArrowDown01Icon} data-icon="inline-end" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onSelect={onSaveDraft} disabled={isMutating || !isEditing || errorCount > 0}>
                                <HugeiconsIcon icon={FloppyDiskIcon} />Save Draft
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={onResetDraft} disabled={!isEditing}>
                                <HugeiconsIcon icon={ArrowLeft01Icon} />Reset Draft
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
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
                                <DropdownMenuItem onSelect={onApproveAndPublish} disabled={workflowStatus !== "pending_approval" || isMutating}>
                                    <HugeiconsIcon icon={CheckmarkCircle01Icon} />Approve & Publish
                                </DropdownMenuItem>
                                <DropdownMenuItem variant="destructive" onSelect={onArchive}>
                                    <HugeiconsIcon icon={Archive01Icon} />Archive
                                </DropdownMenuItem>
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => navigator.clipboard?.writeText(source)}>
                                <HugeiconsIcon icon={Copy01Icon} />Duplicate DSL
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                <div className="shrink-0 md:hidden">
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
        </section>
    );
}
