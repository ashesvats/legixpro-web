# File Storage and Permissions

This document describes the private file catalog system for LedgixPro.
It is the source of truth for how files are stored, how folder/file metadata is modeled, how ACL is resolved, and how application code should use the file services.

## Architecture Summary

- Physical file bytes are stored outside `public/` under `storage/files/`.
- The database stores metadata and references only, not file contents.
- A single Prisma model, `FileNode`, represents both folders and files.
- Folder hierarchy is modeled by `parentId + name`.
- Permissions use a dual gate:
  - platform permissions such as `files:view`
  - node ACL rules in `FileNodeAccessRule`
- All DB access for the file catalog goes through `lib/files/file-service.ts`.
- Disk I/O goes through `lib/files/file-storage.ts`.
- Server actions in `app/actions/file_actions.ts` orchestrate auth, storage, catalog writes, audit logging, and cache revalidation.
- `checkNodePathExistsAction()` exposes ACL-aware logical path validation for client workflows such as template data-source setup. It delegates to `nodePathExists()` and can constrain the expected node type to `FILE` or `FOLDER`.
- `StorageFileSelector` provides a reusable managed-storage picker. It queries the catalog through `searchStorageFileSelectorItemsAction()` and can be opened globally through the Zustand selector store.

## Core Data Model

File storage is modeled in `prisma/schema.prisma` with these entities:

- `FileNode`
  - one table for folders and files
  - `type` is `FOLDER` or `FILE`
  - `parentId` creates the tree
  - file-only fields include `storagePath`, `mimeType`, `extension`, `sizeBytes`, `checksum`
  - `uploadedByUserId`, `uploadedAt`, `metadata`, `status`
- `FileNodeAccessRule`
  - explicit ACL rows attached to a file or folder
  - scoped to either a `userId` or `roleId`
  - `effect` is `ALLOW` or `DENY`
  - capability flags: `canView`, `canUpload`, `canDownload`, `canDelete`, `canManage`
- `FileNodeAccessAudit`
  - audit trail for actions such as upload, download, rename, permission changes, and archive

Key enums:

- `FileNodeType`: `FOLDER`, `FILE`
- `FileNodeStatus`: `ACTIVE`, `ARCHIVED`, `DELETED`
- `FileAccessEffect`: `ALLOW`, `DENY`

## Storage Model

File bytes live under `storage/files/`.

Implementation: `lib/files/file-storage.ts`

Current behavior:

- ensures `storage/files` exists
- stores uploads under `storage/files/<year>/<month>/<uuid>.<ext>`
- keeps only the generated relative `storagePath` in the database
- computes `sha256` checksum
- records file size and MIME type
- reads files back from disk for download routes

Important rule:

- Renaming a catalog node changes only `FileNode.name`; it does not rename the physical file on disk.
- Catalog names are individual path segments. File and folder names must not contain path separators, and `.` / `..` are rejected as reserved segments.

## Path Lookup and Indexing

- Logical application paths are resolved segment-by-segment through `FileNode(parentId, name)`.
- `nodePathExists()` and `getNodeByPath()` accept slash-delimited paths such as `/Workspace Files/Statements/Q1.pdf`.
- Path resolution checks ACL access on each segment before continuing, so it does not expose inaccessible ancestors.
- `@@unique([parentId, name])` is the primary lookup structure for logical catalog paths.
- `@@index([storagePath])` supports exact lookups by persisted disk-relative file path when needed.

## Service Boundaries

### DB service

File: `lib/files/file-service.ts`

This is the catalog source of truth. UI and server actions should not query Prisma directly for file catalog behavior.

Primary responsibilities:

- explorer reads
  - `getRootNodes(userContext)`
  - `getFolderById(folderId, userContext)`
  - `listFolderChildren(folderId, userContext)`
  - `getNodePath(nodeId, userContext)`
  - `getNodeByPath(nodePath, userContext)`
  - `nodePathExists(nodePath, userContext)`
  - `getNodeById(nodeId, userContext)`
  - `searchStorageFileSelectorItems(input, userContext)`
