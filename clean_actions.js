import * as fs from 'fs';

let content = fs.readFileSync('app/actions/workflow_actions.ts', 'utf8');

// remove imports
content = content.replace(/import \{ buildCustomerFilterWhere, parseFilterDateValue \} from '@\/lib\/customers\/customer-filter-query';\n/, '');
content = content.replace(/import type \{ CustomerFilterDefinition \} from '@\/components\/customers\/customer-filters';\n/, '');
content = content.replace(/import \{ summarizeCustomerFilterDefinition \} from '@\/components\/customers\/customer-filters';\n/, '');
content = content.replace(/import type \{ TransactionFilterDefinition, TransactionFilterDateCondition \} from '@\/components\/transactions\/transaction-filters';\n/, '');
content = content.replace(/import \{\n  transactionFilterDefinitionSchema,\n  validateTransactionFilterDefinitionDates,\n\} from '@\/components\/transactions\/transaction-filters';\n/, '');

// remove functions
content = content.replace(/function buildTransactionDateWhere[\s\S]*?\n\}\n/g, '');
content = content.replace(/function mergeTransactionWhere[\s\S]*?\n\}\n/g, '');

fs.writeFileSync('app/actions/workflow_actions.ts', content);
