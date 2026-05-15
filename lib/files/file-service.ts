import { ForbiddenError } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type {
  FileAccessEffect,
  FileNode,
  FileNodeAccessRule,
  FileNodeStatus,
  Prisma,
} from '@/lib/generated/prisma/client';
import type {
  FileAccessRuleView,
  FileCapability,
  FileNodeItem,
  FileNodePathItem,
  StorageFileSelectorItem,
  StorageFileSelectorQuery,
  FileUserContext,
} from '@/lib/files/file-types';

type ScopedRule = FileNodeAccessRule & {
  role: { id: string; name: string } | null;
  user: { id: string; email: string } | null;
};

type LineageNode = Pick<FileNode, 'id' | 'name' | 'parentId'> & {
  accessRules: ScopedRule[];
};

type CreateFolderInput = {
  parentId?: string | null;
  name: string;
  metadata?: Prisma.InputJsonValue;
};

type CreateFileReferenceInput = {
  parentId: string;
  name: string;
  storagePath: string;
  mimeType: string;
  extension?: string | null;
  sizeBytes: number;
  checksum?: string | null;
  metadata?: Prisma.InputJsonValue;
};

type UpdateFileMetadataInput = {
  metadata?: Prisma.InputJsonValue;
  name?: string;
};

type GrantAccessInput = {
  fileNodeId: string;
  roleId?: string;
  userId?: string;
  effect: FileAccessEffect;
  canView?: boolean;
  canUpload?: boolean;
  canDownload?: boolean;
  canDelete?: boolean;
  canManage?: boolean;
};

type LogAccessInput = {
  fileNodeId: string;
  userId?: string;
  action: string;
  metadata?: Prisma.InputJsonValue;
};

type PathLookupOptions = {
  expectedType?: FileNode['type'];
};

type ResolvedPathNode = Pick<FileNode, 'id' | 'parentId' | 'type'>;

const CAPABILITY_ORDER: FileCapability[] = ['view', 'upload', 'download', 'delete', 'manage'];
const NODE_PATH_SEPARATOR_PATTERN = /[\\/]/;

function normalizeNodeName(name: string): string {
  const normalizedName = name.trim();

  if (normalizedName.length === 0) {
    throw new Error('File and folder names cannot be empty.');
  }

  if (NODE_PATH_SEPARATOR_PATTERN.test(normalizedName)) {
    throw new Error('File and folder names cannot contain path separators.');
  }

  if (normalizedName === '.' || normalizedName === '..') {
    throw new Error('Reserved path segments are not allowed.');
  }

  return normalizedName;
}

function normalizeNodePath(nodePath: string): string[] {
  const trimmedPath = nodePath.trim();

  if (trimmedPath.length === 0) {
    throw new Error('Path is required.');
  }

  return trimmedPath
    .split(NODE_PATH_SEPARATOR_PATTERN)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0)
    .map((segment) => normalizeNodeName(segment));
}

function hasAnyPlatformPermission(userContext: FileUserContext, required: string[]): boolean {
  return required.some((permission) => userContext.permissions.includes(permission));
}

function requiredPlatformPermissions(capability: FileCapability): string[] {
  switch (capability) {
    case 'view':
      return ['files:view', 'files:manage'];
    case 'upload':
      return ['files:upload', 'files:manage'];
    case 'download':
      return ['files:download', 'files:manage'];
    case 'manage':
      return ['files:permissions', 'files:manage'];
    case 'delete':
      return ['files:manage'];
    default:
      return ['files:manage'];
  }
}

function ruleCapabilityFlag(rule: ScopedRule, capability: FileCapability): boolean {
  switch (capability) {
    case 'view':
      return rule.canView;
    case 'upload':
      return rule.canUpload;
    case 'download':
      return rule.canDownload;
    case 'delete':
      return rule.canDelete;
    case 'manage':
      return rule.canManage;
    default:
      return false;
  }
}

