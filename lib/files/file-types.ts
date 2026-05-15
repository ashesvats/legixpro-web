import type { FileAccessEffect, FileNodeStatus, FileNodeType } from '@/lib/generated/prisma/client';

export type FileCapability = 'view' | 'upload' | 'download' | 'delete' | 'manage';

export type FileAccessRuleScope = 'EXPLICIT' | 'INHERITED';

export type FileUserContext = {
  userId: string;
  roleNames: string[];
  permissions: string[];
};

export type FileNodeItem = {
  id: string;
  type: FileNodeType;
  name: string;
  parentId: string | null;
  status: FileNodeStatus;
  sizeBytes: number | null;
  mimeType: string | null;
  extension: string | null;
  uploadedAt: Date | null;
  updatedAt: Date;
  uploadedBy: {
    id: string;
    displayName: string;
    email: string;
  } | null;
  accessSummary: {
    allowRules: number;
    denyRules: number;
  };
};

export type FileNodePathItem = {
  id: string;
  name: string;
};

export type StorageFileSelectorItem = {
  id: string;
  type: FileNodeType;
  name: string;
  path: string;
  parentId: string | null;
  sizeBytes: number | null;
  mimeType: string | null;
  extension: string | null;
  uploadedAt: Date | null;
  updatedAt: Date;
  uploadedBy: FileNodeItem['uploadedBy'];
};

export type StorageFileSelectorQuery = {
  query?: string;
  basePath?: string;
  allowedExtensions?: string[];
  allowedMimeTypes?: string[];
  allowFolderSelection?: boolean;
  recentOnly?: boolean;
  limit?: number;
};

export type FileAccessRuleView = {
  id: string;
  fileNodeId: string;
  effect: FileAccessEffect;
  canView: boolean;
  canUpload: boolean;
  canDownload: boolean;
  canDelete: boolean;
  canManage: boolean;
  user: { id: string; email: string } | null;
  role: { id: string; name: string } | null;
  scope: FileAccessRuleScope;
  sourceNode: { id: string; name: string };
  effectiveCapabilities: FileCapability[];
  overriddenCapabilities: FileCapability[];
  isRevokable: boolean;
  createdAt: Date;
};
