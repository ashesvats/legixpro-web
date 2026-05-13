"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, Notification01Icon } from "@hugeicons/core-free-icons";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type TemplateWorkbenchTopBarProps = {
    templateName: string;
    mode: "edit" | "review";
    activeRole: string;
    displayName: string;
    initials: string;
    onModeChange: (mode: "edit" | "review") => void;
};

export function TemplateWorkbenchTopBar({
    templateName,
    mode,
    activeRole,
    displayName,
    initials,
    onModeChange,
}: TemplateWorkbenchTopBarProps) {
    return (
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b bg-background px-4">
            <div className="flex min-w-0 items-center gap-8">
                <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">LP</div>
                    <div className="flex min-w-0 flex-col leading-tight">
                        <span className="font-heading text-base font-semibold">LedgixPro</span>
                        <span className="truncate text-xs text-muted-foreground">Statement Generator</span>
                    </div>
                </Link>
                <Breadcrumb className="hidden min-w-0 md:block">
                    <BreadcrumbList>
                        <BreadcrumbItem>
                            <BreadcrumbLink asChild>
                                <Link href="/template">Templates</Link>
                            </BreadcrumbLink>
                        </BreadcrumbItem>
                        <BreadcrumbSeparator />
                        <BreadcrumbItem>Bank Statements</BreadcrumbItem>
                        <BreadcrumbSeparator />
                        <BreadcrumbItem>
                            <BreadcrumbPage>{templateName}</BreadcrumbPage>
                        </BreadcrumbItem>
                    </BreadcrumbList>
                </Breadcrumb>
            </div>
            <div className="flex shrink-0 items-center gap-3">
                <ToggleGroup
                    type="single"
                    value={mode}
                    onValueChange={(value) => {
                        if (!value) {
                            return;
                        }
                        onModeChange(value as "edit" | "review");
                    }}
                    variant="outline"
                    size="sm"
                    className="rounded-full bg-muted p-0.5"
                >
                    <ToggleGroupItem value="edit" className="rounded-full px-4">Edit Mode</ToggleGroupItem>
                    <ToggleGroupItem value="review" className="rounded-full px-4">Review Mode</ToggleGroupItem>
                </ToggleGroup>
                <button
                    type="button"
                    aria-label="Notifications"
                    className="relative inline-flex size-10 items-center justify-center rounded-full border bg-background text-muted-foreground hover:text-foreground"
                >
                    <HugeiconsIcon icon={Notification01Icon} />
                    <span className="absolute right-2 top-2 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">3</span>
                </button>
                <div className="flex items-center gap-3">
                    <Avatar size="lg">
                        <AvatarFallback>{initials}</AvatarFallback>
                    </Avatar>
                    <div className="hidden min-w-0 flex-col lg:flex">
                        <span className="max-w-38 truncate text-sm font-medium">{displayName}</span>
                        <span className="max-w-38 truncate text-xs text-muted-foreground">{activeRole}</span>
                    </div>
                    <HugeiconsIcon icon={ArrowDown01Icon} className="text-muted-foreground" />
                </div>
            </div>
        </header>
    );
}
