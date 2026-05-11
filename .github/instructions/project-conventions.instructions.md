---
description: "Use when creating components, utilities, or features for the LedgixPro Bank Statement Generation Platform. Covers naming conventions, folder structure, component-specific types/schemas organization, shadcn integration, and TypeScript patterns."
applyTo: "**/*.ts*"
---

# LedgixPro Project Conventions

A comprehensive guide for developing the Bank Statement Generation Platform with consistent naming, folder structure, type organization, and shadcn/ui integration.

## Tech Stack

- **Framework**: Next.js 16 (React 19, RSC enabled)
- **Language**: TypeScript (strict mode)
- **UI Library**: shadcn/ui (Radix Maia style)
- **Styling**: TailwindCSS 4 (CSS variables)
- **Icons**: Hugeicons
- **State Management**: Zustand

## Project Structure

```
legixpro-web/
├── app/                      # Next.js App Router
│   ├── layout.tsx           # Root layout
│   ├── page.tsx             # Root page
│   └── [feature]/           # Feature routes (e.g., templates, editor, reports)
│       ├── layout.tsx
│       ├── page.tsx
│       └── actions.ts       # Server actions for the route
│
├── components/              # Reusable React components
│   ├── ui/                  # shadcn/ui primitive components
│   │   ├── button.tsx
│   │   ├── dialog.tsx
│   │   └── ...
│   │
│   ├── [feature]/           # Feature-scoped components (organized by feature)
│   │   ├── TemplateEditor.tsx
│   │   ├── TemplateEditor.types.ts    # Component-specific types
│   │   ├── TemplateEditor.schema.ts   # Component-specific validation schemas
│   │   └── hooks.ts                   # Component-specific hooks
│   │
│   └── common/              # Shared layout/navigation components
│       ├── Header.tsx
│       ├── Sidebar.tsx
│       └── Header.types.ts
│
├── lib/                     # Utilities and helpers
│   ├── utils.ts            # General utilities
│   ├── constants.ts        # Global constants
│   └── [domain]/           # Domain-specific utilities
│       ├── template-utils.ts
│       ├── template-utils.types.ts
│       └── validation.ts
│
├── hooks/                  # Custom React hooks
│   ├── useTemplateEditor.ts
│   ├── useTemplateEditor.types.ts
│   └── ...
│
├── types/                  # Global TypeScript types and interfaces
│   ├── index.ts           # Export barrel file
│   ├── template.ts        # Template domain types
│   ├── statement.ts       # Statement domain types
│   └── common.ts          # Common/shared types
│
├── schemas/               # Validation schemas (Zod, etc.)
│   ├── index.ts
│   ├── template.schema.ts
│   └── statement.schema.ts
│
├── styles/                # Global styles
│   └── globals.css
│
└── public/               # Static assets

```

## Naming Conventions

### Files & Folders

| Item | Convention | Example |
|------|-----------|---------|
| **Component file** | `PascalCase.tsx` | `TemplateEditor.tsx`, `StatementViewer.tsx` |
| **Types file** (component-specific) | `ComponentName.types.ts` | `TemplateEditor.types.ts` |
| **Schema file** (component-specific) | `ComponentName.schema.ts` | `TemplateEditor.schema.ts` |
| **Utility file** | `camelCase.ts` | `templateUtils.ts`, `formatCurrency.ts` |
| **Hook file** | `useFeatureName.ts` | `useTemplateEditor.ts` |
| **Hook types** | `useFeatureName.types.ts` | `useTemplateEditor.types.ts` |
| **Server action file** | `actions.ts` | `app/templates/actions.ts` |
| **Global types** | `domain.ts` (in `types/`) | `types/template.ts` |
| **Global schema** | `domain.schema.ts` (in `schemas/`) | `schemas/template.schema.ts` |
| **Feature folder** | `camelCase` or `kebab-case` | `components/templateEditor/` or `components/template-editor/` |
| **Folder for types** | Keep with component | `components/TemplateEditor/` folder with `.types.ts` inside |

### Variables & Functions

