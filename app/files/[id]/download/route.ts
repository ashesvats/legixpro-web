import { NextResponse } from 'next/server';
import { requireAccessPolicy } from '@/lib/auth';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { getFileUserContext } from '@/lib/files/file-user-context';
import { readStoredFile } from '@/lib/files/file-storage';
import { getNodeStoragePath, logAccess } from '@/lib/files/file-service';

type DownloadRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: DownloadRouteContext): Promise<NextResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesDownload);
  const userContext = await getFileUserContext();
  const { id } = await context.params;

  try {
    const { storagePath, mimeType, name } = await getNodeStoragePath(id, userContext);
    const fileBuffer = await readStoredFile(storagePath);

    await logAccess({
      fileNodeId: id,
      userId: userContext.userId,
      action: 'file.downloaded',
    });

    return new NextResponse(new Uint8Array(fileBuffer), {
      headers: {
        'Content-Type': mimeType ?? 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(name)}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Unable to download file.' }, { status: 403 });
  }
}
