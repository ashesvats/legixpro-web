'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { SectionProps } from '../../schemas/component.schema';

export const SectionComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    data,
    isPreview,
    children,
}) => {
    const props = component.props as SectionProps;

    return (
        <div
            className={cn(
                'w-full',
                props.bordered && 'border border-border rounded',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            style={{ padding: props.padding ?? '8px' }}
            onClick={(e) => { e.stopPropagation(); onClick?.(component.id); }}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {props.label && (
                <div
                    className="text-xs font-semibold uppercase tracking-wider mb-2"
                    style={{ color: props.labelColor ?? 'hsl(var(--primary))' }}
                >
                    {props.label}
                </div>
            )}
            {children}
            {!children && !isPreview && (
                <div className="text-[10px] text-muted-foreground/40 text-center py-2">
                    Drop components here
                </div>
            )}
        </div>
    );
};

// Allow children prop for container behavior
SectionComponent.displayName = 'SectionComponent';
