import {
    AiChat01Icon,
    AlertCircleIcon,
    Clock01Icon,
    ComponentIcon,
    CodeIcon,
    Database01Icon,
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
    { id: "data", label: "Data Sources", icon: Database01Icon },
    { id: "errors", label: "Errors", icon: AlertCircleIcon },
    { id: "history", label: "History", icon: Clock01Icon },
    { id: "assistant", label: "AI Assistant", icon: AiChat01Icon },
    { id: "settings", label: "Settings", icon: Settings01Icon },
];

export const sidebarTabDescriptions: Record<Exclude<SidebarTabId, "template">, string> = {
    variables: "Inspect template globals together with validated master and transaction variables from the active preview snapshot.",
    components: "Manage reusable DSL blocks and custom building elements for your statement template.",
    assets: "Browse and attach logos, signatures, and other media that are available to the template.",
    data: "Configure and inspect data source contracts used to hydrate fields and tables.",
    errors: "Review parser and validation diagnostics grouped by severity and affected scope.",
    history: "Track version timeline, reviews, and publishing events related to this template.",
    assistant: "Use AI-assisted drafting and transformation helpers for DSL authoring workflows.",
    settings: "Adjust template metadata, access controls, and editor behavior preferences.",
};