function enabledCapabilities(rule: ScopedRule): FileCapability[] {
  return CAPABILITY_ORDER.filter((capability) => ruleCapabilityFlag(rule, capability));
}

function isRuleRelevant(rule: ScopedRule, userContext: FileUserContext): boolean {
  if (rule.userId && rule.userId === userContext.userId) {
    return true;
  }

  if (rule.role?.name && userContext.roleNames.includes(rule.role.name)) {
    return true;
  }

  return false;
}

function evaluateRules(rules: ScopedRule[], userContext: FileUserContext, capability: FileCapability): boolean | null {
  const relevantRules = rules.filter((rule) => isRuleRelevant(rule, userContext));
  if (relevantRules.length === 0) {
    return null;
  }

  const hasExplicitDeny = relevantRules.some(
    (rule) => rule.effect === 'DENY' && ruleCapabilityFlag(rule, capability),
  );
  if (hasExplicitDeny) {
    return false;
  }

  const hasExplicitAllow = relevantRules.some(
    (rule) => rule.effect === 'ALLOW' && ruleCapabilityFlag(rule, capability),
  );
  if (hasExplicitAllow) {
    return true;
  }

  return null;
}

function principalKey(rule: ScopedRule): string {
  if (rule.userId) {
    return `user:${rule.userId}`;
  }

  if (rule.roleId) {
    return `role:${rule.roleId}`;
  }

  return `rule:${rule.id}`;
}

async function getNodeWithScopedRules(nodeId: string): Promise<LineageNode | null> {
  return prisma.fileNode.findUnique({
    where: { id: nodeId },
    select: {
      id: true,
      name: true,
      parentId: true,
      accessRules: {
        include: {
          role: { select: { id: true, name: true } },
          user: { select: { id: true, email: true } },
        },
        orderBy: [{ createdAt: 'desc' }],
      },
    },
  });
}

async function getNodeLineage(nodeId: string): Promise<LineageNode[]> {
  const lineage: LineageNode[] = [];
  let currentNodeId: string | null = nodeId;

  while (currentNodeId) {
    const node = await getNodeWithScopedRules(currentNodeId);
    if (!node) {
      break;
    }

    lineage.push(node);
    currentNodeId = node.parentId;
  }

  return lineage;
}

