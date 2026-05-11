'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import { ComponentRenderer } from './ComponentRenderer';
import type { TemplatePage } from '../schemas/template.schema';
import type { GlobalVariableMap } from '../schemas/globalVariable.schema';

// A4 dimensions at 96 DPI: 794 × 1123 px
const A4_WIDTH = 794;

interface PageRendererProps {
    page: TemplatePage;
    selectedId?: string | null;
    hoveredId?: string | null;
    onSelect?: (id: string) => void;
    onHover?: (id: string | null) => void;
    data?: Record<string, unknown>;
    globals?: GlobalVariableMap;
    isPreview?: boolean;
    scale?: number;
}

export const PageRenderer: FC<PageRendererProps> = ({
    page,
    selectedId,
    hoveredId,
    onSelect,
    onHover,
    data,
    globals,
    isPreview = false,
    scale = 1,
}) => {
    const { margins } = page;
    const sortedComponents = [...page.components].sort((a, b) => a.order - b.order);

    return (
        <div
            className={cn(
                'relative bg-white shadow-md overflow-hidden',
                !isPreview && 'ring-1 ring-border'
            )}
            style={{
                width: A4_WIDTH,
                minHeight: 1123,
                paddingTop: margins.top,
                paddingRight: margins.right,
                paddingBottom: margins.bottom,
                paddingLeft: margins.left,
                transform: scale !== 1 ? `scale(${scale})` : undefined,
                transformOrigin: scale !== 1 ? 'top left' : undefined,
            }}
        >
            <div className="flex flex-col gap-2">
                {sortedComponents.map((component) => (
                    <ComponentRenderer
                        key={component.id}
                        component={component}
                        selectedId={selectedId}
                        hoveredId={hoveredId}
                        onSelect={onSelect}
                        onHover={onHover}
                        data={data}
                        globals={globals}
                        isPreview={isPreview}
                    />
                ))}
                {sortedComponents.length === 0 && !isPreview && (
                    <div className="flex items-center justify-center h-32 border-2 border-dashed border-border/40 rounded text-muted-foreground/40 text-sm">
                        Drop components onto this page
                    </div>
                )}
            </div>
        </div>
    );
};
