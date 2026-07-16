/**
 * Authorization for API route handlers.
 *
 * Route handlers must not use `requireAuth` / `requireAccessPolicy`: those
 * redirect to /login when unauthenticated and throw ForbiddenError when the
 * policy fails. A `fetch()` caller would then receive an HTML login page or an
 * unhandled 500 and try to parse either as JSON. This helper resolves the
 * session without redirecting and reports the outcome, so the handler can
 * answer with a real 401/403 in its own response shape.
 */

import { getCurrentSession } from "@/lib/auth";
import type { AuthSession } from "@/lib/auth.types";
import { sessionSatisfiesPolicy } from "@/lib/rbac/check";
import type { AccessPolicy } from "@/lib/rbac/policies";

export type ApiAuthResult =
  | { ok: true; session: AuthSession }
  | { ok: false; status: 401 | 403; error: string };

export async function authorizeApiRequest(policy: AccessPolicy): Promise<ApiAuthResult> {
  const session = await getCurrentSession({ touchSession: true });

  if (!session) {
    return { ok: false, status: 401, error: "Authentication required." };
  }

  if (!sessionSatisfiesPolicy(session, policy)) {
    return { ok: false, status: 403, error: "You do not have permission to perform this action." };
  }

  return { ok: true, session };
}
