# Chill And Spicy Cafe RMS

Responsive restaurant management system starter built with React, TypeScript, Vite, Tailwind CSS and Supabase.

## Phase 1 status

Included:
- Responsive desktop/mobile application shell
- Initial dashboard UI with clearly illustrative sample metrics
- Login and registration screens
- Supabase client configuration
- Initial PostgreSQL migration for restaurant, access, menu, tables, orders, billing, payments, inventory, recipes, purchases and expenses
- Pending registration membership workflow
- Initial RLS policies and permission model

Not yet production-complete:
- Admin approval UI and secure first-admin provisioning
- Live dashboard queries and real metrics
- Transactional checkout and stock deduction RPC
- Complete CRUD screens for each module
- Automated backup, offline sync, printer support and tax validation

## Prerequisites

- Node.js 20 or newer
- npm
- A Supabase project

## Run locally

```bash
npm install
cp .env.example .env
```

Set the following values in `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Then run:

```bash
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

Without Supabase environment variables, the app opens in a static dashboard preview. Authentication is not active in preview mode.

## Database setup

For a new Supabase project, open **SQL Editor** and run `supabase/migrations/0001_initial_schema.sql`, or use the Supabase CLI migration workflow.

This migration seeds the restaurant and default roles. It does **not** create an administrator account. Do not make the first user an admin through public registration. The first administrator must be provisioned through the owner-only SQL procedure in `docs/FIRST_ADMIN_SETUP.sql`. Register the owner account first, replace the email placeholder, then run that script manually in Supabase SQL Editor as the project owner.

After migration, test registration with a non-privileged test account. The database trigger creates a `profiles` row and a `restaurant_memberships` row with `pending` status. An administrator approval workflow still needs to be implemented before normal staff onboarding.

## Important security notes

- Never put the Supabase `service_role` key in the frontend or commit it to GitHub.
- Only the Supabase anon/publishable key belongs in the browser environment.
- RLS must remain enabled on all exposed tables.
- Review and test every policy before production use. The initial schema is a development foundation, not a completed security audit.
- The initial dashboard numbers are mock values and must not be used for business decisions.
- Do not use this starter for live billing until checkout, bill numbering, payment recording, inventory consumption and rollback are implemented as atomic database transactions and tested.

## Project structure

```text
chill-spicy-cafe-rms/
├── docs/
│   └── TECHNICAL_SPEC.md
├── src/
│   ├── components/
│   ├── lib/
│   │   └── supabase.ts
│   ├── pages/
│   │   └── App.tsx
│   ├── styles.css
│   ├── main.tsx
│   └── vite-env.d.ts
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql
├── .env.example
├── package.json
└── README.md
```

## Planned next steps

1. Provision the first owner/admin securely.
2. Implement pending-user approval and role assignment screens.
3. Connect dashboard cards to real database queries.
4. Implement menu and dining-table management.
5. Implement order, bill and payment transactions.
6. Implement recipe-based stock deduction with concurrency-safe database functions.
