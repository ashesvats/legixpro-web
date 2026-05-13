import { requireAuth } from '@/lib/auth';
import type { FileUserContext } from '@/lib/files/file-types';

export async function getFileUserContext(): Promise<FileUserContext> {
  const session = await requireAuth({ touchSession: true });

  return {
    userId: session.user.id,
    roleNames: session.roles,
    permissions: session.permissions,
  };
}
