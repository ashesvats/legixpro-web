const fs = require('fs');

let schema = fs.readFileSync('prisma/schema.prisma', 'utf8');

// Remove references in User model
schema = schema.replace(/.*createdWorkflowAudiences.*\n/g, '');
schema = schema.replace(/.*updatedWorkflowAudiences.*\n/g, '');
schema = schema.replace(/.*createdWorkflowDocuments.*\n/g, '');
schema = schema.replace(/.*updatedWorkflowDocuments.*\n/g, '');

// Remove references in Template model
schema = schema.replace(/.*workflowDocuments.*\n/g, '');

// Remove models
schema = schema.replace(/model WorkflowAudience \{[\s\S]*?\n\}/g, '');
schema = schema.replace(/model WorkflowDocumentDefinition \{[\s\S]*?\n\}/g, '');

// Remove trailing garbage
schema = schema.replace(/\)\n\s*@@index\(\[updatedByUserId\]\)\n\}/g, '');

fs.writeFileSync('prisma/schema.prisma', schema);