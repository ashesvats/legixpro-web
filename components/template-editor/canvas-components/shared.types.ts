import type { ReactNode } from 'react';
import type { TemplateComponent } from '../schemas/component.schema';

export interface CanvasComponentProps {
  component: TemplateComponent;
  isSelected?: boolean;
  isHovered?: boolean;
  onClick?: (id: string) => void;
  onMouseEnter?: (id: string) => void;
  onMouseLeave?: (id: string) => void;
  data?: Record<string, unknown>;
  isPreview?: boolean;
  children?: ReactNode;
}
