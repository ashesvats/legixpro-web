# Communication Template Modules

This document describes the channel-specific communication template modules introduced for:

- Email templates
- WhatsApp templates
- SMS templates

## Overview

Communication templates now include separate routes per channel:

- `app/email-templates/page.tsx`
- `app/whatsapp-templates/page.tsx`
- `app/sms-templates/page.tsx`

Dashboard quick access includes a dedicated **Communication Templates** section with links to all three modules.

Each list route uses the protected-shell header with a sidebar trigger and single page-title breadcrumb.

## Shared Mapping Contract

All communication channels share customer-level placeholders defined by the email template variable contract:

- `customer.uid`
- `customer.firstName`
- `customer.lastName`
- `customer.fullName`
- `customer.email`
- `customer.mobile`
- `customer.whatsapp`

This keeps variable usage consistent across channel builders.

## WhatsApp Templates

Current implementation is intentionally UI-only and uses local dummy data that represents Facebook template library items.

Key behavior:

- no custom code editor for WhatsApp templates
- templates appear in a dedicated mock Facebook library list route
- each template opens in a separate read-only detail route for review
- placeholder tokens such as `{{1}}`, `{{2}}` are mapped to:
  - customer-level fields (`customer.*`)
  - template-level variables (`template.*`)
- preview rendering resolves mapped values using sample customer data and template variable sample values
- single-template review uses tabs and a WhatsApp-style phone frame preview

Notes:

- no live Facebook API integration yet
- no WhatsApp template edit route yet
- status values are informational placeholders

## SMS Templates

SMS templates are stored in the database and use dedicated list, view, and edit routes.

Key behavior:

- users create a template from a dialog by entering a name, then continue in a dedicated edit page
- templates persist in the database and reopen from the SMS templates list
- a read-only view page supports review before further edits
- users can write plain SMS content directly
- customer-level mappings use `{{customer.*}}` placeholders
- SMS template-level mappings use `{{template.*}}` placeholders
- template variables support both `string` and `url` types
- link values can be injected and are surfaced in preview link detection
- preview rendering highlights unresolved placeholder mappings

## Delivery Scope

This change focuses on authoring and mapping UI only. It does not add message delivery integrations yet.
