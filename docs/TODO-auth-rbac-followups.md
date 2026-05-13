# Auth and RBAC Follow-ups

- Update RBAC policy mappings in `lib/rbac/policies.ts` to use the new expanded permission catalog where granular checks are needed.
- Reconcile login page helper copy in `app/login/page.tsx` with the seeded bootstrap users and passwords.
- Review `app/users/actions.ts` and related UI flows for assumptions that a single broad `users:manage` permission is always sufficient.
- Add runtime writes for `Notification` and `UserActivityLog` once implementation work starts.