async function findPathSegmentNode(parentId: string | null, name: string): Promise<ResolvedPathNode | null> {
  const matches = await prisma.fileNode.findMany({
    where: {
      parentId,
      name,
      status: 'ACTIVE',
    },
    select: {
      id: true,
      parentId: true,
      type: true,
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: 2,
  });

  if (matches.length > 1) {
    throw new Error(`Path segment "${name}" is ambiguous.`);
  }

  return matches[0] ?? null;
}

async function resolveNodePermission(
  nodeId: string,
  capability: FileCapability,
  userContext: FileUserContext,
): Promise<boolean> {
  if (!hasAnyPlatformPermission(userContext, requiredPlatformPermissions(capability))) {
    return false;
  }

  const lineage = await getNodeLineage(nodeId);
  for (const node of lineage) {
    const resolved = evaluateRules(node.accessRules, userContext, capability);
    if (resolved !== null) {
      return resolved;
    }
  }

  return userContext.permissions.includes('files:manage');
}

function toDisplayName(user: { firstName: string | null; lastName: string | null; email: string } | null): string {
  if (!user) {
    return 'Unknown';
  }

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return fullName.length > 0 ? fullName : user.email;
}

function mapNodeItem(
  node: FileNode & {
    uploadedByUser: { id: string; email: string; firstName: string | null; lastName: string | null } | null;
    accessRules: { effect: FileAccessEffect }[];
  },
): FileNodeItem {
  const allowRules = node.accessRules.filter((rule) => rule.effect === 'ALLOW').length;
  const denyRules = node.accessRules.filter((rule) => rule.effect === 'DENY').length;

  return {
    id: node.id,
    type: node.type,
    name: node.name,
    parentId: node.parentId,
    status: node.status,
    sizeBytes: node.sizeBytes,
    mimeType: node.mimeType,
    extension: node.extension,
    uploadedAt: node.uploadedAt,
    updatedAt: node.updatedAt,
    uploadedBy: node.uploadedByUser
      ? {
          id: node.uploadedByUser.id,
          displayName: toDisplayName(node.uploadedByUser),
          email: node.uploadedByUser.email,
        }
      : null,
    accessSummary: {
      allowRules,
      denyRules,
    },
  };
}

function normalizeSelectorExtension(extension: string): string {
  const trimmed = extension.trim().toLowerCase();
  if (!trimmed) {
    return '';
  }

  return trimmed.startsWith('.') ? trimmed : `.${trimmed}`;
}

function normalizeSelectorPath(nodePath: string | undefined): string | null {
  if (!nodePath?.trim()) {
    return null;
  }

  const segments = normalizeNodePath(nodePath);
  return segments.length > 0 ? segments.join('/') : null;
}

async function getLogicalNodePath(nodeId: string): Promise<string> {
  const pathItems: string[] = [];
  let currentId: string | null = nodeId;

  while (currentId) {
    const currentNode: Pick<FileNode, 'id' | 'name' | 'parentId'> | null = await prisma.fileNode.findUnique({
      where: { id: currentId },
      select: { id: true, name: true, parentId: true },
    });

    if (!currentNode) {
      break;
    }

    pathItems.push(currentNode.name);
    currentId = currentNode.parentId;
  }

  return pathItems.reverse().join('/');
}

function mapSelectorItem(node: FileNodeItem, nodePath: string): StorageFileSelectorItem {
  return {
    id: node.id,
    type: node.type,
    name: node.name,
    path: nodePath,
    parentId: node.parentId,
    sizeBytes: node.sizeBytes,
    mimeType: node.mimeType,
    extension: node.extension,
    uploadedAt: node.uploadedAt,
    updatedAt: node.updatedAt,
    uploadedBy: node.uploadedBy,
  };
}

function toRuleView(
  rule: ScopedRule,
  sourceNode: { id: string; name: string },
  isExplicit: boolean,
  effectiveCapabilities: FileCapability[],
  overriddenCapabilities: FileCapability[],
): FileAccessRuleView {
  return {
    id: rule.id,
    fileNodeId: rule.fileNodeId,
    effect: rule.effect,
    canView: rule.canView,
    canUpload: rule.canUpload,
    canDownload: rule.canDownload,
    canDelete: rule.canDelete,
    canManage: rule.canManage,
    user: rule.user,
    role: rule.role,
    scope: isExplicit ? 'EXPLICIT' : 'INHERITED',
    sourceNode,
    effectiveCapabilities,
    overriddenCapabilities,
    isRevokable: isExplicit,
    createdAt: rule.createdAt,
  };
}

async function assertNodeAccess(nodeId: string, userContext: FileUserContext, capability: FileCapability): Promise<void> {
  const hasAccess = await resolveNodePermission(nodeId, capability, userContext);
  if (!hasAccess) {
    throw new ForbiddenError('Access denied for this node.');
  }
}

async function resolvePathNode(nodePath: string, userContext: FileUserContext): Promise<ResolvedPathNode | null> {
  if (!hasAnyPlatformPermission(userContext, requiredPlatformPermissions('view'))) {
    throw new ForbiddenError('Missing files:view permission.');
  }

  const pathSegments = normalizeNodePath(nodePath);
  let currentParentId: string | null = null;
  let resolvedNode: ResolvedPathNode | null = null;

  for (const segment of pathSegments) {
    const nextNode = await findPathSegmentNode(currentParentId, segment);
    if (!nextNode) {
      return null;
    }

    await assertNodeAccess(nextNode.id, userContext, 'view');
    resolvedNode = nextNode;
    currentParentId = nextNode.id;
  }

  return resolvedNode;
}

export async function getRootNodes(userContext: FileUserContext): Promise<FileNodeItem[]> {
  if (!hasAnyPlatformPermission(userContext, requiredPlatformPermissions('view'))) {
    throw new ForbiddenError('Missing files:view permission.');
  }

  const nodes = await prisma.fileNode.findMany({
    where: {
      parentId: null,
      status: 'ACTIVE',
    },
    include: {
      uploadedByUser: {
        select: { id: true, email: true, firstName: true, lastName: true },
      },
      accessRules: {
        select: {
          effect: true,
        },
      },
    },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });

  const visibleNodes: FileNodeItem[] = [];
  for (const node of nodes) {
    const canView = await resolveNodePermission(node.id, 'view', userContext);
    if (canView) {
      visibleNodes.push(mapNodeItem(node));
    }
  }

  return visibleNodes;
}

export async function getFolderById(folderId: string, userContext: FileUserContext): Promise<FileNodeItem> {
  const folder = await prisma.fileNode.findFirst({
    where: {
      id: folderId,
      type: 'FOLDER',
      status: 'ACTIVE',
    },
    include: {
      uploadedByUser: {
        select: { id: true, email: true, firstName: true, lastName: true },
      },
      accessRules: {
        select: {
          effect: true,
        },
      },
    },
  });

  if (!folder) {
    throw new Error('Folder not found.');
  }

  await assertNodeAccess(folder.id, userContext, 'view');
  return mapNodeItem(folder);
}

export async function listFolderChildren(folderId: string, userContext: FileUserContext): Promise<FileNodeItem[]> {
  await assertNodeAccess(folderId, userContext, 'view');

  const children = await prisma.fileNode.findMany({
    where: {
      parentId: folderId,
      status: 'ACTIVE',
    },
    include: {
      uploadedByUser: {
        select: { id: true, email: true, firstName: true, lastName: true },
      },
      accessRules: {
        select: {
          effect: true,
        },
      },
    },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });

  const visibleChildren: FileNodeItem[] = [];
  for (const child of children) {
    const canView = await resolveNodePermission(child.id, 'view', userContext);
    if (canView) {
      visibleChildren.push(mapNodeItem(child));
    }
  }

  return visibleChildren;
}

export async function getNodePath(nodeId: string, userContext: FileUserContext): Promise<FileNodePathItem[]> {
  const pathItems: FileNodePathItem[] = [];
  let currentId: string | null = nodeId;

  while (currentId) {
    const currentNode: Pick<FileNode, 'id' | 'name' | 'parentId'> | null = await prisma.fileNode.findUnique({
      where: { id: currentId },
      select: { id: true, name: true, parentId: true },
    });

    if (!currentNode) {
      break;
    }

    pathItems.push({ id: currentNode.id, name: currentNode.name });
    currentId = currentNode.parentId;
  }

  pathItems.reverse();

  if (pathItems.length > 0) {
    await assertNodeAccess(pathItems[pathItems.length - 1]!.id, userContext, 'view');
  }

  return pathItems;
}

export async function nodePathExists(
  nodePath: string,
  userContext: FileUserContext,
  options?: PathLookupOptions,
): Promise<boolean> {
  const resolvedNode = await resolvePathNode(nodePath, userContext);

  if (!resolvedNode) {
    return false;
  }

  if (options?.expectedType && resolvedNode.type !== options.expectedType) {
    return false;
  }

  return true;
}

export async function getNodeByPath(
  nodePath: string,
  userContext: FileUserContext,
  options?: PathLookupOptions,
): Promise<FileNodeItem | null> {
  const resolvedNode = await resolvePathNode(nodePath, userContext);

  if (!resolvedNode) {
    return null;
  }

  if (options?.expectedType && resolvedNode.type !== options.expectedType) {
    return null;
  }

  return getNodeById(resolvedNode.id, userContext);
}

export async function searchStorageFileSelectorItems(
  input: StorageFileSelectorQuery,
  userContext: FileUserContext,
): Promise<StorageFileSelectorItem[]> {
  if (!hasAnyPlatformPermission(userContext, requiredPlatformPermissions('view'))) {
    throw new ForbiddenError('Missing files:view permission.');
  }

  const query = input.query?.trim().toLowerCase() ?? '';
  const basePath = normalizeSelectorPath(input.basePath);
  const allowedExtensions = new Set((input.allowedExtensions ?? []).map(normalizeSelectorExtension).filter(Boolean));
  const allowedMimeTypes = new Set((input.allowedMimeTypes ?? []).map((mimeType) => mimeType.trim().toLowerCase()).filter(Boolean));
  const includeFolders = Boolean(input.allowFolderSelection);
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);

  const candidates = await prisma.fileNode.findMany({
    where: {
      status: 'ACTIVE',
      type: includeFolders ? undefined : 'FILE',
    },
    include: {
      uploadedByUser: {
        select: { id: true, email: true, firstName: true, lastName: true },
      },
      accessRules: {
        select: {
          effect: true,
        },
      },
    },
    orderBy: input.recentOnly ? [{ updatedAt: 'desc' }, { uploadedAt: 'desc' }, { name: 'asc' }] : [{ type: 'asc' }, { name: 'asc' }],
    take: 300,
  });

  const items: StorageFileSelectorItem[] = [];
  for (const candidate of candidates) {
    const canView = await resolveNodePermission(candidate.id, 'view', userContext);
    if (!canView) {
      continue;
    }

    const node = mapNodeItem(candidate);
    if (node.type === 'FILE') {
      const extension = node.extension?.toLowerCase() ?? '';
      const mimeType = node.mimeType?.toLowerCase() ?? '';
      const hasExtensionFilter = allowedExtensions.size > 0;
      const hasMimeTypeFilter = allowedMimeTypes.size > 0;
      const matchesExtension = hasExtensionFilter && allowedExtensions.has(extension);
      const matchesMimeType = hasMimeTypeFilter && allowedMimeTypes.has(mimeType);
      const matchesFileType = (!hasExtensionFilter && !hasMimeTypeFilter) || matchesExtension || matchesMimeType;

      if (!matchesFileType) {
        continue;
      }
    }

    const nodePath = await getLogicalNodePath(node.id);
    const normalizedPath = nodePath.toLowerCase();
    if (basePath && normalizedPath !== basePath.toLowerCase() && !normalizedPath.startsWith(`${basePath.toLowerCase()}/`)) {
      continue;
    }

    if (query && !node.name.toLowerCase().includes(query) && !normalizedPath.includes(query)) {
      continue;
    }

    items.push(mapSelectorItem(node, nodePath));
    if (items.length >= limit) {
      break;
    }
  }

  return items;
}

