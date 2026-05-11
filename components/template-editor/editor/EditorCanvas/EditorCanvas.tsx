'use client';

import { type FC, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useTemplateStore } from '../../stores/useTemplateStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { PageRenderer } from '../../renderer/PageRenderer';
import { ComponentRegistry } from '../../registry/ComponentRegistry';
import type { ComponentType } from '../../schemas/component.schema';

interface EditorCanvasProps {
    data?: Record<string, unknown>;
}

export const EditorCanvas: FC<EditorCanvasProps> = ({ data }) => {
    const template = useTemplateStore((s) => s.template);
    const addComponent = useTemplateStore((s) => s.addComponent);
    const selectedPageId = useEditorStore((s) => s.selectedPageId);
    const selectPage = useEditorStore((s) => s.selectPage);
    const selectedId = useEditorStore((s) => s.selectedComponentId);
    const hoveredId = useEditorStore((s) => s.hoveredComponentId);
    const selectComponent = useEditorStore((s) => s.selectComponent);
    const setHovered = useEditorStore((s) => s.setHoveredComponent);

    const containerRef = useRef<HTMLDivElement>(null);

    if (!template) return null;

    // Determine active page
    const activePage =
        template.pages.find((p) => p.id === selectedPageId) ?? template.pages[0];

    if (!activePage) {
        return (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
                No pages. Click &ldquo;+ New Page&rdquo; to get started.
            </div>
        );
    }

    // Handle drop from ComponentPalette
    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const componentType = e.dataTransfer.getData('componentType') as ComponentType;
        if (!componentType) return;
        const entry = ComponentRegistry.lookup(componentType);
        if (!entry) return;
        addComponent(activePage.id, {
            type: componentType,
            styles: entry.defaultStyles,
            props: entry.defaultProps as never,
        });
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
    };

    const handleCanvasClick = (e: React.MouseEvent) => {
        if (e.target === containerRef.current) {
            selectComponent(null);
        }
    };

    // Ruler ticks
    const rulerTicks = Array.from({ length: 8 }, (_, i) => (i + 1) * 100);

    return (
        <div className="flex-1 flex flex-col overflow-hidden bg-zinc-100">
            {/* Horizontal ruler */}
            <div className="flex items-end h-6 pl-[calc(50%-397px+40px)] border-b border-border bg-background/80 shrink-0 overflow-hidden select-none">
                <div className="relative flex" style={{ width: 794 - 80 }}>
                    {rulerTicks.map((tick) => (
                        <span
                            key={tick}
                            className="absolute text-[8px] text-muted-foreground/60 -translate-x-1/2 bottom-0"
                            style={{ left: tick - 40 }}
                        >
                            {tick}
                        </span>
                    ))}
                </div>
            </div>

            {/* Canvas scroll area */}
            <div
                ref={containerRef}
                className="flex-1 overflow-auto"
                onClick={handleCanvasClick}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
            >
                <div className="flex justify-center py-8 px-4">
                    {/* Vertical ruler on left */}
                    <div className="w-8 flex flex-col items-end select-none">
                        {Array.from({ length: 12 }, (_, i) => (
                            <span
                                key={i}
                                className="text-[8px] text-muted-foreground/60 leading-none"
                                style={{ height: 100, display: 'flex', alignItems: 'flex-start' }}
                            >
                                {i * 100}
                            </span>
                        ))}
                    </div>

                    {/* A4 Page */}
                    <div
                        className={cn(
                            'relative',
                            'shadow-[0_4px_24px_rgba(0,0,0,0.12)]'
                        )}
                    >
                        <PageRenderer
                            page={activePage}
                            selectedId={selectedId}
                            hoveredId={hoveredId}
                            onSelect={(id) => selectComponent(id)}
                            onHover={(id) => setHovered(id)}
                            data={data}
                            isPreview={false}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
