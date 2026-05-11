'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { FieldProps } from '../../schemas/component.schema';

function resolveFieldValue(
    fieldKey: string | undefined,
    data: Record<string, unknown> | undefined,
    fallback: string | undefined
): string {
    if (!fieldKey) return fallback ?? '';
    const value = data?.[fieldKey];
    if (value !== undefined && value !== null) return String(value);
    return fallback ?? `{{${fieldKey}}}`;
}

export const FieldComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    data,
    isPreview,
}) => {
    const props = component.props as FieldProps;
    const displayValue = resolveFieldValue(props.fieldKey, data, props.fallback);

    return (
        <div
            className={cn(
                'w-full text-xs',
                props.inline ? 'flex items-baseline gap-2' : 'flex flex-col gap-0.5',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            onClick={() => onClick?.(component.id)}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            {props.label && (
                <span
                    className="text-muted-foreground shrink-0"
                    style={props.inline && props.labelWidth ? { width: props.labelWidth } : undefined}
                >
                    {props.label}
                </span>
            )}
            <span className="font-medium text-foreground">{displayValue}</span>
        </div>
    );
};
