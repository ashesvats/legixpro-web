/**
 * TemplateCard Component Types
 * 
 * Defines all TypeScript interfaces and types for the TemplateCard component,
 * including props, internal state, and event handlers.
 */

export type TemplateStatus = 'draft' | 'pending_approval' | 'published' | 'archived';

export interface TemplateCardData {
  id: string;
  name: string;
  description?: string;
  status: TemplateStatus;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
  publishedAt?: Date;
}

export interface TemplateCardProps {
  template: TemplateCardData;
  isSelected?: boolean;
  isLoading?: boolean;
  onSelect?: (id: string) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onPublish?: (id: string) => void;
  className?: string;
}

export type TemplateCardActionType = 'select' | 'edit' | 'delete' | 'publish';
