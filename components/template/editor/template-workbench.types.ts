import type { TemplateStatusView } from "@/app/actions/template_actions";
import type { StatementTemplateDefinition } from "./statement-template-definition";

export type VersionSlot = "current" | "next_draft";
export type SearchMode = "search" | "replace";

export type VersionOption = {
    value: VersionSlot;
    label: string;
    status: TemplateStatusView;
};

export type StatementEditorTabId =
    | "layout"
    | "dataContract"
    | "audience"
    | "runtime"
    | "workflow"
    | "validation";

export type EditorCatalogOption = {
    id: string;
    name: string;
    description: string | null;
    countLabel?: string;
    summary?: string;
};

export type StatementTemplateEditorCatalogs = {
    customerFilters: EditorCatalogOption[];
    transactionFilters: EditorCatalogOption[];
    emailTemplates: EditorCatalogOption[];
    smsTemplates: EditorCatalogOption[];
    whatsappTemplates: EditorCatalogOption[];
};

export type StatementTemplateEditorInit = {
    definition: StatementTemplateDefinition;
    status: TemplateStatusView;
    version: number;
};
