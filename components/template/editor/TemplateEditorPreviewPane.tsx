"use client";

import type { MutableRefObject } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { File01Icon, FullscreenIcon, MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DslAst, StatementData } from "./dsl/types";
import { AstRenderer } from "./renderer/AstRenderer";

type TemplateEditorPreviewPaneProps = {
    source: string;
    zoom: string;
    ast: DslAst;
    data: StatementData;
    previewRef: MutableRefObject<HTMLDivElement | null>;
    onZoomChange: (value: string) => void;
};

export function TemplateEditorPreviewPane({ source, zoom, ast, data, previewRef, onZoomChange }: TemplateEditorPreviewPaneProps) {
    return (
        <section className="flex min-h-0 flex-col overflow-hidden border-l bg-muted/20">
            <div className="flex h-12 shrink-0 items-center justify-between border-b bg-background px-4">
                <div>
                    <span className="text-sm font-semibold">Preview</span>
                    <p className="text-[11px] text-muted-foreground">Live statement output</p>
                </div>
                <div className="flex items-center gap-2">
                    <Select value={zoom} onValueChange={onZoomChange}>
                        <SelectTrigger className="h-8 w-24 rounded-full text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {["65", "75", "85", "100", "110"].map((value) => (
                                <SelectItem key={value} value={value}>
                                    {value}%
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Button variant="ghost" size="icon" className="rounded-full" aria-label="Fullscreen preview">
                        <HugeiconsIcon icon={FullscreenIcon} />
                    </Button>
                    <Button variant="ghost" size="icon" className="rounded-full" aria-label="Preview options">
                        <HugeiconsIcon icon={MoreHorizontalIcon} />
                    </Button>
                </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.08),_transparent_38%),linear-gradient(to_bottom,_rgba(248,250,252,0.98),_rgba(241,245,249,0.6))] p-6">
                {source.trim() ? (
                    <div style={{ transform: `scale(${Number(zoom) / 100})`, transformOrigin: "top center" }}>
                        <AstRenderer ast={ast} data={data} previewRef={previewRef} />
                    </div>
                ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted-foreground">
                        <div className="flex size-14 items-center justify-center rounded-lg border border-dashed bg-background">
                            <HugeiconsIcon icon={File01Icon} />
                        </div>
                        <div>
                            <p className="text-base font-semibold text-foreground">Preview will appear here</p>
                            <p className="mt-1 text-sm">Click Preview to generate statement preview.</p>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