| Item | Convention | Example |
|------|-----------|---------|
| **React component** | `PascalCase` | `function TemplateEditor()` |
| **Regular function** | `camelCase` | `function generateStatement()` |
| **Constants** | `UPPER_SNAKE_CASE` | `const MAX_TEMPLATE_SIZE = 5000` |
| **Boolean variables** | `is`, `has`, `can` prefix | `isLoading`, `hasError`, `canEdit` |
| **State variables** (Zustand) | `camelCase` | `templateState`, `editorState` |
| **Event handlers** | `handleEventName` | `handleSave`, `handleDelete` |
| **Custom hooks** | `useFeatureName` | `useTemplateEditor`, `useStatementGeneration` |

## Component Organization

### Structure within a Component Folder

```
components/
└── TemplateEditor/
    ├── TemplateEditor.tsx           # Main component
    ├── TemplateEditor.types.ts      # All TS interfaces/types for this component
    ├── TemplateEditor.schema.ts     # Validation schemas (Zod) for this component
    ├── TemplateEditor.constants.ts  # Constants specific to this component
    ├── hooks.ts                     # Custom hooks used only by this component
    ├── utils.ts                     # Utilities specific to this component
    └── index.ts                     # Barrel export (optional)
```

### Example Component File

```typescript
// TemplateEditor.tsx
'use client';

import { FC } from 'react';
import { Button } from '@/components/ui/button';
import { useTemplateEditor } from './hooks';
import { TemplateEditorProps, TemplateState } from './TemplateEditor.types';
import { validateTemplate } from './TemplateEditor.schema';
import { TEMPLATE_DEFAULTS } from './TemplateEditor.constants';

export const TemplateEditor: FC<TemplateEditorProps> = ({ 
  templateId,
  onSave 
}) => {
  const { template, updateTemplate, isLoading } = useTemplateEditor(templateId);

  const handleSave = async () => {
    const validation = validateTemplate(template);
    if (!validation.success) {
      // Handle error
      return;
    }
    await onSave(template);
  };

  return (
    <div className="p-6">
      {/* Component content */}
      <Button onClick={handleSave} disabled={isLoading}>
        Save Template
      </Button>
    </div>
  );
};

export default TemplateEditor;
```

### Example Types File

```typescript
// TemplateEditor.types.ts
export interface TemplateEditorProps {
  templateId: string;
  onSave: (template: TemplateData) => Promise<void>;
  isReadOnly?: boolean;
}

export interface TemplateData {
  id: string;
  name: string;
  content: Record<string, unknown>;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export type TemplateState = {
  template: TemplateData | null;
  isLoading: boolean;
  error: string | null;
};
```

### Example Schema File

```typescript
// TemplateEditor.schema.ts
import { z } from 'zod';

export const TemplateDataSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(255),
  content: z.record(z.unknown()),
  version: z.number().positive(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export function validateTemplate(data: unknown) {
  return TemplateDataSchema.safeParse(data);
}
```

## Types & Schemas Organization

### Global Types (in `types/` folder)

Keep global types that are used across multiple components:

```
types/
├── index.ts                 # Barrel exports
├── template.ts             # All template-related types
├── statement.ts            # All statement-related types
├── transformation.ts       # Transformation pipeline types
└── common.ts              # Shared/utility types
```

**When to use global types**:
- Used by 2+ components or features
- Domain-specific fundamental types
- API response/request types

### Component-Specific Types (alongside component)

Keep types with the component if:
- Used only by that component and its children
- Specific to component props or internal state
- Co-located with the component file

**File location**: `components/[Feature]/[Component].types.ts`

### Global Schemas (in `schemas/` folder)

Keep validation schemas for domain objects:

```
schemas/
├── index.ts              # Barrel exports
├── template.schema.ts    # Template validation
└── statement.schema.ts   # Statement validation
```

**When to use global schemas**:
- Shared validation across multiple endpoints/features
- API request/response validation
- Domain-critical validations

### Component-Specific Schemas

Keep validation logic with the component if:
- Only used by that component
- Specific to component's internal validation

**File location**: `components/[Feature]/[Component].schema.ts`

## Styling with shadcn/ui

### Guidelines

