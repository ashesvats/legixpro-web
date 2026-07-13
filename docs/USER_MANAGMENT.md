# User Management

## Purpose

User management in LedgixPro controls who can access the platform, what actions they can perform, and how user activity is tracked for audit and operations.

## Settings Location

- User and role management is available at `/settings`.
- The main sidebar no longer lists Users as a primary navigation item.
- The sidebar footer provides direct Settings and Log out actions without an account popup.
- The previous `/users` route redirects to `/settings` for existing links and bookmarks.

## Access Model

- Authentication uses database-backed sessions and a secure `sessionId` cookie.
- Authorization uses role-based permission assignment.
- A user can have multiple roles, and effective access is the union of granted permissions.
- Permissions are organized around users, templates, files, customers, and banking operations.

## User Lifecycle

- Users are created with email and hashed password credentials.
- Role assignments determine access scope.
- User status can be activated or deactivated.
- User-facing and admin-facing operations are protected through RBAC policies.

## User Activity Tracking

- Activity events are stored in `UserActivityLog`.
- Login and logout are tracked as explicit activity actions.
- The log model supports actor user, optional target user, metadata, IP address, and user-agent context.
- This provides an audit trail for user management and security investigations.

## User Notifications

- Notifications are stored in the `Notification` table.
- Records support type, channel, delivery status, timestamps, and metadata.
- The model is delivery-oriented and supports in-app plus future multi-channel notification flows.

## RBAC Policy Direction

- Read-level user operations use `users:view` or broad `users:manage`.
- Write-level user operations use `users:manage` and granular write permissions (`users:create`, `users:update`, `users:deactivate`).
- Template access aligns to `templates:view` or `templates:manage`.
