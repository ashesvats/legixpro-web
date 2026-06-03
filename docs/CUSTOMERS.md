# Customers Module

This document describes the customer data module, including persistence, labels, indexed search, and CSV import behavior.

## Overview

The Customers module provides a dedicated workspace area for storing customer identity and contact data. It includes:

- a primary `Customer` table for profile and opt-in data
- a reusable `Label` table for segmentation
- a `CustomerLabel` join table for many-to-many assignment
- a shared `CustomerFilter` table for reusable saved segments backed by JSON
- full-text indexed search across customer name and contact fields
- CSV import with insert and update statistics

## Data Model

Prisma schema location:

- `prisma/schema.prisma`

Primary entities:

- `Customer`
  - `uid` is the required unique business identifier
  - `firstName` and `lastName` are stored separately
  - `fullName` is persisted as the normalized display name and is populated from first and last name during writes/imports
  - `mobile`, `whatsapp`, and `email` store contact values used by search and delivery logic
  - `whatsappOpted`, `mobileOpted`, `emailOpted`, and `deliveryOpted` default to `false`
  - `metadata` stores arbitrary JSON object metadata
  - `createdByUserId` and `updatedByUserId` link changes back to the authenticated user
- `Label`
  - stores a reusable segment name and optional description
- `CustomerLabel`
  - links one customer to one label
  - a customer can have multiple labels
- `CustomerFilter`
  - stores a shared saved filter definition as JSON
  - supports future GUI-based filter editing without changing the persisted query contract
  - tracks creator and last updater when available

## Indexed Search

SQLite full-text search is implemented with an FTS5 virtual table created in:

- `prisma/migrations/20260516195640_customers_module/migration.sql`

Indexed fields:

- `fullName`
- `email`
- `mobile`
- `whatsapp`

The migration also creates insert, update, and delete triggers so the search index stays in sync with the `Customer` table.

Search behavior:

- search terms are tokenized and matched as prefixes
- saved filter definitions are translated into Prisma customer queries
- label, opt-in, and date filter rules are applied consistently whether search is empty or full-text search is active
- when no search term is present, listing falls back to standard Prisma pagination

## Server Actions

Customer actions live in:

- `app/actions/customer_actions.ts`

Implemented actions:

- `listCustomers`
- `listCustomerFilters`
- `createCustomerFilter`
- `listCustomerLabels`
- `createLabel`
- `updateCustomerLabels`
- `importCustomersCsv`

All actions enforce authentication and RBAC via `requireAccessPolicy`.

## CSV Import

The Customers page supports browser-based CSV upload.

Accepted header aliases include common variants of:

- `uid`
- `first_name`
- `last_name`
- `full_name`
- `email`
- `mobile`
- `whatsapp`
- `source`
- `metadata`
- `labels`

Import behavior:

- rows are matched by `uid`
- existing customers are updated
- missing customers are inserted
- unknown labels found in the CSV are created automatically
- invalid rows are skipped and reported in the import summary

Returned import stats include:

- total rows processed
- inserted count
- updated count
- invalid count
- labels created count

## UI Surface

Page route:

- `app/(protected)/customers/page.tsx`

Shared protected shell:

- `app/(protected)/layout.tsx`
- provides the primary workspace sidebar and top navigation shared by protected pages

Main client components:

- `components/customers/CustomersScopedSidebar.tsx`
- `components/customers/CustomersTable.tsx`
- `components/customers/CustomerFiltersPanel.tsx`

Current page capabilities:

- dedicated customers workspace route at `app/(protected)/customers/page.tsx` with no in-page tab switcher
- dedicated filters management sub-route at `app/(protected)/customers/filters/page.tsx`
- filters management is accessed from the shared app sidebar navigation instead of page-level buttons
- filters route uses the same split workspace pattern as customers, with a left saved-filter sidebar and right create/edit viewer
- customer-scoped left sidebar for controls with full-height layout in the customers workspace
- customer data actions such as add/import are rendered in the right-side data pane above the table
- customer search input is located in the left controls sidebar
- saved filters support multi-select and show matching customer counts
- labels support multi-select and show assigned customer counts
- quick search boxes inside sidebar sections for both filter list and label list
- sidebar selections sync to URL query params and refresh customer results
- selected filters and labels are shown on the right side above the customer table
- server-backed pagination
- create shared saved filters from raw JSON in the filters page
- assign labels to customers from table row actions

## Saved Filter JSON Contract

Saved customer filters are versioned JSON documents with a single root group.

Current shape:

```json
{
  "version": 1,
  "root": {
    "type": "group",
    "operator": "and",
    "conditions": [
      {
        "type": "boolean",
        "field": "mobileOpted",
        "operator": "is",
        "value": true
      },
      {
        "type": "labels",
        "operator": "hasAnyOf",
        "labelIds": ["ck_customer_label_id"]
      },
      {
        "type": "date",
        "field": "createdAt",
        "operator": "between",
        "value": {
          "from": "2026-01-01",
          "to": "2026-01-31"
        }
      }
    ]
  }
}
```

Supported rule types in version 1:

- boolean opt-in fields: `mobileOpted`, `emailOpted`, `whatsappOpted`, `deliveryOpted`
- label operators: `hasAnyOf`, `hasAllOf`, `hasNoneOf`
- date fields: `createdAt`, `updatedAt`
- date operators: `onOrAfter`, `onOrBefore`, `between`
- nested groups with `and` or `or`

This contract is intended to remain stable so a future visual rule builder can read and write the same definition format.