export async function readFileNodeTextPreview(fileNodeId: string, userContext: FileUserContext, maxBytes = 64_000): Promise<string> {
  const { readStoredFile } = await import('@/lib/files/file-storage');
  const fileStorage = await getNodeStoragePath(fileNodeId, userContext);
  const bytes = await readStoredFile(fileStorage.storagePath);
  return bytes.subarray(0, maxBytes).toString('utf8');
}

export async function createFolder(input: CreateFolderInput, userContext: FileUserContext): Promise<FileNodeItem> {
  if (input.parentId) {
    await assertNodeAccess(input.parentId, userContext, 'upload');
  } else if (!hasAnyPlatformPermission(userContext, requiredPlatformPermissions('upload'))) {
    throw new ForbiddenError('Missing files:upload permission.');
  }

  const name = normalizeNodeName(input.name);

  const folder = await prisma.fileNode.create({
    data: {
      type: 'FOLDER',
      name,
      parentId: input.parentId ?? null,
      metadata: input.metadata,
      uploadedAt: new Date(),
      uploadedByUserId: userContext.userId,
    },
    include: {
      uploadedByUser: {
        select: { id: true, email: true, firstName: true, lastName: true },
      },
      accessRules: {
        select: {
          effect: true,
        },
      },
    },
  });

  return mapNodeItem(folder);
}

