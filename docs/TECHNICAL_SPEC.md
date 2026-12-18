# Chill And Spicy Cafe RMS — Technical Specification

## 1. Purpose
A responsive, installable web application for managing a single restaurant initially, designed with a restaurant identifier on business records to support future multi-restaurant SaaS expansion.

## 2. Confirmed requirements
- Restaurant: Chill And Spicy Cafe
- Business: fast foods, biryanis, ice creams, milkshakes, mojitos and related cafe items
- Expected volume: 50–150 orders/day
- Devices: Android, iPhone and Windows desktop/laptop
- Order modes: dine-in, takeaway and delivery
- Dine-in table management: required
- Kitchen display: not in initial scope
- Inventory: automatic recipe-based ingredient deduction
- Accounts: public registration, administrator approval required
- Roles: Admin and User initially; permissions are granular and extensible
- Language: English
- Printer: not currently available; PDF/browser print initially, thermal printer integration later
- GST: unknown; configurable, must be confirmed by owner/accountant before production invoicing

## 3. Roles and access
Admin can manage menu, tables, users, settings, stock, purchases, expenses, reports and authorized bill corrections/refunds. User can view the active menu, create orders and bills, and access only explicitly granted operational capabilities. Public registration always creates a pending User membership. Public metadata must never control role assignment or approval status. Admin provisioning and approval are owner-controlled server/database operations.

## 4. Core modules
1. Authentication and approval
2. Dashboard and analytics
3. Menu categories, products, variants and add-ons
4. POS, dine-in tables, takeaway and delivery orders
5. Bills, split payments, refunds and receipts
6. Inventory items, units, recipes, stock ledger and wastage
7. Suppliers and purchases
8. Expenses and expense categories
9. Reports and audit trail
10. Restaurant settings and GST configuration

## 5. Architecture
- Frontend: React 18, TypeScript, Vite, Tailwind CSS
- UI: responsive PWA; installability and service-worker/offline work planned after core flows
- Backend: Supabase Auth and PostgreSQL; database functions for privileged transactional operations
- Security: RLS, permission helper, role/permission join tables, server-side approval
- Hosting: Cloudflare Pages for frontend; Supabase hosted PostgreSQL/Auth
- Source control: GitHub
- Charts: Recharts; icons: lucide-react

A modular monolith is appropriate at the expected scale. Avoid microservices until there is a demonstrated need.

## 6. Data model principles
- Every tenant-owned record includes restaurant_id directly or through a parent relationship.
- Use UUID primary keys.
- Use NUMERIC for money and quantities; never floating-point for currency.
- Store item name, variant, add-on, unit price, discount and tax snapshots on order lines so historic bills do not change when menu data changes.
- Use soft deactivation for menu items/categories rather than destructive deletion when referenced by historical transactions.
- Inventory is a stock movement ledger; on-hand quantity is derived from movements or maintained by a transactionally updated balance.
- Recipe consumption occurs only once when an order reaches the defined bill/fulfilment event; idempotency keys prevent duplicate deductions.
- Bill issuance, payment posting and recipe consumption must be atomic or safely idempotent.

## 7. Order lifecycle
Draft/open → confirmed → completed; cancellation is a separate authorized action with reason and audit record. Dine-in orders require a table. Takeaway and delivery orders do not. Table availability is derived from active orders, not manually trusted as the only source of truth.

## 8. Inventory lifecycle
Purchase receipt increases stock. Recipe-based sale consumption decreases stock. Wastage and adjustments create explicit movements with reason, actor and timestamp. Recipe units must be convertible to inventory units (e.g. grams/kg, ml/litre). The UI must prevent invalid unit conversions and negative stock policy must be configurable.

## 9. Financial reporting
- Net sales: completed sales less discounts and refunds, excluding output tax where applicable.
- COGS: actual recipe quantities consumed multiplied by the selected inventory valuation method.
- Gross profit: net sales less COGS.
- Operating profit: gross profit less operating expenses.
- Daily P&L is an accrual-style report; cash reconciliation is a separate report.
- Rent and salary allocations must be period-based; do not count a full monthly expense on one arbitrary day.
- Payment method totals are reconciled separately from revenue.

## 10. GST and invoices
GST registration status and tax configuration remain unconfirmed. The system must not assume a tax rate or tax treatment. Support configurable tax components, tax-inclusive/exclusive pricing and invoice details after the owner/accountant confirms the correct scheme and invoice format. Tax settings changes must be audited and must not rewrite issued invoices.

## 11. Non-functional requirements
- Responsive layout for mobile and desktop
- Secure authentication and server-enforced authorization
- Transaction-safe billing and inventory operations
- Audit trail for approvals, refunds, voids, price changes and stock adjustments
- Backups and restore drills before production
- Accessible forms, validation and clear error states
- Performance appropriate for 150 orders/day and 5–10 concurrent users

## 12. Phased delivery
Phase 1: scaffold, auth foundation, schema, RLS foundation and responsive dashboard preview.
Phase 2: secure admin provisioning, approval workflow and permission UI.
Phase 3: menu, variants, add-ons and table management.
Phase 4: POS, orders, bill issuance, payments and receipts.
Phase 5: inventory, recipes, purchase receiving, wastage and atomic stock consumption.
Phase 6: expenses, cash closing, reconciliation and financial reports.
Phase 7: offline support, printer integrations and operational polish.
Phase 8: testing, backup/restore, deployment and handover.

## 13. Phase 1 acceptance criteria
- Project installs and runs locally with Node/npm.
- Static dashboard preview renders on mobile and desktop.
- Login and registration UI are present.
- Supabase client reads only public/anon credentials from environment variables.
- Migration creates the initial schema, seed restaurant, roles and permissions.
- Auth trigger creates a profile and pending User membership.
- RLS is enabled on application tables.
- No public path grants admin role or approval.
- Mock dashboard metrics are clearly identified as preview data.
