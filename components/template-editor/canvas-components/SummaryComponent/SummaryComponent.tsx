'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { SummaryProps } from '../../schemas/component.schema';

export const SummaryComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    data,
    isPreview,
}) => {
    const props = component.props as SummaryProps;

    return (
        <div
            className={cn(
                'w-full text-xs',
                props.bordered && 'border border-border rounded p-2',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            onClick={() => onClick?.(component.id)}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {props.items.length === 0 && !isPreview && (
                <div className="text-muted-foreground/50 text-center py-2 text-[10px]">
                    No summary items configured
                </div>
            )}
            {props.items.map((item, idx) => {
                const value = data?.[item.fieldKey];
                const displayValue = value !== undefined ? String(value) : `{{${item.fieldKey}}}`;
                return (
                    <div
                        key={idx}
                        className={cn(
                            'flex justify-between py-0.5',
                            idx > 0 && 'border-t border-border/50',
                            item.bold && 'font-bold',
                            item.highlight && 'text-primary font-semibold'
                        )}
                    >
                        <span className="text-muted-foreground">{item.label}</span>
                        <span className="font-medium">{displayValue}</span>
                    </div>
                );
            })}
        </div>
    );
};
