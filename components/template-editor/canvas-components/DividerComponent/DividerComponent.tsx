'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { DividerProps } from '../../schemas/component.schema';

export const DividerComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    isPreview,
}) => {
    const props = component.props as DividerProps;

    return (
        <div
            className={cn(
                'w-full',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            style={{ margin: props.margin }}
            onClick={() => onClick?.(component.id)}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            <hr
                style={{
                    borderTopWidth: props.thickness,
                    borderTopStyle: props.style,
                    borderTopColor: props.color ?? 'currentColor',
                }}
                className="w-full border-0 border-t border-border"
            />
        </div>
    );
};
