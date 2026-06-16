"use client";

import { useTemplateEditorStore } from "@/stores/templateEditorStore";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    LayoutTable01Icon,
    CodeIcon,
    Settings01Icon,
    AlertCircleIcon,
    Image01Icon,
    TextIcon,
    QrCodeIcon,
    InsertRowIcon,
    InsertColumnIcon,
    FileAddIcon,
    Cancel01Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";

// Mapping of tag types to icons for visual clarity
const componentIconMap: Record<string, any> = {
    Page: FileAddIcon,
    Header: InsertRowIcon,
    Footer: InsertRowIcon,
    Section: LayoutTable01Icon,
    Row: InsertRowIcon,
    Column: InsertColumnIcon,
    Grid: LayoutTable01Icon,
    Divider: TextIcon,
    Text: TextIcon,
    Image: Image01Icon,
    QR: QrCodeIcon,
    Field: CodeIcon,
    SummaryItem: CodeIcon,
    Table: LayoutTable01Icon,
    If: CodeIcon,
    Each: CodeIcon,
};

import type { DslNode } from "../dsl/types";

type ComponentInspectorProps = {
    onUpdateAttributes: (node: DslNode, newAttrs: Record<string, string | true>) => void;
    onClose: () => void;
};

export function ComponentInspector({ onUpdateAttributes, onClose }: ComponentInspectorProps) {
    const { selectedNode, setSelectedNode, isEditing } = useTemplateEditorStore();

    if (!isEditing) {
        return null;
    }

    const handleClearSelection = () => {
        setSelectedNode(null);
    };

    const handleSave = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!selectedNode) return;

        const formData = new FormData(e.currentTarget);
        const newAttrs: Record<string, string | true> = {};

        for (const [key, value] of formData.entries()) {
            if (value === "true") {
                newAttrs[key] = true;
            } else if (typeof value === "string" && value.trim() !== "") {
                newAttrs[key] = value;
            }
        }

        onUpdateAttributes(selectedNode, newAttrs);
    };

    return (
        <aside className="flex h-full flex-col border-l bg-background text-foreground w-[320px] shrink-0 overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="flex h-12 shrink-0 items-center justify-between border-b px-4 bg-muted/20">
                <div className="flex items-center gap-2">
                    <HugeiconsIcon icon={Settings01Icon} className="size-4 text-primary" />
                    <span className="text-sm font-semibold tracking-tight">Properties</span>
                </div>
                <div className="flex items-center gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={onClose}
                        aria-label="Close Properties Inspector"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
                    </Button>
                </div>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {selectedNode ? (
                    <>
                        {/* Selected Component Header Block */}
                        <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                            <div className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                                <HugeiconsIcon icon={componentIconMap[selectedNode.type] ?? CodeIcon} className="size-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <h3 className="text-sm font-semibold leading-tight text-primary">
                                    &lt;{selectedNode.type}&gt;
                                </h3>
                                <p className="mt-1 text-[10px] text-muted-foreground font-mono">
                                    Offset: {selectedNode.loc.offset} | Ln {selectedNode.loc.line}, Col {selectedNode.loc.column}
                                </p>
                            </div>
                        </div>

                        {/* Interactive Attribute Fields Form Mock */}
                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="border-b pb-1">
                                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Attributes</span>
                            </div>

                            {/* Dynamically render fields based on tag type */}
                            {selectedNode.type === "Page" && (
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">ID</label>
                                        <Input name="id" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.id as string || ""} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Size</label>
                                        <Input name="size" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.size as string || "A4"} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Margin</label>
                                        <Input name="margin" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.margin as string || "20mm"} />
                                    </div>
                                </div>
                            )}

                            {selectedNode.type === "Table" && (
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Data Source</label>
                                        <Input name="source" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.source as string || "transactions"} />
                                    </div>
                                </div>
                            )}

                            {selectedNode.type === "Column" && (
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Header Text</label>
                                        <Input name="header" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.header as string || ""} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Field Path</label>
                                        <Input name="path" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.path as string || ""} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Width</label>
                                        <Input name="width" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.width as string || ""} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Alignment</label>
                                        <Input name="align" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.align as string || "left"} />
                                    </div>
                                </div>
                            )}

                            {(selectedNode.type === "Field" || selectedNode.type === "SummaryItem") && (
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Label</label>
                                        <Input name="label" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.label as string || ""} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Value Path</label>
                                        <Input name="path" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.path as string || ""} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Format</label>
                                        <Input name="format" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.format as string || ""} />
                                    </div>
                                </div>
                            )}

                            {selectedNode.type === "QR" && (
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">QR Code Value</label>
                                        <Input name="value" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.value as string || ""} />
                                    </div>
                                </div>
                            )}

                            {selectedNode.type === "Image" && (
                                <div className="space-y-3">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Image Src</label>
                                        <Input name="src" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.src as string || ""} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Alt Text</label>
                                        <Input name="alt" className="h-8 text-xs bg-background" defaultValue={selectedNode.attrs.alt as string || ""} />
                                    </div>
                                </div>
                            )}

                            {/* Fallback for other nodes with generic attributes list */}
                            {!["Page", "Table", "Column", "Field", "SummaryItem", "QR", "Image"].includes(selectedNode.type) && (
                                <div className="space-y-3">
                                    {Object.keys(selectedNode.attrs).length > 0 ? (
                                        Object.entries(selectedNode.attrs).map(([key, val]) => (
                                            <div key={key} className="space-y-1">
                                                <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{key}</label>
                                                <Input name={key} className="h-8 text-xs bg-background" defaultValue={typeof val === "string" ? val : "true"} />
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-xs text-muted-foreground italic">No configurable attributes for this element.</p>
                                    )}
                                </div>
                            )}

                            <div className="pt-4 border-t flex gap-2">
                                <Button type="submit" size="sm" className="flex-1 text-xs h-8">
                                    Save Changes
                                </Button>
                                <Button type="button" size="sm" variant="outline" className="text-xs h-8" onClick={handleClearSelection}>
                                    Clear Selection
                                </Button>
                            </div>
                        </form>

                        <div className="rounded-md bg-muted/40 p-3 text-[10px] leading-relaxed text-muted-foreground border">
                            <span className="font-semibold text-foreground flex items-center gap-1.5 mb-1">
                                <HugeiconsIcon icon={AlertCircleIcon} className="size-3 text-primary" />
                                Interactive Attribute Editing
                            </span>
                            Clicking 'Save Changes' will be wired up to write modified attributes directly back into your DSL source code in the next phase.
                        </div>
                    </>
                ) : (
                    /* Centered Empty State Placeholder */
                    <div className="flex h-[200px] flex-col items-center justify-center text-center p-4">
                        <div className="flex size-12 items-center justify-center rounded-full bg-muted/40 text-muted-foreground mb-3 border">
                            <HugeiconsIcon icon={Settings01Icon} className="size-5" />
                        </div>
                        <p className="text-xs font-semibold text-foreground">No element selected</p>
                        <p className="mt-1 text-[10px] text-muted-foreground max-w-[200px]">
                            Click any component in the preview canvas to inspect and edit its attributes.
                        </p>
                    </div>
                )}
            </div>
        </aside>
    );
}
