---
description: "Use when implementing, refactoring, or reviewing anything under components/template-editor. Enforces shadcn/ui usage and architecture-document synchronization for template editor changes."
applyTo: "components/template-editor/**/*"
---

# Template Editor Instructions

Use these rules for all work in the template editor feature.

## Required Rules

- Always use shadcn/ui components from `components/ui` as the default building blocks when creating or updating UI in `components/template-editor`.
- Do not introduce new base UI primitives (for example, ad-hoc buttons, inputs, selects, cards, tabs) when a shadcn/ui equivalent exists.
- If a needed shadcn/ui primitive is missing, add it in `components/ui` first, then consume it from `components/template-editor`.

## Architecture Sync

- Before implementing any change in `components/template-editor`, read `components/template-editor/ARCHITECTURE.md` to align with the current design.
- If your change introduces an architectural change (data flow, state boundaries, renderer/editor contracts, registry responsibilities, persistence model, or runtime pipeline), update `components/template-editor/ARCHITECTURE.md` in the same change.
- Keep architecture updates concise and specific to what changed so implementation and documentation remain synchronized.
