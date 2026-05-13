"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { ComponentIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";

type TemplateSidebarTabPanelProps = {
    title: string;
    description: string;
};

export function TemplateSidebarTabPanel({ title, description }: TemplateSidebarTabPanelProps) {
    return (
        <section className="flex h-full flex-col items-center justify-center gap-4 bg-muted/20 p-10 text-center">
            <div className="flex size-14 items-center justify-center rounded-xl border border-dashed bg-background">
                <HugeiconsIcon icon={ComponentIcon} />
            </div>
            <div className="max-w-xl space-y-2">
                <h2 className="text-xl font-semibold text-foreground">{title}</h2>
                <p className="text-sm text-muted-foreground">{description}</p>
            </div>
            <Button variant="outline" size="sm">This panel is ready for dedicated implementation</Button>
        </section>
    );
}
