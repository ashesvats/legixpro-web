'use client';

/**
 * TemplateCard Component
 * 
 * Displays a template card with metadata, status badge, and action buttons.
 * Follows LedgixPro naming conventions and shadcn/ui patterns.
 */

import type { FC } from 'react';
import { format } from 'date-fns';
import { clsx } from 'clsx';
import { Button } from '@/components/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import { Edit02Icon, Delete01Icon, CheckmarkCircle01Icon } from '@hugeicons/core-free-icons';

import type { TemplateCardProps } from './TemplateCard.types';
import {
    STATUS_LABELS,
    STATUS_COLORS,
    CARD_HOVER_CLASS,
    ACTION_BUTTON_VARIANTS,
} from './TemplateCard.constants';

/**
 * TemplateCard - Displays a single template with status, metadata, and actions
 * 
 * @example
 * ```tsx
 * <TemplateCard 
 *   template={templateData}
 *   isSelected={isSelected}
 *   onEdit={handleEdit}
 *   onDelete={handleDelete}
 *   onPublish={handlePublish}
 * />
 * ```
 */
export const TemplateCard: FC<TemplateCardProps> = ({
    template,
    isSelected = false,
    isLoading = false,
    onSelect,
    onEdit,
    onDelete,
    onPublish,
    className,
}) => {
    const handleCardClick = () => {
        if (onSelect && !isLoading) {
            onSelect(template.id);
        }
    };

    const handleEdit = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onEdit && !isLoading) {
            onEdit(template.id);
        }
    };

    const handleDelete = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onDelete && !isLoading) {
            onDelete(template.id);
        }
    };

    const handlePublish = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onPublish && !isLoading) {
            onPublish(template.id);
        }
    };

    const statusLabel = STATUS_LABELS[template.status];
    const statusColors = STATUS_COLORS[template.status];
    const isPublished = template.status === 'published';
    const isDraft = template.status === 'draft';

    return (
        <div
            onClick={handleCardClick}
            className={clsx(
                'bg-card border border-border rounded-lg p-4',
                'cursor-pointer select-none',
                CARD_HOVER_CLASS,
                isSelected && 'ring-2 ring-primary border-primary',
                isLoading && 'opacity-60 pointer-events-none',
                className
            )}
        >
            {/* Header Section */}
            <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-foreground truncate">{template.name}</h3>
                    {template.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                            {template.description}
                        </p>
                    )}
                </div>

                {/* Status Badge */}
                <div
                    className={clsx(
                        'px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap',
                        statusColors
                    )}
                >
                    {statusLabel}
                </div>
            </div>

            {/* Metadata Section */}
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mb-4 pb-4 border-b border-border">
                <div>
                    <span className="text-xs text-muted-foreground">Version:</span>
                    <div className="font-mono text-foreground">{template.version}</div>
                </div>
                <div className="text-right">
                    <span className="text-xs text-muted-foreground">Updated:</span>
                    <div className="font-mono text-foreground">
                        {format(template.updatedAt, 'MMM d')}
                    </div>
                </div>
                <div>
                    <span className="text-xs text-muted-foreground">By:</span>
                    <div className="font-mono text-foreground truncate">{template.updatedBy}</div>
                </div>
                {template.publishedAt && (
                    <div className="text-right">
                        <span className="text-xs text-muted-foreground">Published:</span>
                        <div className="font-mono text-foreground">
                            {format(template.publishedAt, 'MMM d, yy')}
                        </div>
                    </div>
                )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
                <Button
                    variant={ACTION_BUTTON_VARIANTS.edit}
                    size="sm"
                    onClick={handleEdit}
                    disabled={isLoading}
                    className="flex-1"
                    title="Edit template"
                >
                    <HugeiconsIcon icon={Edit02Icon} size={16} />
                    Edit
                </Button>

                {isDraft && onPublish && (
                    <Button
                        variant={ACTION_BUTTON_VARIANTS.publish}
                        size="sm"
                        onClick={handlePublish}
                        disabled={isLoading}
                        className="flex-1"
                        title="Publish template"
                    >
                        <HugeiconsIcon icon={CheckmarkCircle01Icon} size={16} />
                        Publish
                    </Button>
                )}

                <Button
                    variant={ACTION_BUTTON_VARIANTS.delete}
                    size="sm"
                    onClick={handleDelete}
                    disabled={isLoading || isPublished}
                    title={isPublished ? 'Cannot delete published template' : 'Delete template'}
                >
                    <HugeiconsIcon icon={Delete01Icon} size={16} />
                </Button>
            </div>
        </div>
    );
};

export default TemplateCard;
