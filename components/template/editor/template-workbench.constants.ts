import {
    AiChat01Icon,
    AlertCircleIcon,
    Clock01Icon,
    ComponentIcon,
    CodeIcon,
    Image01Icon,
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
    { id: "variables", label: "Variables", icon: CodeIcon },
    // { id: "components", label: "Components", icon: ComponentIcon },
    { id: "assets", label: "Assets", icon: Image01Icon },
    { id: "errors", label: "Errors", icon: AlertCircleIcon },
    { id: "history", label: "History", icon: Clock01Icon },
    { id: "assistant", label: "AI Assistant", icon: AiChat01Icon },
    { id: "settings", label: "Settings", icon: Settings01Icon },
];

export const sidebarTabDescriptions: Record<Exclude<SidebarTabId, "template">, string> = {
    variables: "Inspect template globals together with validated master and transaction variables from the active preview snapshot.",
    components: "Manage reusable DSL blocks and custom building elements for your statement template.",
    errors: "Review parser, validation, and render issues before saving or requesting approval.",
    assets: "Browse and attach logos, signatures, and other media that are available to the templatecope.",
    history: "Track version timeline, reviews, and publishing events related to this template.",
    assistant: "Use AI-assisted drafting and transformation helpers for DSL authoring workflows.",
    settings: "Adjust template metadata, access controls, and editor behavior preferences.",
};