- catalog mutations
  - `createFolder(input, userContext)`
  - `createFileReference(input, userContext)`
  - `renameNode(nodeId, name, userContext)`
  - `updateFileMetadata(fileId, input, userContext)`
  - `archiveNode(nodeId, userContext)`
- ACL management
  - `grantAccess(input, userContext)`
  - `revokeAccess(ruleId, userContext)`
  - `listAccessRules(fileNodeId, userContext)`
  - `listAccessUsers(userContext)`
  - `listAccessRoles(userContext)`
- download and audit helpers
  - `getNodeStoragePath(fileNodeId, userContext)`
  - `logAccess(input)`

### Disk storage service

File: `lib/files/file-storage.ts`

Responsibilities:

- `ensureStorageRoot()`
- `storeUploadedFile({ file })`
- `readStoredFile(storagePath)`
- `resolveStoredFileAbsolutePath(storagePath)`

### User context helper

File: `lib/files/file-user-context.ts`

- derives `userId`, `roleNames`, and platform permissions from the authenticated session
- used by file actions and routes before calling the file service

## Permission Model

The files module requires both platform permission and node permission.

### Platform permissions

Defined in seed and RBAC policy files.

Current permissions:

- `files:view`
- `files:upload`
- `files:download`
- `files:manage`
- `files:permissions`

Current policy mapping is in `lib/rbac/policies.ts`.

### Node ACL

Node ACL rules live in `FileNodeAccessRule`.

Each rule can target:

- one user
- one role

Each rule carries:

- `ALLOW` or `DENY`
- one or more capabilities

### Resolution order

ACL is resolved in `lib/files/file-service.ts`.

Current behavior:

1. Check required platform permission for the requested capability.
2. Walk the node lineage from current node up to root.
3. On each node:
   - relevant `DENY` for a capability wins immediately
   - otherwise relevant `ALLOW` for a capability wins
4. If no matching rule exists in the lineage:
   - allow only if the user has `files:manage`
   - otherwise deny

This gives child nodes effective override behavior over inherited parent rules.

## Inheritance and Override Visualization

Permissions UI is implemented in `components/files/FilePermissionsDialog.tsx`.

The service returns rule view models with:

- `scope`
  - `EXPLICIT` for rules attached directly to the current node
  - `INHERITED` for rules coming from ancestor folders
- `sourceNode`
  - the folder or file where the rule is defined
- `effectiveCapabilities`
  - capabilities still active for the current node
- `overriddenCapabilities`
  - capabilities shadowed by a closer rule in the lineage
- `isRevokable`
  - only direct rules can be revoked from the current node view

This is the intended model for future ACL UI work. Do not recompute inheritance rules in the component layer.

## Server Action Flow

File: `app/actions/file_actions.ts`

Server actions are the integration layer between auth, storage, catalog, and UI.

### Upload flow

`uploadFileAction(formData)`:

1. enforce platform permission with `requireAccessPolicy`
2. validate target folder and uploaded file
3. build `FileUserContext`
4. call `storeUploadedFile()` to write disk bytes under `storage/files`
5. call `createFileReference()` to create DB metadata
6. call `logAccess()` with `file.uploaded`
7. revalidate affected paths

### Create folder flow

`createFolderAction(input)`:

1. enforce `files:upload` or `files:manage`
2. validate input
3. call `createFolder()`
4. log `folder.created`
5. revalidate explorer paths

### Storage selector flow

`searchStorageFileSelectorItemsAction(input)`:

1. enforce `files:view`
2. validate optional query, base path, file type filters, folder selection, recent-only mode, and limit
3. call `searchStorageFileSelectorItems()` so ACL and logical path handling stay in the file service
4. return selectable items with their catalog path for list views and path-aware workflows

`previewFileHeadersAction(input)` reads a managed file preview through the service/storage boundary and parses the first CSV row for template data-source setup.

### Rename flow

`renameNodeAction(input)`:

