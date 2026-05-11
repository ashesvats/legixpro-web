'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { TextProps } from '../../schemas/component.schema';

export const TextComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    isPreview,
}) => {
    const props = component.props as TextProps;

    const content = props.content || (isPreview ? '' : 'Click to edit text...');

    return (
        <div
            className={cn(
                'relative w-full text-sm text-foreground',
                props.align === 'center' && 'text-center',
                props.align === 'right' && 'text-right',
                props.align === 'justify' && 'text-justify',
                props.italic && 'italic',
                props.underline && 'underline',
                props.fontWeight === 'medium' && 'font-medium',
                props.fontWeight === 'semibold' && 'font-semibold',
                props.fontWeight === 'bold' && 'font-bold',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            style={{
                fontSize: props.fontSize,
                color: props.color,
            }}
            onClick={() => onClick?.(component.id)}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {content}
        </div>
    );
};
