# Authentication and RBAC

This document describes the authentication architecture for this project.
It is the source of truth for login, session handling, route protection, and RBAC behavior.

## Architecture Summary

- Session strategy: database-backed session records with HttpOnly cookie containing only sessionId.
- Storage: PostgreSQL through Prisma.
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
- reports:view
- reports:manage
- reports:export
- templates:manage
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
- requireAccessPolicy(policy)
  - Returns session, redirects to /login when unauthenticated, or throws ForbiddenError
  - Use in pages and server actions

File: lib/rbac/check.ts

- sessionSatisfiesPolicy(session, policy)
  - Pure predicate: evaluates a policy against a session without redirecting or throwing
  - Shared by requireAccessPolicy and the API guard so the rules live in one place

File: lib/rbac/api-guard.ts

- authorizeApiRequest(policy)
  - For API route handlers under `app/api/**`, which are NOT covered by the
    `(protected)` layout and must answer `fetch()` with a status, not a redirect
  - Returns `{ ok: true, session }` or `{ ok: false, status: 401 | 403, error }`
  - Do not use requireAuth/requireAccessPolicy in route handlers: they redirect
    to an HTML login page or throw an unhandled 500, and the caller then tries to
    parse that as JSON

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

## Report Studio Permissions

Report Studio is gated at three levels. Note that its pages live under
`(protected)` but its API routes do not — layouts do not guard route handlers or
server actions, so each one authorizes explicitly.

- Page access (`/report-studio`, `/report-studio/[reportId]`): `reports:view` or `reports:manage`
- Read actions (list, tree, read file, manifest), the preview route, and the
  gallery cover routes (`/api/report-studio/[reportId]/thumbnail`,
  `/api/report-templates/[templateId]/thumbnail`): `reports:view` or `reports:manage`
- Write actions (create/rename/delete/write files, save manifest, create/delete
  report, create from template) and the `/report-studio/new` screen: `reports:manage` only
- Definition export (`GET /api/report-studio/[reportId]/archive`) and import
  (`POST /api/report-studio/import`, `POST /api/report-studio/import/inspect`):
  `reports:manage` only
- Report run creation (`POST /api/report-studio/[reportId]/runs`), authenticated
  artifact download (`GET /api/report-runs/[runId]/pdf`), and the legacy PDF
  compatibility route: `reports:export` or `reports:manage`

Definition import/export deliberately does **not** accept `reports:export`.
That permission means "may generate and download a PDF" — generated output —
and `banking-operations` holds it without being able to open Report Studio at
all. Gating archive routes on it would let that role pull down authored report
source it cannot otherwise read. Archives carry source, so they follow the
authoring gate instead. Import is the stricter direction of the two: an archive
is untrusted content that becomes part of a server-rendered report, and it will
carry server-executed code once RS-2 lands `data.js`.

Generated bytes currently live under `public/PDF` by product decision. The
supported download API rechecks export/manage permission. `/PDF/*` also has a
coarse session-cookie middleware gate so unauthenticated static requests are
redirected; as with all middleware protection, detailed RBAC remains in the
route handler. Moving generated output outside `public` remains the long-term
way to eliminate direct static-path access entirely.

Write is gated on `reports:manage` alone and never on `reports:view`, because
report files are executable-adjacent — Nunjucks templates today, and a
server-executed `data.js` under the RS-2 design (see `docs/TODO.md`).

Seeded role coverage:

- `admin` and `template-manager` can view, author, and export reports.
- `banking-operations` holds `reports:export` only — it can export generated output but cannot open or author reports.
- `user-admin`, `banking-maker`, and `banking-checker` have no report access.

The `reports:view` / `reports:manage` permissions are added to existing databases
by migration `20260716140000_add_report_studio_permissions`, not only by seeding —
seeding wipes the database and is not an option for a live deployment.

Report definition import/export introduced **no new permission**, so it needed no
migration: `admin` and `template-manager` already hold `reports:manage`. Note
that no role carries a wildcard — `admin` enumerates every permission explicitly
in `prisma/seed_data/roles.json`. Any new permission therefore reaches an
existing deployment only through both a `roles.json` change and a data migration
granting it; reusing an existing permission is the way to avoid that pair.

## Change Checklist

Before merging auth changes:

1. Run Prisma migration and verify schema sync.
2. Regenerate Prisma client.
3. Run seed if roles or permissions changed.
4. When adding a permission, also ship a data migration that inserts it and
   grants it to the right roles. `prisma/seed_data/*.json` only takes effect on a
   seed, and seeding wipes the database — an existing deployment upgraded without
   the migration will 403 every user out of the new surface. See
   `20260716140000_add_report_studio_permissions` for the pattern.
5. Verify login success and failure paths.
6. Verify protected action permission deny and allow behavior — check both an
   allowed role and a denied one, not just the allowed path.
7. Verify logout revokes session and clears cookie.
7. Verify middleware redirects unauthenticated protected routes.
