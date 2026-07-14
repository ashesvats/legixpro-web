# Transactions Module

This document describes the transactions master module for banking statement rows linked to customer records.

## Overview

The Transactions module provides a dedicated protected workspace for reviewing bank statement rows. Each transaction is linked to a customer record through the same business UID stored on the customer master table.

## Data Model

Prisma schema location:

- `prisma/schema.prisma`

Primary entity:

- `Transaction`
  - `customerUid` links to `Customer.uid`
  - `transactionDate` is the primary posting date used for ordering
  - `description` stores the statement narration
  - `referenceNumber` stores a bank reference, UTR, or statement reference
- `TransactionFilter`
  - combines one saved `CustomerFilter` with one transaction-date rule
  - stores the transaction rule as versioned JSON in `definition`
  - tracks created and updated user metadata for shared filter management

Relationship:

- one `Customer` can have many `Transaction` rows
- rows are joined through `Customer.uid` instead of the internal customer record id
- one `CustomerFilter` can be reused by many `TransactionFilter` records

## UI Surface

Page route:

- `app/(protected)/transactions/page.tsx`
- `app/(protected)/transactions/filters/page.tsx`

Main client components:

- `components/transactions/TransactionsScopedSidebar.tsx`
- `components/transactions/TransactionsTable.tsx`
- `components/transactions/TransactionFiltersPanel.tsx`
- `components/transactions/useTransactionFilters.ts`
- `components/customers/useCustomerFilters.ts`

Current page capabilities:

- protected transactions workspace at `/transactions`
- companion filters route at `/transactions/filters` for managing saved transaction filters
- saved-filter management remains available from the transactions workspace sidebar rather than the page header
- left sidebar search scoped to customer UID, customer name, description, and reference
- left sidebar saved-filter selection for applying one `TransactionFilter` to the table
- table columns for transaction date, linked customer UID, description, and reference
- CSV import action from the transactions workspace header for bulk import of transaction rows
- summary totals for transactions and linked customers for the current search result set
- server-backed pagination
- visual saved-filter editor with two sections: customer filter selection and transaction date filtering

## Saved Transaction Filters

A saved transaction filter is a reusable combination of:

- an existing customer filter from the customer master module
- a transaction date condition using one of: on or after, on or before, or between

When a saved transaction filter is selected on `/transactions`, the server applies both pieces together. The customer filter scopes matching customers through the `Transaction.customer` relation, and the transaction date rule scopes rows by `transactionDate`.

## Notes

- The module intentionally mirrors the customer master page layout so users can move between both datasets with the same navigation pattern.
- Transaction filters currently use single selection on the transaction master page because each saved filter already represents a complete customer/date combination.
- CSV transaction imports trim surrounding whitespace from the customer UID, but otherwise preserve it exactly. The value must match an imported `Customer.uid`, including punctuation such as `CUST-0001`.