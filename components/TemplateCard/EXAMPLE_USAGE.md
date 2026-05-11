/**
 * Example: Using TemplateCard Component
 * 
 * This demonstrates how the TemplateCard component follows all LedgixPro conventions:
 * 1. Component organized with .types.ts, .schema.ts, .constants.ts
 * 2. shadcn/ui for styling
 * 3. Naming conventions (PascalCase components, camelCase functions)
 * 4. Type-safe props and validation
 * 5. Co-located types and constants
 * 
 * USAGE IN A CLIENT COMPONENT:
 */

'use client';

import { useCallback } from 'react';
import { TemplateCard } from '@/components/TemplateCard';
import { useTemplateStore } from '@/stores/template.store';
import type { TemplateCardData } from '@/components/TemplateCard';

/**
 * Example: Using TemplateCard in a list
 */
export function TemplateListExample() {
  const {
    templates,
    selectedTemplateId,
    selectTemplate,
    deleteTemplate,
  } = useTemplateStore();

  const handleEdit = useCallback((id: string) => {
    console.log('Edit template:', id);
    // Navigate to edit page or open editor modal
  }, []);

  const handleDelete = useCallback(async (id: string) => {
    if (confirm('Delete this template?')) {
      await deleteTemplate(id);
    }
  }, [deleteTemplate]);

  const handlePublish = useCallback((id: string) => {
    console.log('Publish template:', id);
    // Call publish server action
  }, []);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {templates.map((template) => (
        <TemplateCard
          key={template.id}
          template={template}
          isSelected={selectedTemplateId === template.id}
          onSelect={selectTemplate}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onPublish={handlePublish}
        />
      ))}
    </div>
  );
}

/**
 * 
 * USAGE IN A SERVER ACTION:
 * 
 * File: app/templates/actions.ts
 */

/*
'use server';

import { validateTemplateCard } from '@/components/TemplateCard';
import type { TemplateCardData } from '@/components/TemplateCard';

export async function deleteTemplate(id: string) {
  try {
    // Validate ID format
    if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      return { success: false, error: 'Invalid template ID' };
    }

    // Delete from database
    const result = await db.template.delete({ where: { id } });

    // Validate returned data matches schema
    const validated = validateTemplateCard(result);
    if (!validated.success) {
      console.error('Invalid template data returned:', validated.error);
      return { success: false, error: 'Data validation failed' };
    }

    revalidatePath('/templates');
    return { success: true, data: validated.data };
  } catch (error) {
    console.error('[deleteTemplate]', error);
    return { success: false, error: 'Failed to delete template' };
  }
}
*/

/**
 * 
 * COMPONENT STRUCTURE DEMONSTRATION:
 * 
 * components/TemplateCard/
 * ├── TemplateCard.tsx          ← Main component (PascalCase, 'use client')
 * ├── TemplateCard.types.ts     ← All Props, State, interfaces
 * ├── TemplateCard.schema.ts    ← Zod validation schemas
 * ├── TemplateCard.constants.ts ← Component constants & configs
 * └── index.ts                  ← Barrel exports
 * 
 * KEY CONVENTIONS DEMONSTRATED:
 * 
 * 1. NAMING
 *    - Component: TemplateCard (PascalCase)
 *    - Files: TemplateCard.tsx, TemplateCard.types.ts, etc.
 *    - Functions: handleEdit, handleDelete (camelCase with verb prefix)
 * 
 * 2. TYPES & SCHEMA
 *    - Props interface in .types.ts
 *    - Zod schemas in .schema.ts
 *    - Constants in .constants.ts
 *    - All exported from index.ts barrel
 * 
 * 3. STYLING
 *    - shadcn/ui Button component: <Button />
 *    - Tailwind classes with clsx for conditionals
 *    - Theme colors: bg-card, text-foreground, etc.
 *    - Icons from Hugeicons: Edit2Icon, TrashIcon, CheckIcon
 * 
 * 4. COMPONENT STRUCTURE
 *    - 'use client' directive (client component)
 *    - Props destructuring with defaults
 *    - Event handler callbacks with e.stopPropagation()
 *    - Type-safe onClick handlers
 * 
 * 5. INTEGRATION
 *    - Import from @/components/TemplateCard (path alias)
 *    - Use in Zustand store context
 *    - Integrate with server actions for mutations
 *    - Pass callbacks from parent for flexibility
 */
