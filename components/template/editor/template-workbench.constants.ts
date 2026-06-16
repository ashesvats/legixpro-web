import {
    AiChat01Icon,
    AlertCircleIcon,
    Clock01Icon,
    ComponentIcon,
    Settings01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import type { TemplateStatusView } from "@/app/actions/template_actions";
import type { SidebarTabId } from "./template-workbench.types";

export const statusLabelMap: Record<TemplateStatusView, string> = {
    draft: "Draft",
    pending_approval: "Pending Approval",
    published: "Published",
    archived: "Archived",
};

export const sidebarTabItems: Array<{ id: SidebarTabId; label: string; icon: IconSvgElement }> = [
    { id: "template", label: "Template", icon: ComponentIcon },
    { id: "errors", label: "Errors", icon: AlertCircleIcon },
    { id: "history", label: "History", icon: Clock01Icon },
    { id: "assistant", label: "AI Assistant", icon: AiChat01Icon },
    { id: "settings", label: "Settings", icon: Settings01Icon },
];

export const sidebarTabDescriptions: Record<Exclude<SidebarTabId, "template">, string> = {
    components: "Manage reusable DSL blocks and custom building elements for your statement template.",
    errors: "Review parser, validation, and render issues before saving or requesting approval.",
    history: "Track version timeline, reviews, and publishing events related to this template.",
    assistant: "Use AI-assisted drafting and transformation helpers for DSL authoring workflows.",
    settings: "Configure PDF password, storage options, and PDF generation settings for this template.",
};
