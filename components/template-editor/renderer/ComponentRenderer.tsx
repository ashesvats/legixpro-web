'use client';

import type { FC } from 'react';
import { ComponentRegistry } from '../registry/ComponentRegistry';
import type { TemplateComponent } from '../schemas/component.schema';
import type { VisibilityRule } from '../schemas/component.schema';
import type { GlobalVariableMap } from '../schemas/globalVariable.schema';

interface ComponentRendererProps {
    component: TemplateComponent;
    selectedId?: string | null;
    hoveredId?: string | null;
    onSelect?: (id: string) => void;
    onHover?: (id: string | null) => void;
    data?: Record<string, unknown>;
    globals?: GlobalVariableMap;
    isPreview?: boolean;
}

function evaluateVisibility(
    rule: VisibilityRule | undefined,
    data: Record<string, unknown> | undefined,
    globals: GlobalVariableMap | undefined
): boolean {
    if (!rule || rule.conditions.length === 0) return true;

    const context = { ...globals, ...data };

    const results = rule.conditions.map((cond) => {
        const fieldValue = context[cond.field];
        switch (cond.operator) {
            case 'equals': return fieldValue === cond.value;
            case 'not_equals': return fieldValue !== cond.value;
            case 'contains': return typeof fieldValue === 'string' && fieldValue.includes(String(cond.value ?? ''));
            case 'not_contains': return typeof fieldValue === 'string' && !fieldValue.includes(String(cond.value ?? ''));
            case 'is_empty': return fieldValue === undefined || fieldValue === null || fieldValue === '';
            case 'is_not_empty': return fieldValue !== undefined && fieldValue !== null && fieldValue !== '';
            case 'greater_than': return typeof fieldValue === 'number' && fieldValue > Number(cond.value);
            case 'less_than': return typeof fieldValue === 'number' && fieldValue < Number(cond.value);
            default: return true;
        }
    });

    return rule.logic === 'and' ? results.every(Boolean) : results.some(Boolean);
}

export const ComponentRenderer: FC<ComponentRendererProps> = ({
    component,
    selectedId,
    hoveredId,
    onSelect,
    onHover,
    data,
    globals,
    isPreview = false,
}) => {
    // Evaluate visibility
    const isVisible = evaluateVisibility(component.visibilityRule, data, globals);
    if (!isVisible) return null;

    const entry = ComponentRegistry.lookup(component.type);
    if (!entry) {
        return (
            <div className="text-xs text-destructive border border-destructive/30 rounded px-2 py-1">
                Unknown component: {component.type}
            </div>
        );
    }

    const Comp = entry.component;
    const isSelected = selectedId === component.id;
    const isHovered = hoveredId === component.id;

    // Render children recursively for container components
    const childrenElements =
        entry.canHaveChildren && component.children && component.children.length > 0
            ? component.children
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((child) => (
                    <ComponentRenderer
                        key={child.id}
                        component={child}
                        selectedId={selectedId}
                        hoveredId={hoveredId}
                        onSelect={onSelect}
                        onHover={onHover}
                        data={data}
                        globals={globals}
                        isPreview={isPreview}
                    />
                ))
            : undefined;

    return (
        <Comp
            component={component}
            isSelected={isSelected}
            isHovered={isHovered}
            onClick={onSelect}
            onMouseEnter={onHover}
            onMouseLeave={() => onHover?.(null)}
            data={data}
            isPreview={isPreview}
        >
            {childrenElements}
        </Comp>
    );
};
