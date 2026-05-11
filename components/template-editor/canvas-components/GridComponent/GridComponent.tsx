'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { GridProps } from '../../schemas/component.schema';

export const GridComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    isPreview,
    children,
}) => {
    const props = component.props as GridProps;

    return (
        <div
            className={cn(
                'w-full grid',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            style={{
                gridTemplateColumns: `repeat(${props.columns}, minmax(0, 1fr))`,
                gap: props.gap ?? '8px',
                rowGap: props.rowGap,
            }}
            onClick={(e) => { e.stopPropagation(); onClick?.(component.id); }}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {children}
            {!children && !isPreview && (
                <div className="col-span-full text-[10px] text-muted-foreground/40 text-center py-2 border border-dashed border-border rounded">
                    Drop components here
                </div>
            )}
        </div>
    );
};