1. enforce `files:manage`
2. validate name
3. call `renameNode()`
4. log `node.renamed`
5. revalidate explorer and permissions paths

### Permissions flow

- `grantFileAccessAction(input)` creates ACL rows and logs `access.granted`
- `revokeFileAccessAction(input)` removes direct ACL rows
- `listAccessRulesAction(fileNodeId)` returns explicit and inherited rule views
- `getAccessPrincipalsAction()` returns selectable users and roles

## Routes and UI

Current route surface:

- `/files`
  - root explorer
- `/files/[id]`
  - folder explorer
- `/files/[id]/permissions`
  - ACL management
- `/files/[id]/download`
  - private file download route

Current component surface under `components/files/`:

- `FileExplorer`
- `FileBreadcrumbs`
- `FileToolbar`
- `FileTable`
- `FileNodeRow`
- `FileNodeActions`
- `CreateFolderDialog`
- `UploadFileDialog`
- `RenameNodeDialog`
- `FileDetailsPanel`
- `FilePermissionsDialog`

Client-side selection utilities:

- `lib/files/file-browser-service.ts`
  - opens the browser file or folder picker and normalizes selected files for UI use
- `hooks/useFiles.ts`
  - shared client hook for picker state, clearing selections, and uploading through `uploadFileAction()`
- `components/shared/SelectFile.tsx`
  - shared shadcn-based dialog for selecting local files anywhere in the app
- `components/files/UploadFileDialog.tsx`
  - file explorer upload dialog now composes `SelectFile` instead of owning its own picker logic

## Seeded Bootstrap State

Seeding is implemented in `prisma/seed.ts`.

Current seeded file state:

- creates a root folder named `Workspace Files`
- attaches default ACL rules for seeded roles
- keeps the explorer usable immediately after `npm run prisma:seed`

If roles or files permissions change, update both:

- `prisma/seed_data/permissions.json`
- `prisma/seed_data/roles.json`
- `prisma/seed.ts`

## Extension Rules

When extending the file system, keep these boundaries intact:

1. Do not add direct Prisma file queries in UI components or pages.
2. Do not mix disk I/O into `file-service.ts`.
3. Do not bypass action-level auth and validation.
4. Do not move private files into `public/`.
5. Do not reimplement ACL resolution in the UI.

Preferred extension points:

- new catalog logic: `lib/files/file-service.ts`
- new physical storage behavior: `lib/files/file-storage.ts`
- new authenticated mutations: `app/actions/file_actions.ts`
- new explorer or ACL views: `components/files/*`

## Common Changes

### Add a new file capability

Update all of the following together:

1. `FileCapability` in `lib/files/file-types.ts`
2. Prisma flags in `FileNodeAccessRule` if needed
3. permission resolution helpers in `lib/files/file-service.ts`
4. action-level policy checks in `app/actions/file_actions.ts`
5. permissions UI in `components/files/FilePermissionsDialog.tsx`
6. seed roles and permissions if platform access changes

### Add derived metadata

Examples: CSV headers, tags, parsing results.

Use `FileNode.metadata` for extensible metadata. Keep parsing or enrichment logic outside the explorer UI and persist only the derived values the app needs.

### Change storage layout

If physical disk layout changes:

1. update `lib/files/file-storage.ts`
2. keep `storagePath` as the only DB pointer to physical bytes
3. preserve download behavior in `/files/[id]/download`
4. document migration requirements if old files need relocation

## Operational Checklist

Before merging file storage changes:

1. Run Prisma migration if schema changed.
2. Regenerate Prisma client.
3. Run `npm run prisma:seed` if roles, permissions, or bootstrap folders changed.
4. Verify `/files` root explorer loads.
5. Verify folder navigation works.
6. Verify upload writes to `storage/files` and creates a DB row.
7. Verify rename updates only catalog metadata.
8. Verify download succeeds only for allowed users.
9. Verify inherited and explicit ACL rows render correctly in permissions UI.
10. Verify audit entries are written for important file actions.
