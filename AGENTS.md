<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# LedgixPro Project Conventions

Keep implementations small, predictable, and aligned with current platform architecture.

## Documentation
- Always check `docs/CONTENT_INDEX.md` for the relevant domain documentation before making changes.
- Update or add documentation in the relevant `docs/*.md` file when changing behavior, adding features, or modifying architecture. For example, auth-related changes should be reflected in `docs/AUTHENTICATION.md`.
- Update the `Content Index` when adding new documentation files.

## GOOD

- Use TypeScript strict patterns and explicit types for component props, action inputs, and return shapes.
- Use `@/` path aliases for imports.
- Keep feature code colocated: component, `*.types.ts`, `*.schema.ts`, and feature-only utils live together.
- Keep shared domain types/schemas in global `types/` and `schemas/` only when reused across features.
- Prefer server-first Next.js patterns; add `'use client'` only when required by hooks/browser APIs.
- Keep mutation logic in `app/**/actions.ts` and validate input early.
- Use centralized RBAC/auth helpers instead of ad-hoc permission checks.
- Follow authentication architecture documented in [docs/AUTHENTICATION.md](../../docs/AUTHENTICATION.md) and keep behavior synced when auth/session/RBAC flow changes.
- For auth changes, update implementation and docs in the same PR: `lib/auth.ts`, related `app/**/actions.ts`, schema/seed (if needed), and [docs/AUTHENTICATION.md](../../docs/AUTHENTICATION.md).

## Component Design (shadcn/ui)

- Build UI by composing existing primitives from `@/components/ui/*`.
- Add missing base primitives using shadcn CLI, for example: `npx shadcn@latest add button`.
- Treat `components/ui` as CLI-managed primitives; extend behavior in feature components instead of rewriting primitives.
- Keep custom domain styling/behavior in feature components (for example under `components/template/*`), not inside base ui primitive files.
- Prefer class composition and variant props over duplicated component forks.

## Avoid

- Avoid creating or manually rewriting base primitive files under `components/ui`.
- Avoid relative deep imports like `../../../`; use `@/` aliases.
- Avoid scattering auth/permission checks across random files; route through shared auth/RBAC utilities.
- Avoid adding new auth/session behavior without updating [docs/AUTHENTICATION.md](../../docs/AUTHENTICATION.md).
- Avoid global types/schemas for single-component concerns.
- Avoid unnecessary client components and avoid mixing business mutations directly into UI components.
