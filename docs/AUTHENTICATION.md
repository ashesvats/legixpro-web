# Authentication and RBAC

This document describes the authentication architecture for this project.
It is the source of truth for login, session handling, route protection, and RBAC behavior.

## Architecture Summary

- Session strategy: database-backed session records with HttpOnly cookie containing only sessionId.
- Storage: SQLite through Prisma.
- Auth execution model: Next.js Server Actions for login, logout, and protected business mutations.
- Route protection: middleware checks for session cookie presence on protected paths.
- Authorization model: role-based access control using permissions named as resource:action.

## Core Data Model

Auth and RBAC are modeled in Prisma with the following entities:

- User: identity, credentials, active status.
- Role: named role such as admin, banking-maker, or banking-checker.
- Permission: granular capability such as transactions:create.
- RolePermission: many-to-many role to permission mapping.
- UserRole: many-to-many user to role mapping.
- Session: active login sessions and expiration metadata.
- Notification: per-user inbox and delivery-status records.
- UserActivityLog: audit records for user actions and target-user changes.

Current schema location:
- prisma/schema.prisma

## Permission Naming Convention

Always use resource:action format.

Examples:
- accounts:view
- customers:view
- accounts:view:all
- customers:import
- transactions:create
- users:manage
- reports:export
- templates:manage
- workflows:manage
- banking:transactions:approve

## Session Lifecycle

1. Login action validates credentials.
2. Session row is created with:
   - expiresAt: absolute expiration (8 hours)
   - lastActivityAt: rolling inactivity marker
3. Cookie sessionId is set with:
   - httpOnly: true
   - secure: true in production
   - sameSite: lax
   - path: /
4. Every protected server action resolves current session and enforces:
   - absolute expiry check
   - inactivity timeout check
   - optional touch of lastActivityAt
5. Logout deletes session row and clears cookie.

## Server Action Flow

### Login

File: app/auth/actions.ts

- Validate form input with zod.
- Lookup user and roles/permissions.
- Compare password with bcrypt hash.
- Create session record.
- Set HttpOnly cookie.
- Return success plus role and permission summary.

### Logout

File: app/auth/actions.ts

- Read cookie sessionId.
- Delete matching session record.
- Delete cookie.
- Revalidate application cache paths.

### Protected Business Mutation Example

File: app/transactions/actions.ts

- Validate mutation input.
- Call requirePermission("transactions:create").
- Return forbidden when permission is missing.

## Auth Helper Contracts

File: lib/auth.ts

- getCurrentSession(options)
  - Reads sessionId from cookie
  - Resolves user with roles and permissions
  - Rejects expired or idle sessions
- requireAuth(options)
  - Returns session or redirects to /login
- requirePermission(permission)
  - Returns session or throws ForbiddenError

File: lib/password.ts

- hashPassword(password)
- verifyPassword(password, hash)

File: lib/prisma.ts

- Exposes singleton Prisma client for app runtime

## Middleware Route Protection

File: middleware.ts

Protected path prefixes currently:
- /dashboard
- /accounts
- /transactions
- /workflows

Behavior:
- If sessionId cookie is missing, request is redirected to /login.
- Middleware performs only coarse auth gate; RBAC remains server-side in actions.

## Seeding Roles, Permissions, and Admin

File: prisma/seed.ts

Seed includes:
- destructive wipe of existing auth-related rows before reseeding
- permissions imported from JSON seed catalogs
- application and banking roles, including maker/checker variants
- role-permission links
- bootstrap users and user-role assignments
- optional notification and activity log seed groups

Seed catalog location:
- prisma/seed_data/permissions.json
- prisma/seed_data/roles.json
- prisma/seed_data/users.json
- prisma/seed_data/notifications.json
- prisma/seed_data/activity-logs.json
- prisma/seed_data/index.ts combines the datasets for the seed runner

Configuration:
- package.json prisma seed command points to prisma/seed.ts
- Optional environment variables:
  - AUTH_SEED_ADMIN_EMAIL
  - AUTH_SEED_ADMIN_PASSWORD

Run seed:
- npm run prisma:seed

## Security Defaults

- Generic login failure message to avoid credential enumeration.
- Passwords stored only as bcrypt hashes.
- Session cookie is HttpOnly and secure in production.
- Session revocation on logout.
- Authorization checks are required in every sensitive server action.

## Extending the Auth Flow

When changing authentication behavior, update these in the same change set:

1. prisma/schema.prisma for new auth metadata.
2. lib/auth.ts for session and permission contract updates.
3. app/auth/actions.ts for login/logout behavior updates.
4. middleware.ts only for route-level gate rules.
5. prisma/seed.ts if role or permission catalog changes.
6. prisma/seed_data/* when seed catalogs change.
7. This AUTHENTICATION.md document with revised flow.

## Customer Module Permissions

The customer module uses the same page-level and action-level RBAC helpers as the rest of the app.

- Page access: `customers:view` or `customers:manage`
- Read actions: `customers:view` or `customers:manage`
- Write actions: `customers:manage`, `customers:create`, or `customers:update`
- Import actions: `customers:manage` or `customers:import`

Seeded role coverage:

- `admin` and `user-admin` can fully manage customers.
- `banking-operations` can view, import, and update customer records.
- `template-manager`, `banking-maker`, and `banking-checker` can view customer records.

## Workflow Module Permissions

The workflow module uses the same page-level and action-level RBAC helpers as the rest of the app.

- Page and read access: `workflows:view`, `workflows:manage`, or `workflows:approve`
- Draft create and edit: `workflows:manage`
- Activation and approval: `workflows:approve`

Current workflow surfaces:

- `/workflows`
- `/workflows/audiences`
- `/workflows/documents`
- `/workflows/[id]/edit`

## Change Checklist

Before merging auth changes:

1. Run Prisma migration and verify schema sync.
2. Regenerate Prisma client.
3. Run seed if roles or permissions changed.
4. Verify login success and failure paths.
5. Verify protected action permission deny and allow behavior.
6. Verify logout revokes session and clears cookie.
7. Verify middleware redirects unauthenticated protected routes.
