'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { ColumnProps } from '../../schemas/component.schema';

export const ColumnComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    isPreview,
    children,
}) => {
    const props = component.props as ColumnProps;
    const flexBasis = props.span ? `${(props.span / 12) * 100}%` : undefined;

    return (
        <div
            className={cn(
                'flex flex-col min-w-0',
                !props.span && 'flex-1',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            style={{ flexBasis, gap: props.gap ?? '4px' }}
            onClick={(e) => { e.stopPropagation(); onClick?.(component.id); }}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {children}
            {!children && !isPreview && (
                <div className="text-[10px] text-muted-foreground/40 text-center py-2 border border-dashed border-border rounded">
                    Drop components here
                </div>
            )}
        </div>
    );
};
