/**
 * Pure policy evaluation, decoupled from how a caller reacts to a failure.
 *
 * `requireAccessPolicy` (lib/auth.ts) redirects to /login when there is no
 * session and throws ForbiddenError when the policy fails — the right
 * behavior for pages and server actions, but wrong for API route handlers,
 * which must answer a `fetch()` with a real 401/403 status instead of an
 * HTML redirect or an unhandled 500. Route handlers evaluate the policy
 * through this helper and build their own response.
 */

import type { AuthSession } from "@/lib/auth.types";
import type { AccessPolicy } from "@/lib/rbac/policies";

export function sessionSatisfiesPolicy(session: AuthSession, policy: AccessPolicy): boolean {
  if (policy.anyRoles && policy.anyRoles.length > 0) {
    const hasAnyAllowedRole = policy.anyRoles.some((role) => session.roles.includes(role));
    if (!hasAnyAllowedRole) {
      return false;
    }
  }

  if (policy.anyPermissions && policy.anyPermissions.length > 0) {
    const hasAnyAllowedPermission = policy.anyPermissions.some((permission) =>
      session.permissions.includes(permission),
    );
    if (!hasAnyAllowedPermission) {
      return false;
    }
  }

  if (policy.allPermissions && policy.allPermissions.length > 0) {
    const hasAllRequiredPermissions = policy.allPermissions.every((permission) =>
      session.permissions.includes(permission),
    );
    if (!hasAllRequiredPermissions) {
      return false;
    }
  }

  return true;
}
