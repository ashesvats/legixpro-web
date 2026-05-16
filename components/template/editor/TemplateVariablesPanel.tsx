"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { CodeIcon, Database01Icon } from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TemplateVariableSection } from "./template-workbench.variables";

type TemplateVariablesPanelProps = {
    sections: TemplateVariableSection[];
    isEditing: boolean;
    onInsertVariable: (value: string) => void;
};

export function TemplateVariablesPanel({ sections, isEditing, onInsertVariable }: TemplateVariablesPanelProps) {
    return (
        <section className="flex h-full flex-col overflow-hidden bg-muted/20">
            <div className="border-b bg-background px-6 py-5">
                <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <HugeiconsIcon icon={CodeIcon} />
                    Variables Catalog
                </div>
                <h2 className="mt-2 text-xl font-semibold text-foreground">Template And Data Source Variables</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    Template variables come from the Globals block. Master and transaction entries come from the validated preview snapshot generated from the active data source configuration.
                </p>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
                <div className="grid gap-6 xl:grid-cols-3">
                    {sections.map((section) => (
                        <div key={section.id} className="flex min-h-0 flex-col rounded-2xl border bg-background shadow-xs">
                            <div className="border-b px-4 py-4">
                                <div className="flex items-center gap-2">
                                    <HugeiconsIcon icon={section.id === "template" ? CodeIcon : Database01Icon} />
                                    <h3 className="text-sm font-semibold text-foreground">{section.label}</h3>
                                    <Badge variant="secondary" className="ml-auto">{section.items.length}</Badge>
                                </div>
                                <p className="mt-2 text-xs leading-5 text-muted-foreground">{section.description}</p>
                            </div>

                            <div className="flex-1 space-y-3 p-4">
                                {section.items.length === 0 ? (
                                    <div className="rounded-xl border border-dashed bg-muted/30 px-4 py-6 text-sm text-muted-foreground">
                                        {section.emptyMessage}
                                    </div>
                                ) : (
                                    section.items.map((item) => (
                                        <div key={item.id} className="rounded-xl border bg-card p-3">
                                            <div className="flex items-start gap-3">
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <p className="truncate text-sm font-medium text-foreground">{item.label}</p>
                                                        <Badge variant="outline">{item.type}</Badge>
                                                    </div>
                                                    <p className="mt-2 break-all rounded-md bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">
                                                        {item.path}
                                                    </p>
                                                    {item.detail ? (
                                                        <p className="mt-2 text-xs text-muted-foreground">{item.detail}</p>
                                                    ) : null}
                                                </div>
                                                <Button size="xs" variant="outline" onClick={() => onInsertVariable(item.insertText)} disabled={!isEditing}>
                                                    Insert
                                                </Button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}