export async function createFileReference(input: CreateFileReferenceInput, userContext: FileUserContext): Promise<FileNodeItem> {
  await assertNodeAccess(input.parentId, userContext, 'upload');

  const name = normalizeNodeName(input.name);

  const file = await prisma.fileNode.create({
    data: {
      type: 'FILE',
      parentId: input.parentId,
      name,
      storagePath: input.storagePath,
      mimeType: input.mimeType,
      extension: input.extension ?? null,
      sizeBytes: input.sizeBytes,
      checksum: input.checksum ?? null,
      uploadedAt: new Date(),
      uploadedByUserId: userContext.userId,
      metadata: input.metadata,
    },
    include: {
      uploadedByUser: {
        select: { id: true, email: true, firstName: true, lastName: true },
      },
      accessRules: {
        select: {
          effect: true,
        },
      },
    },
  });

  return mapNodeItem(file);
}

export async function renameNode(nodeId: string, name: string, userContext: FileUserContext): Promise<void> {
  const canManage = await resolveNodePermission(nodeId, 'manage', userContext);
  if (!canManage) {
    throw new ForbiddenError('Access denied for rename operation.');
  }

  const normalizedName = normalizeNodeName(name);

  await prisma.fileNode.update({
    where: { id: nodeId },
    data: { name: normalizedName },
  });
}

