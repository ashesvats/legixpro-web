'use client';

import type { FC } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasComponentProps } from '../shared.types';
import type { TableProps } from '../../schemas/component.schema';

export const TableComponent: FC<CanvasComponentProps> = ({
    component,
    isSelected,
    isHovered,
    onClick,
    onMouseEnter,
    onMouseLeave,
    data,
    isPreview,
}) => {
    const props = component.props as TableProps;
    const rows = (data?.[props.dataSourceKey ?? ''] as Record<string, unknown>[] | undefined) ?? [];
    const placeholderRows = isPreview ? [] : [null];

    return (
        <div
            className={cn(
                'w-full overflow-x-auto',
                !isPreview && isSelected && 'outline outline-2 outline-primary rounded',
                !isPreview && isHovered && !isSelected && 'outline outline-1 outline-muted-foreground/30 rounded',
                !isPreview && 'cursor-pointer'
            )}
            onClick={() => onClick?.(component.id)}
            onMouseEnter={() => onMouseEnter?.(component.id)}
            onMouseLeave={() => onMouseLeave?.(component.id)}
        >
            <table className={cn('w-full text-xs', props.bordered && 'border border-border')}>
                {props.showHeader && props.columns.length > 0 && (
                    <thead>
                        <tr className="bg-primary text-primary-foreground">
                            {props.columns.map((col) => (
                                <th
                                    key={col.key}
                                    className={cn(
                                        'px-2 py-1 text-left font-semibold',
                                        props.bordered && 'border border-border',
                                        col.align === 'center' && 'text-center',
                                        col.align === 'right' && 'text-right'
                                    )}
                                    style={{ width: col.width }}
                                >
                                    {col.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                )}
                <tbody>
                    {(rows.length > 0 ? rows : placeholderRows).map((row, rowIdx) => (
                        <tr
                            key={rowIdx}
                            className={cn(props.striped && rowIdx % 2 === 1 && 'bg-muted/40')}
                        >
                            {props.columns.map((col) => (
                                <td
                                    key={col.key}
                                    className={cn(
                                        'px-2 py-1',
                                        props.bordered && 'border border-border',
                                        props.compact ? 'py-0.5' : 'py-1.5',
                                        col.align === 'center' && 'text-center',
                                        col.align === 'right' && 'text-right'
                                    )}
                                >
                                    {row ? String(row[col.key] ?? '') : (
                                        <span className="text-muted-foreground italic">
                                            {`{{${col.key}}}`}
                                        </span>
                                    )}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};
