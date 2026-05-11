---
description: "Use when creating server actions, implementing mutations, handling data transformations, or building API endpoints for Next.js app routes. Covers security patterns, error handling, validation, and type safety."
applyTo: "app/**/actions.ts"
---

# Server Actions Patterns

Guidelines for implementing Next.js Server Actions in the LedgixPro platform. Server actions handle mutations, data transformations, and serve as the primary communication layer between client and server.

## Overview

Server actions are **async functions that run on the server** and can be called from client components. In this project:
- All mutations happen via server actions
- Located in `app/[feature]/actions.ts` files
- Bound to specific routes/features
- Provide type-safe RPC between client and server

## File Structure

```
app/
├── templates/
│   ├── page.tsx
│   ├── layout.tsx
│   └── actions.ts              # All server actions for templates
├── templates/[id]/
│   ├── page.tsx
│   └── actions.ts              # Template-specific actions
└── documents/
    ├── page.tsx
    └── actions.ts              # All document actions
```

## Naming Convention

```typescript
// ✅ Good names
export async function createTemplate(input: CreateTemplateInput) { }
export async function updateTemplate(id: string, updates: UpdateTemplateInput) { }
export async function deleteTemplate(id: string) { }
export async function publishTemplate(id: string) { }
export async function generateStatement(templateId: string, data: StatementData) { }

// ❌ Avoid
export async function handleCreate() { }
export async function processData() { }
export async function doSomething() { }
```

**Pattern**: `verb + noun` (createTemplate, updateDocument, publishTemplate, generateStatement)

## Type-Safe Implementation

### Step 1: Define Input & Output Types

```typescript
// At top of actions.ts
import type { TemplateData, CreateTemplateInput } from '@/types/template';
import { createTemplateSchema, updateTemplateSchema } from '@/schemas/template.schema';

// Define what the action receives and returns
export type CreateTemplateResponse = {
  success: boolean;
  data?: TemplateData;
  error?: string;
};

export type UpdateTemplateResponse = {
  success: boolean;
  data?: TemplateData;
  error?: string;
};
```

### Step 2: Implement with Validation

```typescript
'use server';

export async function createTemplate(
  input: unknown
): Promise<CreateTemplateResponse> {
  try {
    // 1. Validate input
    const validation = createTemplateSchema.safeParse(input);
    if (!validation.success) {
      return {
        success: false,
        error: `Validation failed: ${validation.error.message}`,
      };
    }

    const validatedInput = validation.data;

    // 2. Check authorization (if needed)
    const session = await getSession(); // Your auth function
    if (!session?.user?.id) {
      return {
        success: false,
        error: 'Unauthorized: Must be logged in',
      };
    }

    // 3. Business logic / Database operation
    const template = await db.template.create({
      data: {
        ...validatedInput,
        userId: session.user.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    // 4. Return success response
    return {
      success: true,
      data: template,
    };
  } catch (error) {
    console.error('[createTemplate]', error);
    return {
      success: false,
      error: 'Failed to create template. Please try again.',
    };
  }
}
```

### Step 3: Use in Client Component

```typescript
'use client';

import { createTemplate } from '@/app/templates/actions';
import type { CreateTemplateResponse } from '@/app/templates/actions';

export function CreateTemplateForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (formData: FormData) => {
    setIsLoading(true);
    setError(null);

    const input = {
      name: formData.get('name'),
      description: formData.get('description'),
    };

    const response: CreateTemplateResponse = await createTemplate(input);

    if (!response.success) {
      setError(response.error || 'Unknown error');
      setIsLoading(false);
      return;
    }

    // Handle success
    console.log('Template created:', response.data);
    setIsLoading(false);
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="text-red-600">{error}</div>}
      {/* form fields */}
    </form>
  );
}
```

## Complete Example

