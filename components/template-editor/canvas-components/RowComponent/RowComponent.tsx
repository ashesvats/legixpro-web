'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { RowProps } from '../../schemas/component.schema';

export const RowComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    isPreview,
    children,
}) => {
    const props = component.props as RowProps;

    return (
        <div
            className={cn(
                'flex w-full',
                props.wrap && 'flex-wrap',
                props.align === 'start' && 'items-start',
                props.align === 'center' && 'items-center',
                props.align === 'end' && 'items-end',
                props.align === 'stretch' && 'items-stretch',
                props.justify === 'center' && 'justify-center',
                props.justify === 'end' && 'justify-end',
                props.justify === 'between' && 'justify-between',
                props.justify === 'around' && 'justify-around',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            style={{ gap: props.gap ?? '8px' }}
            onClick={(e) => { e.stopPropagation(); onClick?.(component.id); }}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {children}
            {!children && !isPreview && (
                <div className="flex-1 text-[10px] text-muted-foreground/40 text-center py-2 border border-dashed border-border rounded">
                    Drop columns here
                </div>
            )}
        </div>
    );
};
