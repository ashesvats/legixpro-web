'use client';

import type { FC } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { ImageProps } from '../../schemas/component.schema';

export const ImageComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    isPreview,
}) => {
    const props = component.props as ImageProps;

    return (
        <div
            className={cn(
                'relative overflow-hidden',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            style={{ width: props.width ?? '100px', height: props.height ?? '60px' }}
            onClick={() => onClick?.(component.id)}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {props.src ? (
                <Image
                    src={props.src}
                    alt={props.alt ?? ''}
                    fill
                    className={cn(
                        props.objectFit === 'contain' && 'object-contain',
                        props.objectFit === 'cover' && 'object-cover',
                        props.objectFit === 'fill' && 'object-fill',
                        props.objectFit === 'none' && 'object-none',
                        !props.objectFit && 'object-contain'
                    )}
                />
            ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center text-muted-foreground text-xs border border-dashed border-border rounded">
                    {isPreview ? '' : 'Image Placeholder'}
                </div>
            )}
        </div>
    );
};