export async function updateFileMetadata(fileId: string, input: UpdateFileMetadataInput, userContext: FileUserContext): Promise<void> {
  const canManage = await resolveNodePermission(fileId, 'manage', userContext);
  if (!canManage) {
    throw new ForbiddenError('Access denied for file metadata update.');
  }

  const normalizedName = typeof input.name === 'string' ? normalizeNodeName(input.name) : undefined;

  await prisma.fileNode.update({
    where: { id: fileId },
    data: {
      name: normalizedName,
      metadata: input.metadata,
    },
  });
}

export async function archiveNode(nodeId: string, userContext: FileUserContext): Promise<void> {
  const canDelete = await resolveNodePermission(nodeId, 'delete', userContext);
  if (!canDelete) {
    throw new ForbiddenError('Access denied for archive operation.');
  }

  await prisma.fileNode.update({
    where: { id: nodeId },
    data: { status: 'ARCHIVED' as FileNodeStatus },
  });
}

export async function grantAccess(input: GrantAccessInput, userContext: FileUserContext): Promise<FileAccessRuleView> {
  const canManage = await resolveNodePermission(input.fileNodeId, 'manage', userContext);
  if (!canManage) {
    throw new ForbiddenError('Access denied for permission update.');
  }

  const sourceNode = await prisma.fileNode.findUnique({
    where: { id: input.fileNodeId },
    select: { id: true, name: true },
  });

  if (!sourceNode) {
    throw new Error('Node not found.');
  }

  const rule = await prisma.fileNodeAccessRule.create({
    data: {
      fileNodeId: input.fileNodeId,
      roleId: input.roleId,
      userId: input.userId,
      effect: input.effect,
      canView: input.canView ?? false,
      canUpload: input.canUpload ?? false,
      canDownload: input.canDownload ?? false,
      canDelete: input.canDelete ?? false,
      canManage: input.canManage ?? false,
    },
    include: {
      role: { select: { id: true, name: true } },
      user: { select: { id: true, email: true } },
    },
  });

  const capabilities = enabledCapabilities(rule);

  return toRuleView(rule, sourceNode, true, capabilities, []);
}

export async function revokeAccess(ruleId: string, userContext: FileUserContext): Promise<void> {
  const rule = await prisma.fileNodeAccessRule.findUnique({
    where: { id: ruleId },
    select: { id: true, fileNodeId: true },
  });

  if (!rule) {
    throw new Error('Rule not found.');
  }

  const canManage = await resolveNodePermission(rule.fileNodeId, 'manage', userContext);
  if (!canManage) {
    throw new ForbiddenError('Access denied for permission update.');
  }

  await prisma.fileNodeAccessRule.delete({ where: { id: ruleId } });
}

