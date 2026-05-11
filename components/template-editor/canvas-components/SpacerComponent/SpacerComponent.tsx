'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { SpacerProps } from '../../schemas/component.schema';

export const SpacerComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    isPreview,
}) => {
    const props = component.props as SpacerProps;

    return (
        <div
            className={cn(
                'w-full',
                !isPreview && 'cursor-pointer relative',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded bg-primary/5',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/20 rounded bg-muted/20'
            )}
            style={{ height: props.height }}
            onClick={() => onClick?.(component.id)}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {!isPreview && (
                <span className="absolute inset-0 flex items-center justify-center text-[9px] text-muted-foreground/50 pointer-events-none">
                    spacer {props.height}
                </span>
            )}
        </div>
    );
};
