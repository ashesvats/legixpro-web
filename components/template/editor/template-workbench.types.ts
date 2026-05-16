import type { TemplateStatusView } from "@/app/actions/template_actions";

export type VersionSlot = "current" | "next_draft";
export type SearchMode = "search" | "replace";

export type VersionOption = {
    value: VersionSlot;
    label: string;
    status: TemplateStatusView;
};

export type SidebarTabId = "template" | "variables" | "components" | "assets" | "data" | "errors" | "history" | "assistant" | "settings";
