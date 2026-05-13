'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAccessPolicy } from '@/lib/auth';
import type { Prisma } from '@/lib/generated/prisma/client';
import { ACCESS_POLICIES } from '@/lib/rbac/policies';
import { getFileUserContext } from '@/lib/files/file-user-context';
import {
  archiveNode,
  createFileReference,
  createFolder,
  getFolderById,
  getNodeById,
  getNodePath,
  getRootNodes,
  grantAccess,
  listAccessRoles,
  listAccessRules,
  listAccessUsers,
  listFolderChildren,
  logAccess,
  renameNode,
  revokeAccess,
  updateFileMetadata,
} from '@/lib/files/file-service';
import { storeUploadedFile } from '@/lib/files/file-storage';
import type { FileAccessRuleView, FileNodeItem, FileNodePathItem } from '@/lib/files/file-types';

const createFolderSchema = z.object({
  parentId: z.string().cuid().optional(),
  name: z.string().trim().min(1, 'Folder name is required.').max(120, 'Folder name is too long.'),
});

const updateFileMetadataSchema = z.object({
  fileId: z.string().cuid(),
  name: z.string().trim().min(1).max(120).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const archiveNodeSchema = z.object({
  nodeId: z.string().cuid(),
});

const renameNodeSchema = z.object({
  nodeId: z.string().cuid(),
  name: z.string().trim().min(1, 'Name is required.').max(120, 'Name is too long.'),
});

const nodeIdSchema = z.object({
  nodeId: z.string().cuid(),
});

const folderIdSchema = z.object({
  folderId: z.string().cuid(),
});

const grantAccessSchema = z
  .object({
    fileNodeId: z.string().cuid(),
    roleId: z.string().cuid().optional(),
    userId: z.string().cuid().optional(),
    effect: z.enum(['ALLOW', 'DENY']),
    canView: z.boolean().optional(),
    canUpload: z.boolean().optional(),
    canDownload: z.boolean().optional(),
    canDelete: z.boolean().optional(),
    canManage: z.boolean().optional(),
  })
  .refine((value) => Boolean(value.roleId) || Boolean(value.userId), {
    message: 'Select either a user or role for this rule.',
    path: ['roleId'],
  });

const revokeAccessSchema = z.object({
  ruleId: z.string().cuid(),
});

export type ActionResponse<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type FileExplorerData = {
  currentFolder: FileNodeItem | null;
  path: FileNodePathItem[];
  children: FileNodeItem[];
};

function toActionError(error: unknown, fallbackMessage: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
}

export async function getFileExplorerData(folderId?: string): Promise<ActionResponse<FileExplorerData>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesRead);
  const userContext = await getFileUserContext();

  try {
    if (!folderId) {
      const children = await getRootNodes(userContext);
      return {
        success: true,
        data: {
          currentFolder: null,
          path: [],
          children,
        },
      };
    }

    const parsed = folderIdSchema.safeParse({ folderId });
    if (!parsed.success) {
      return { success: false, error: 'Invalid folder id.' };
    }

    const [currentFolder, path, children] = await Promise.all([
      getFolderById(parsed.data.folderId, userContext),
      getNodePath(parsed.data.folderId, userContext),
      listFolderChildren(parsed.data.folderId, userContext),
    ]);

    return {
      success: true,
      data: {
        currentFolder,
        path,
        children,
      },
    };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Unable to load file explorer.') };
  }
}

export async function createFolderAction(input: unknown): Promise<ActionResponse<{ id: string }>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesUpload);

  const parsed = createFolderSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid folder input.' };
  }

  const userContext = await getFileUserContext();

  try {
    const folder = await createFolder(
      {
        parentId: parsed.data.parentId,
        name: parsed.data.name,
      },
      userContext,
    );

    await logAccess({
      fileNodeId: folder.id,
      userId: userContext.userId,
      action: 'folder.created',
      metadata: { parentId: folder.parentId },
    });

    revalidatePath('/files');
    if (parsed.data.parentId) {
      revalidatePath(`/files/${parsed.data.parentId}`);
    }

    return { success: true, data: { id: folder.id } };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to create folder.') };
  }
}

export async function uploadFileAction(formData: FormData): Promise<ActionResponse<{ id: string }>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesUpload);

  const folderId = formData.get('folderId');
  const file = formData.get('file');

  if (typeof folderId !== 'string' || !folderId) {
    return { success: false, error: 'Target folder is required.' };
  }

  if (!(file instanceof File)) {
    return { success: false, error: 'Select a file to upload.' };
  }

  if (file.size <= 0) {
    return { success: false, error: 'Cannot upload an empty file.' };
  }

  const parsedFolder = folderIdSchema.safeParse({ folderId });
  if (!parsedFolder.success) {
    return { success: false, error: 'Invalid target folder.' };
  }

  const userContext = await getFileUserContext();

  try {
    const storedFile = await storeUploadedFile({ file });

    const fileNode = await createFileReference(
      {
        parentId: parsedFolder.data.folderId,
        name: file.name,
        storagePath: storedFile.storagePath,
        mimeType: storedFile.mimeType,
        extension: storedFile.extension,
        sizeBytes: storedFile.sizeBytes,
        checksum: storedFile.checksum,
        metadata: {
          originalName: file.name,
        },
      },
      userContext,
    );

    await logAccess({
      fileNodeId: fileNode.id,
      userId: userContext.userId,
      action: 'file.uploaded',
      metadata: {
        folderId: parsedFolder.data.folderId,
        mimeType: storedFile.mimeType,
        sizeBytes: storedFile.sizeBytes,
      },
    });

    revalidatePath('/files');
    revalidatePath(`/files/${parsedFolder.data.folderId}`);

    return { success: true, data: { id: fileNode.id } };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to upload file.') };
  }
}