1. **Use shadcn primitives**: Import UI components from `@/components/ui/*`
   ```typescript
   import { Button } from '@/components/ui/button';
   import { Dialog, DialogContent } from '@/components/ui/dialog';
   ```

2. **Compose via props**: Use Tailwind className props rather than creating wrapper components
   ```typescript
   <Button 
     className="w-full bg-primary"
     onClick={handleClick}
   >
     Action
   </Button>
   ```

3. **Apply theme colors**: Use CSS variables from TailwindCSS config
   ```typescript
   <div className="bg-background text-foreground border-border">
   ```

4. **Extend rarely**: If you need custom styling:
   ```typescript
   // In component's .types.ts or constants
   export const CUSTOM_BUTTON_CLASS = 'px-8 py-4 rounded-lg shadow-lg';
   ```

5. **Use className utilities**: Use `clsx` for conditional classes
   ```typescript
   import { clsx } from 'clsx';
   
   <div className={clsx(
     'p-4',
     isActive && 'bg-primary text-white',
     isDisabled && 'opacity-50 cursor-not-allowed'
   )}>
   ```

## Imports & Aliases

Use path aliases consistently:

```typescript
// ✅ Good
import { Button } from '@/components/ui/button';
import { TemplateEditor } from '@/components/TemplateEditor';
import { useTemplateEditor } from '@/hooks/useTemplateEditor';
import type { TemplateData } from '@/types/template';
import { validateTemplate } from '@/schemas/template.schema';

// ❌ Avoid
import { Button } from '../../../components/ui/button';
import type { TemplateData } from '../types/template';
```

## TypeScript Patterns

### Use `type` for types, `const` for values

```typescript
// ✅ Good
type Props = { label: string; onClick: () => void };
type Status = 'pending' | 'success' | 'error';

const STATUS_OPTIONS = ['pending', 'success', 'error'] as const;
const DEFAULT_TIMEOUT = 5000;

// ❌ Avoid
interface Props { label: string; onClick: () => void } // Use type for props
const Status = 'pending' | 'success' | 'error'; // Use type instead
```

### Component Props Pattern

```typescript
// ✅ Good
type ComponentProps = {
  id: string;
  title: string;
  isLoading?: boolean;
  onSave?: (data: Data) => Promise<void>;
};

export const Component: FC<ComponentProps> = (props) => {
  // ...
};

// Alternative with children
type ComponentProps = React.PropsWithChildren<{
  variant?: 'primary' | 'secondary';
}>;
```

## Best Practices

1. **Keep component files focused**: Max 300 lines per component
2. **Extract hooks for complex logic**: Use custom hooks for state and side effects
3. **Co-locate related code**: Types, schemas, utilities with components
4. **Use server actions**: For mutations in `app/[feature]/actions.ts`
5. **Strict TypeScript**: Always enable strict mode checks
6. **Consistent error handling**: Return validation results, handle errors gracefully
7. **RSC-first**: Components are server components by default, add `'use client'` only when needed
8. **Path aliases**: Always use `@/` aliases over relative imports

## Example: Complete Feature Structure

```
components/
└── DocumentGenerator/
    ├── DocumentGenerator.tsx         # Main component
    ├── DocumentGenerator.types.ts    # Props, state, events
    ├── DocumentGenerator.schema.ts   # Validation schemas
    ├── DocumentGenerator.constants.ts # Component constants
    ├── hooks.ts                      # useDocumentGenerator, etc.
    ├── utils.ts                      # formatDocument, parseConfig, etc.
    └── index.ts                      # export DocumentGenerator

types/
├── document.ts                       # Global document types

schemas/
├── document.schema.ts               # Global document validation

app/
├── documents/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── actions.ts                   # generateDocument, updateDocument, etc.
│   └── [documentId]/
│       ├── page.tsx
│       └── actions.ts
```

## When in Doubt

- **Component-specific?** Keep it with the component (`.types.ts`, `.schema.ts`)
- **Used across features?** Move to global `types/` or `schemas/`
- **Function or constant?** Use `camelCase` with appropriate folder
- **Styling?** Use shadcn primitives + Tailwind classes
- **No shadcn primitive exists?** Create a minimal wrapper with `@/components/ui/base-component`
