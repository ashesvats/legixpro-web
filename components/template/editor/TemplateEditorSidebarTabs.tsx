"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { sidebarTabItems } from "./template-workbench.constants";
import type { SidebarTabId } from "./template-workbench.types";

type TemplateEditorSidebarTabsProps = {
    activeTab: SidebarTabId;
    collapsed: boolean;
    errorCount: number;
    onTabChange: (tab: SidebarTabId) => void;
    onToggleCollapsed: () => void;
};

export function TemplateEditorSidebarTabs({
    activeTab,
    collapsed,
    errorCount,
    onTabChange,
    onToggleCollapsed,
}: TemplateEditorSidebarTabsProps) {
    return (
        <aside className={cn("flex min-h-0 flex-col border-r bg-background transition-[width]", collapsed ? "w-16" : "w-56")}>
            <TabsList
                variant="line"
                className={cn("h-full w-full flex-col gap-1 rounded-none bg-transparent p-2", collapsed && "items-center")}
            >
                {sidebarTabItems.map((item) => (
                    <TabsTrigger
                        key={item.id}
                        value={item.id}
                        onClick={() => onTabChange(item.id)}
                        className={cn(
                            "h-auto min-h-11 justify-start gap-2 rounded-md px-2 py-2 text-xs",
                            collapsed && "w-11 justify-center px-1",
                            activeTab === item.id && "bg-primary/10 text-primary"
                        )}
                    >
                        <HugeiconsIcon icon={item.icon} />
                        {!collapsed ? <span className="truncate">{item.label}</span> : null}
                        {item.id === "errors" && errorCount ? (
                            <Badge variant="secondary" className="ml-auto h-5 px-1.5 text-[10px]">
                                {errorCount}
                            </Badge>
                        ) : null}
                    </TabsTrigger>
                ))}
            </TabsList>
            <div className="border-t p-2">
                <Button variant="ghost" size={collapsed ? "icon" : "sm"} onClick={onToggleCollapsed} className="w-full">
                    <HugeiconsIcon icon={collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon} data-icon="inline-start" />
                    {!collapsed ? "Collapse" : null}
                </Button>
            </div>
        </aside>
    );
}