export async function archiveNodeAction(input: unknown): Promise<ActionResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesManage);

  const parsed = archiveNodeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid node id.' };
  }

  const userContext = await getFileUserContext();

  try {
    await archiveNode(parsed.data.nodeId, userContext);
    await logAccess({
      fileNodeId: parsed.data.nodeId,
      userId: userContext.userId,
      action: 'node.archived',
    });

    revalidatePath('/files');
    revalidatePath('/files/[id]', 'page');

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to archive item.') };
  }
}

export async function renameNodeAction(input: unknown): Promise<ActionResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesManage);

  const parsed = renameNodeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid rename payload.' };
  }

  const userContext = await getFileUserContext();

  try {
    await renameNode(parsed.data.nodeId, parsed.data.name, userContext);
    await logAccess({
      fileNodeId: parsed.data.nodeId,
      userId: userContext.userId,
      action: 'node.renamed',
      metadata: {
        name: parsed.data.name,
      },
    });

    revalidatePath('/files');
    revalidatePath('/files/[id]', 'page');
    revalidatePath('/files/[id]/permissions', 'page');

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to rename item.') };
  }
}

export async function updateFileMetadataAction(input: unknown): Promise<ActionResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesManage);

  const parsed = updateFileMetadataSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid metadata payload.' };
  }

  const userContext = await getFileUserContext();

  try {
    await updateFileMetadata(
      parsed.data.fileId,
      {
        name: parsed.data.name,
        metadata: parsed.data.metadata as Prisma.InputJsonValue | undefined,
      },
      userContext,
    );

    await logAccess({
      fileNodeId: parsed.data.fileId,
      userId: userContext.userId,
      action: 'file.metadata.updated',
    });

    revalidatePath('/files');
    revalidatePath('/files/[id]', 'page');

    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to update metadata.') };
  }
}

export async function grantFileAccessAction(input: unknown): Promise<ActionResponse<FileAccessRuleView>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesPermissions);

  const parsed = grantAccessSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid access rule payload.' };
  }

  const userContext = await getFileUserContext();

  try {
    const rule = await grantAccess(parsed.data, userContext);
    await logAccess({
      fileNodeId: parsed.data.fileNodeId,
      userId: userContext.userId,
      action: 'access.granted',
      metadata: {
        ruleId: rule.id,
      },
    });

    revalidatePath(`/files/${parsed.data.fileNodeId}/permissions`);
    return { success: true, data: rule };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to grant access.') };
  }
}

export async function revokeFileAccessAction(input: unknown): Promise<ActionResponse> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesPermissions);

  const parsed = revokeAccessSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Invalid access rule id.' };
  }

  const userContext = await getFileUserContext();

  try {
    await revokeAccess(parsed.data.ruleId, userContext);
    revalidatePath('/files/[id]/permissions', 'page');
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to revoke access.') };
  }
}

export async function listAccessRulesAction(fileNodeId: string): Promise<ActionResponse<FileAccessRuleView[]>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesPermissions);

  const parsed = nodeIdSchema.safeParse({ nodeId: fileNodeId });
  if (!parsed.success) {
    return { success: false, error: 'Invalid node id.' };
  }

  const userContext = await getFileUserContext();

  try {
    const rules = await listAccessRules(parsed.data.nodeId, userContext);
    return { success: true, data: rules };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to load access rules.') };
  }
}

export async function getAccessPrincipalsAction(): Promise<ActionResponse<{ users: Array<{ id: string; email: string }>; roles: Array<{ id: string; name: string }> }>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesPermissions);
  const userContext = await getFileUserContext();

  try {
    const [users, roles] = await Promise.all([
      listAccessUsers(userContext),
      listAccessRoles(userContext),
    ]);

    return {
      success: true,
      data: {
        users,
        roles,
      },
    };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to load access principals.') };
  }
}

export async function getNodeForDetailsAction(nodeId: string): Promise<ActionResponse<FileNodeItem>> {
  await requireAccessPolicy(ACCESS_POLICIES.actions.filesRead);

  const parsed = nodeIdSchema.safeParse({ nodeId });
  if (!parsed.success) {
    return { success: false, error: 'Invalid node id.' };
  }

  const userContext = await getFileUserContext();

  try {
    const node = await getNodeById(parsed.data.nodeId, userContext);
    return { success: true, data: node };
  } catch (error) {
    return { success: false, error: toActionError(error, 'Failed to load item details.') };
  }
}
