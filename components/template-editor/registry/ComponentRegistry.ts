import type { FC } from 'react';
import type { ComponentType as TemplateComponentType } from '../schemas/component.schema';

// ─── Registry Entry ───────────────────────────────────────────────────────────

export interface RegistryEntry {
  type: TemplateComponentType;
  label: string;
  description: string;
  category: 'basic' | 'layout' | 'data' | 'advanced';
  icon: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: FC<any>;
  defaultProps: Record<string, unknown>;
  defaultStyles: string[];
  canHaveChildren: boolean;
  isContainer: boolean;
}

// ─── Registry ─────────────────────────────────────────────────────────────────

const registry = new Map<TemplateComponentType, RegistryEntry>();

export const ComponentRegistry = {
  register(entry: RegistryEntry): void {
    registry.set(entry.type, entry);
  },

  lookup(type: TemplateComponentType): RegistryEntry | undefined {
    return registry.get(type);
  },

  getAll(): RegistryEntry[] {
    return Array.from(registry.values());
  },

  getByCategory(category: RegistryEntry['category']): RegistryEntry[] {
    return Array.from(registry.values()).filter((e) => e.category === category);
  },

  has(type: TemplateComponentType): boolean {
    return registry.has(type);
  },
};