```typescript
// app/templates/actions.ts
'use server';

import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/auth';
import { db } from '@/lib/db';
import type { TemplateData } from '@/types/template';
import {
  createTemplateSchema,
  updateTemplateSchema,
  deleteTemplateSchema,
} from '@/schemas/template.schema';

// ========== Response Types ==========
export type ActionResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

// ========== Create Template ==========
export async function createTemplate(
  input: unknown
): Promise<ActionResponse<TemplateData>> {
  try {
    const validation = createTemplateSchema.safeParse(input);
    if (!validation.success) {
      return {
        success: false,
        error: validation.error.message,
      };
    }

    const session = await getSession();
    if (!session?.user?.id) {
      return { success: false, error: 'Unauthorized' };
    }

    const template = await db.template.create({
      data: {
        ...validation.data,
        userId: session.user.id,
      },
    });

    revalidatePath('/templates');
    return { success: true, data: template };
  } catch (error) {
    console.error('[createTemplate]', error);
    return { success: false, error: 'Failed to create template' };
  }
}

// ========== Update Template ==========
export async function updateTemplate(
  id: string,
  input: unknown
): Promise<ActionResponse<TemplateData>> {
  try {
    const validation = updateTemplateSchema.safeParse(input);
    if (!validation.success) {
      return {
        success: false,
        error: validation.error.message,
      };
    }

    const session = await getSession();
    if (!session?.user?.id) {
      return { success: false, error: 'Unauthorized' };
    }

    // Check ownership
    const existing = await db.template.findUnique({ where: { id } });
    if (!existing || existing.userId !== session.user.id) {
      return { success: false, error: 'Template not found or unauthorized' };
    }

    const template = await db.template.update({
      where: { id },
      data: validation.data,
    });

    revalidatePath('/templates');
    revalidatePath(`/templates/${id}`);
    return { success: true, data: template };
  } catch (error) {
    console.error('[updateTemplate]', error);
    return { success: false, error: 'Failed to update template' };
  }
}

// ========== Delete Template ==========
export async function deleteTemplate(
  id: string
): Promise<ActionResponse<{ id: string }>> {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return { success: false, error: 'Unauthorized' };
    }

    // Check ownership
    const template = await db.template.findUnique({ where: { id } });
    if (!template || template.userId !== session.user.id) {
      return { success: false, error: 'Template not found or unauthorized' };
    }

    await db.template.delete({ where: { id } });

    revalidatePath('/templates');
    return { success: true, data: { id } };
  } catch (error) {
    console.error('[deleteTemplate]', error);
    return { success: false, error: 'Failed to delete template' };
  }
}

// ========== Publish Template ==========
export async function publishTemplate(
  id: string
): Promise<ActionResponse<TemplateData>> {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return { success: false, error: 'Unauthorized' };
    }

    const template = await db.template.findUnique({ where: { id } });
    if (!template || template.userId !== session.user.id) {
      return { success: false, error: 'Template not found or unauthorized' };
    }

    if (template.status === 'published') {
      return { success: false, error: 'Template is already published' };
    }

    const published = await db.template.update({
      where: { id },
      data: {
        status: 'published',
        publishedAt: new Date(),
      },
    });

    revalidatePath('/templates');
    return { success: true, data: published };
  } catch (error) {
    console.error('[publishTemplate]', error);
    return { success: false, error: 'Failed to publish template' };
  }
}
```

## Error Handling

### Pattern: Typed Error Responses

```typescript
export type ActionError = {
  code: 'VALIDATION_ERROR' | 'NOT_FOUND' | 'UNAUTHORIZED' | 'CONFLICT' | 'SERVER_ERROR';
  message: string;
  details?: Record<string, unknown>;
};

export type ActionResponse<T> = 
  | { success: true; data: T }
  | { success: false; error: ActionError };

// Usage
export async function getTemplate(id: string): Promise<ActionResponse<TemplateData>> {
  try {
    const template = await db.template.findUnique({ where: { id } });
    
    if (!template) {
      return {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Template not found',
          details: { templateId: id },
        },
      };
    }

    return { success: true, data: template };
  } catch (error) {
    console.error('[getTemplate]', error);
    return {
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to fetch template',
      },
    };
  }
}
```

## Cache Invalidation

Always revalidate after mutations:

```typescript
import { revalidatePath, revalidateTag } from 'next/cache';

export async function createTemplate(input: unknown) {
  // ... create logic

  // Invalidate all template lists
  revalidatePath('/templates');
  
  // Invalidate specific template page
  revalidatePath(`/templates/${template.id}`);
  
  // Or use tags for more granular control
  revalidateTag('templates-list');
  revalidateTag(`template-${template.id}`);

  return { success: true, data: template };
}
```

## Security Checklist

- ✅ Validate input with Zod schemas
- ✅ Check authentication (user logged in)
- ✅ Check authorization (user owns resource)
- ✅ Log errors for debugging
- ✅ Return user-friendly error messages (don't leak internal details)
- ✅ Revalidate cache after mutations
- ✅ Use `'use server'` directive
- ✅ Never expose secrets in responses
- ✅ Rate-limit sensitive operations (via middleware)
- ✅ Sanitize user input before database operations

## Best Practices

1. **One file per feature**: All template actions in `app/templates/actions.ts`
2. **Use generic response types**: Consistent error handling across actions
3. **Validate at entry**: Check input as first step
4. **Check auth early**: Fail fast before business logic
5. **Use try-catch**: Always handle errors gracefully
6. **Log errors**: Include context for debugging
7. **Revalidate cache**: Keep UI in sync with data
8. **Return typed responses**: No implicit `any` types
9. **Test both paths**: Success and error cases
10. **Document via types**: Response types are your API docs

## Example Usage in Components

```typescript
'use client';

import { useState } from 'react';
import { updateTemplate } from '@/app/templates/actions';
import { Button } from '@/components/ui/button';

export function TemplateForm({ templateId, initialData }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(false);

    const formData = new FormData(e.currentTarget);
    const input = {
      name: formData.get('name'),
      description: formData.get('description'),
    };

    const response = await updateTemplate(templateId, input);

    if (!response.success) {
      setError(response.error?.message || 'Unknown error');
    } else {
      setSuccess(true);
      // Optional: redirect or reset form
    }

    setIsLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <div className="text-red-600 p-3 bg-red-50 rounded">{error}</div>}
      {success && <div className="text-green-600 p-3 bg-green-50 rounded">Saved!</div>}
      
      <input name="name" type="text" defaultValue={initialData.name} />
      <textarea name="description" defaultValue={initialData.description} />
      
      <Button type="submit" disabled={isLoading}>
        {isLoading ? 'Saving...' : 'Save'}
      </Button>
    </form>
  );
}
```
