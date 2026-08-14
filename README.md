This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Project Introduction

LedgixPro is an enterprise document generation platform for banking. It turns a bank's customer and transaction data into rendered PDF documents — statements, compliance reports, and similar structured financial output — without hardcoding a new generator for every document format.

The platform is deployed per bank by a Forward Deployed Engineer (FDE), who owns the bank-specific data pipeline and report authoring. See `docs/APP_CUSTOMIZATION.md` for that ownership model.

## Modules

- **Masters** — the canonical data the platform renders from.
  - **Customers** (`/customers`) — customer records with labels, indexed full-text search, saved filters, and browser-based CSV import.
  - **Transactions** (`/transactions`) — transaction records linked to customers by UID, with search and saved filters.
- **Files** (`/files`) — private file catalog with per-node access rules and audit logging.
- **Report Studio** (`/report-studio`) — the report authoring and PDF generation module. Each report is a real folder of files (Nunjucks templates, CSS, JSON data) edited in-app, previewed as HTML, and rendered to PDF via Paged.js and headless Chromium. See `docs/REPORT_STUDIO_PLAN.md`.
- **Communication Templates** — Email (MJML), SMS, and WhatsApp message templates sharing a common customer-variable mapping. See `docs/COMMUNICATION_TEMPLATE.md`.
- **Settings / Users** — accounts, roles, and permissions. See `docs/AUTHENTICATION.md`.

## Architecture

Built with Next.js (App Router, server-first), React, TypeScript, shadcn/ui, TailwindCSS, Zustand, and Prisma. Mutations live in `app/**/actions.ts`; authorization routes through the centralized RBAC helpers in `lib/rbac`. Reports are stored as real files on disk rather than as database blobs, so the same surface serves both the in-app editor and any future AI-assisted authoring.

## Local development

Local development uses PostgreSQL in Docker. Copy `.env.example` to `.env`, then start the database and initialize Prisma:

```bash
npm run db:up
npm run prisma:migrate
npm run prisma:generate
npm run prisma:seed
npm run dev
```

The application reads its database connection from the required `DATABASE_URL` environment variable. Stop PostgreSQL with `npm run db:down`.

## Documentation

`docs/CONTENT_INDEX.md` indexes the per-domain documentation. Start there.
