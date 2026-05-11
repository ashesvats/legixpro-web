'use client';

import type { FC } from 'react';
import { PageRenderer } from './PageRenderer';
import type { Template } from '../schemas/template.schema';
import type { GlobalVariableMap } from '../schemas/globalVariable.schema';

interface TemplateRendererProps {
    template: Template;
    data?: Record<string, unknown>;
    /** Override global variable values for runtime rendering */
    globalValues?: GlobalVariableMap;
    isPreview?: boolean;
    scale?: number;
    /** If provided, only render this page (0-indexed) */
    pageIndex?: number;
    selectedId?: string | null;
    hoveredId?: string | null;
    onSelect?: (id: string) => void;
    onHover?: (id: string | null) => void;
}

export const TemplateRenderer: FC<TemplateRendererProps> = ({
    template,
    data,
    globalValues,
    isPreview = false,
    scale = 1,
    pageIndex,
    selectedId,
    hoveredId,
    onSelect,
    onHover,
}) => {
    // Merge template global variable defaults with runtime overrides
    const globals: GlobalVariableMap = {};
    for (const variable of template.globalVariables) {
        if (variable.defaultValue !== undefined) {
            globals[variable.key] = variable.defaultValue;
        }
    }
    if (globalValues) {
        Object.assign(globals, globalValues);
    }

    const pages =
        pageIndex !== undefined
            ? [template.pages[pageIndex]].filter(Boolean)
            : [...template.pages].sort((a, b) => a.order - b.order);

    return (
        <div className="flex flex-col gap-6">
            {pages.map((page) => (
                <PageRenderer
                    key={page.id}
                    page={page}
                    selectedId={selectedId}
                    hoveredId={hoveredId}
                    onSelect={onSelect}
                    onHover={onHover}
                    data={data}
                    globals={globals}
                    isPreview={isPreview}
                    scale={scale}
                />
            ))}
        </div>
    );
};
