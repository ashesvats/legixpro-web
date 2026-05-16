-- Create customer permissions if they do not already exist
INSERT INTO "Permission" ("id", "name", "description", "createdAt")
SELECT lower(hex(randomblob(16))), 'customers:view', 'View customer records, labels, and contact preferences.', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "Permission" WHERE "name" = 'customers:view'
);

INSERT INTO "Permission" ("id", "name", "description", "createdAt")
SELECT lower(hex(randomblob(16))), 'customers:create', 'Create customer records in the customer module.', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "Permission" WHERE "name" = 'customers:create'
);

INSERT INTO "Permission" ("id", "name", "description", "createdAt")
SELECT lower(hex(randomblob(16))), 'customers:update', 'Update customer profiles, labels, and opt-in preferences.', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "Permission" WHERE "name" = 'customers:update'
);

INSERT INTO "Permission" ("id", "name", "description", "createdAt")
SELECT lower(hex(randomblob(16))), 'customers:import', 'Import customer data from CSV files.', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "Permission" WHERE "name" = 'customers:import'
);

INSERT INTO "Permission" ("id", "name", "description", "createdAt")
SELECT lower(hex(randomblob(16))), 'customers:manage', 'Manage the full customer data lifecycle.', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "Permission" WHERE "name" = 'customers:manage'
);

-- Attach customer permissions to the intended roles if they are present
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."name" IN (
    'customers:view',
    'customers:create',
    'customers:update',
    'customers:import',
    'customers:manage'
)
WHERE r."name" IN ('admin', 'user-admin')
  AND NOT EXISTS (
      SELECT 1
      FROM "RolePermission" rp
      WHERE rp."roleId" = r."id"
        AND rp."permissionId" = p."id"
  );

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."name" = 'customers:view'
WHERE r."name" IN ('template-manager', 'banking-maker', 'banking-checker')
  AND NOT EXISTS (
      SELECT 1
      FROM "RolePermission" rp
      WHERE rp."roleId" = r."id"
        AND rp."permissionId" = p."id"
  );

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."name" IN ('customers:view', 'customers:update', 'customers:import')
WHERE r."name" = 'banking-operations'
  AND NOT EXISTS (
      SELECT 1
      FROM "RolePermission" rp
      WHERE rp."roleId" = r."id"
        AND rp."permissionId" = p."id"
  );
