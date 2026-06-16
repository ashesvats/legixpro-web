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
- `app/email-templates/[id]/edit/page.tsx`

## Persistence Model

Prisma schema location:

- `prisma/schema.prisma`

Current `EmailTemplate` fields:

- `name`
- `subject`
- `mjml`
- `html`
- `variableKeys`
- `templateVariables`
- `createdByUserId`
- `updatedByUserId`
- timestamps

`html` stores the latest compiled preview HTML for the saved MJML source. Runtime delivery should still render from stored MJML so customer-specific values are injected on each send.

`templateVariables` stores template-level variable definitions as JSON. Each definition currently contains:

- `key`
- `label`
- `type`, currently `string` or `url`

## Variable Contract

Supported variable roots:

- `customer.*`
- `template.*`

Current built-in fields:

- `customer.uid`
- `customer.firstName`
- `customer.lastName`
- `customer.fullName`
- `customer.email`
- `customer.mobile`
- `customer.whatsapp`

Variables use double-brace interpolation in both subject and MJML source:

```txt
Monthly statement for {{customer.fullName}}
```

```xml
<mj-text>Hello {{customer.firstName}}, your email is {{customer.email}}.</mj-text>
```

Template-level variables are defined per email template and use the `template.` root:

```txt
{{template.file_link}}
```

Unsupported variables fail preview and save validation. Template variables must be defined on the template before they can be inserted or rendered.

The customer-level variable contract is also reused by the WhatsApp and SMS template modules so channel mappings remain consistent.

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
- optional `templateData`

It returns:

- resolved `subject`
- compiled `html`
- detected `variableKeys`

This is the intended method to reuse later when wiring Nodemailer into outbound delivery flows.

## UI Surface

The create page includes:

- a name dialog that creates a draft template and redirects to `/email-templates/[id]/edit`

The edit page includes:

- editable template name in the header
- email subject
- header save action
- shadcn Tabs for Designer, Template Variables, and Preview modes
- a dedicated MJML code editor component with toolbar dropdowns for inserting customer variables, template variables, MJML elements, and color attributes
- a template variables tab for adding and editing per-template variables
- a dedicated preview component with rendered subject, detected variables, and compiled HTML output
- a customer selection dialog that renders the preview with the selected customer record

The initial preview uses the latest customer record if one exists; otherwise it falls back to a built-in sample customer payload. Preview rendering automatically refreshes when the Preview tab is opened. Editor state is shared through `stores/emailTemplateCreateStore.ts` so the designer, template variables tab, preview, and customer dialog stay synchronized without passing large prop chains.
