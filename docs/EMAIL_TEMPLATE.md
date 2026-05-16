# Email Template Module

This document describes the email template module used for MJML-based email design and customer-variable substitution.

## Overview

The email template module provides:

- a dedicated `EmailTemplate` table for storing reusable email templates
- an MJML-based authoring route for email body markup
- subject and body variable substitution using customer data
- a reusable render method that returns compiled HTML and the resolved subject

Current routes:

- `app/email-templates/page.tsx`
- `app/email-templates/create/page.tsx`

## Persistence Model

Prisma schema location:

- `prisma/schema.prisma`

Current `EmailTemplate` fields:

- `name`
- `subject`
- `mjml`
- `html`
- `variableKeys`
- `createdByUserId`
- `updatedByUserId`
- timestamps

`html` stores the latest compiled preview HTML for the saved MJML source. Runtime delivery should still render from stored MJML so customer-specific values are injected on each send.

## Variable Contract

Supported variable root:

- `customer.*`

Current built-in fields:

- `customer.id`
- `customer.uid`
- `customer.firstName`
- `customer.lastName`
- `customer.fullName`
- `customer.email`
- `customer.mobile`
- `customer.whatsapp`
- `customer.source`
- `customer.labelNames`
- `customer.emailOpted`
- `customer.mobileOpted`
- `customer.whatsappOpted`
- `customer.deliveryOpted`
- `customer.createdAt`
- `customer.updatedAt`

Metadata support:

- `customer.metadata`
- any nested metadata path such as `customer.metadata.branch`

Variables use double-brace interpolation in both subject and MJML source:

```txt
Monthly statement for {{customer.fullName}}
```

```xml
<mj-text>Hello {{customer.firstName}}, your source is {{customer.source}}.</mj-text>
```

## Rendering

Server action location:

- `app/actions/email_template_actions.ts`

Reusable render utility location:

- `lib/email-templates/render.ts`

Current render entry points:

- `previewEmailTemplate`
- `renderEmailTemplateWithCustomer`

`renderEmailTemplateWithCustomer` accepts:

- `templateId`
- `customerData`

It returns:

- resolved `subject`
- compiled `html`
- detected `variableKeys`

This is the intended method to reuse later when wiring Nodemailer in workflow execution.

## UI Surface

The create page includes:

- template name
- email subject
- MJML editor textarea
- customer variable catalog
- sample customer JSON editor
- rendered subject and HTML preview

The initial preview uses the latest customer record if one exists; otherwise it falls back to a built-in sample customer payload.