export async function listAccessRules(fileNodeId: string, userContext: FileUserContext): Promise<FileAccessRuleView[]> {
  const canManage = await resolveNodePermission(fileNodeId, 'manage', userContext);
  if (!canManage) {
    throw new ForbiddenError('Access denied for listing access rules.');
  }

  const lineage = await getNodeLineage(fileNodeId);
  const seenCapabilitiesByPrincipal = new Map<string, Set<FileCapability>>();
  const rules: FileAccessRuleView[] = [];

  lineage.forEach((node, index) => {
    for (const rule of node.accessRules) {
      const key = principalKey(rule);
      const seenCapabilities = seenCapabilitiesByPrincipal.get(key) ?? new Set<FileCapability>();
      const capabilities = enabledCapabilities(rule);
      const overriddenCapabilities = capabilities.filter((capability) => seenCapabilities.has(capability));
      const effectiveCapabilities = capabilities.filter((capability) => !seenCapabilities.has(capability));

      for (const capability of capabilities) {
        seenCapabilities.add(capability);
      }

      seenCapabilitiesByPrincipal.set(key, seenCapabilities);

      rules.push(
        toRuleView(
          rule,
          { id: node.id, name: node.name },
          index === 0,
          effectiveCapabilities,
          overriddenCapabilities,
        ),
      );
    }
  });

  return rules;
}

export async function getNodeById(nodeId: string, userContext: FileUserContext): Promise<FileNodeItem> {
  const node = await prisma.fileNode.findUnique({
    where: { id: nodeId },
    include: {
      uploadedByUser: {
        select: { id: true, email: true, firstName: true, lastName: true },
      },
      accessRules: {
        select: {
          effect: true,
        },
      },
    },
  });

  if (!node || node.status !== 'ACTIVE') {
    throw new Error('Node not found.');
  }

  await assertNodeAccess(node.id, userContext, 'view');
  return mapNodeItem(node);
}

export async function logAccess(input: LogAccessInput): Promise<void> {
  await prisma.fileNodeAccessAudit.create({
    data: {
      fileNodeId: input.fileNodeId,
      userId: input.userId,
      action: input.action,
      metadata: input.metadata,
    },
  });
}

export async function getNodeStoragePath(fileNodeId: string, userContext: FileUserContext): Promise<{ storagePath: string; mimeType: string | null; name: string }> {
  const node = await prisma.fileNode.findUnique({
    where: { id: fileNodeId },
    select: {
      id: true,
      type: true,
      name: true,
      storagePath: true,
      mimeType: true,
      status: true,
    },
  });

  if (!node || node.type !== 'FILE' || node.status !== 'ACTIVE' || !node.storagePath) {
    throw new Error('File not found.');
  }

  const canDownload = await resolveNodePermission(fileNodeId, 'download', userContext);
  if (!canDownload) {
    throw new ForbiddenError('Access denied for file download.');
  }

  return {
    storagePath: node.storagePath,
    mimeType: node.mimeType,
    name: node.name,
  };
}

export async function listAccessUsers(userContext: FileUserContext): Promise<Array<{ id: string; email: string }>> {
  if (!hasAnyPlatformPermission(userContext, requiredPlatformPermissions('manage'))) {
    throw new ForbiddenError('Missing permission to read access principals.');
  }

  return prisma.user.findMany({
    where: { isActive: true },
    select: { id: true, email: true },
    orderBy: { email: 'asc' },
  });
}

export async function listAccessRoles(userContext: FileUserContext): Promise<Array<{ id: string; name: string }>> {
  if (!hasAnyPlatformPermission(userContext, requiredPlatformPermissions('manage'))) {
    throw new ForbiddenError('Missing permission to read access principals.');
  }

  return prisma.role.findMany({
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
}
