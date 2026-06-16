UPDATE "Notification"
SET "type" = 'SYSTEM'
WHERE "type" = 'WORKFLOW';

DELETE FROM "RolePermission"
WHERE "permissionId" IN (
  SELECT "id"
  FROM "Permission"
  WHERE "name" IN ('workflows:view', 'workflows:initiate', 'workflows:manage', 'workflows:approve')
);

DELETE FROM "UserRole"
WHERE "roleId" IN (
  SELECT "id"
  FROM "Role"
  WHERE "name" = 'workflow-manager'
);

DELETE FROM "Permission"
WHERE "name" IN ('workflows:view', 'workflows:initiate', 'workflows:manage', 'workflows:approve');

DELETE FROM "Role"
WHERE "name" = 'workflow-manager';

DROP TABLE IF EXISTS "WorkflowAudience";
DROP TABLE IF EXISTS "WorkflowDocumentDefinition";
DROP TABLE IF EXISTS "WorkflowDefinition";
