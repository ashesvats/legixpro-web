/**
 * TemplateCard Constants
 * 
 * Component-specific constants used for status labels, styling, and configuration
 */

import type { TemplateStatus } from './TemplateCard.types';

export const STATUS_LABELS: Record<TemplateStatus, string> = {
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  published: 'Published',
  archived: 'Archived',
};

export const STATUS_COLORS: Record<TemplateStatus, string> = {
  draft: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  pending_approval: 'bg-blue-50 text-blue-700 border-blue-200',
  published: 'bg-green-50 text-green-700 border-green-200',
  archived: 'bg-gray-50 text-gray-700 border-gray-200',
};

export const STATUS_BADGE_CLASS: Record<TemplateStatus, string> = {
  draft: 'border',
  pending_approval: 'border',
  published: 'border',
  archived: 'border',
};

export const ACTION_BUTTON_VARIANTS = {
  edit: 'secondary',
  delete: 'destructive',
  publish: 'default',
} as const;

export const CARD_HOVER_CLASS = 'transition-all duration-200 hover:shadow-lg hover:border-primary/50';
