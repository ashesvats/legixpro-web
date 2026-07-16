-- Add the Report Studio permissions and grant them to the roles that should
-- hold them.
--
-- This is a DATA migration, not a schema change. Report Studio is now gated on
-- `reports:view` / `reports:manage` (lib/rbac/policies.ts). Those names are
-- declared in prisma/seed_data/permissions.json, but seeding wipes the database
-- and is not an option for an existing deployment — without this migration every
-- user would get a 403 on /report-studio after upgrading.
--
-- Ids are opaque TEXT, so fixed literals are used instead of cuids to keep the
-- migration deterministic and re-runnable.
--
-- `reports:export` already exists and is left as-is; it now gates PDF generation.

INSERT OR IGNORE INTO "Permission" ("id", "name", "description")
VALUES
  ('perm_reports_view', 'reports:view', 'Open Report Studio and read report files, data, and previews.'),
  ('perm_reports_manage', 'reports:manage', 'Author reports: create, edit, rename, and delete report files and folders.');

-- Grant to the roles that own report authoring. Selecting the role id by name
-- keeps this correct regardless of the cuids in any given deployment; the
-- INSERT is a no-op where the role does not exist.
INSERT OR IGNORE INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."name" IN ('admin', 'template-manager')
  AND p."name" IN ('reports:view', 'reports:manage');

-- template-manager authors reports, so it also needs to export them.
INSERT OR IGNORE INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."name" = 'template-manager'
  AND p."name" = 'reports:export';
