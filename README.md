# RK Paw Budget

A personal and couples’ budget tracker using Supabase and Chart.js.

## Local development

Serve this directory with a static HTTP server, for example by running `python -m http.server 8000`. Open `http://localhost:8000`. The website loads its browser libraries from CDNs. Vercel serves the same directory without a build step.

The Supabase URL and public client key are configured in `js/supabase.js`. For development with persistent test records, use a separate Supabase project with the matching database schema and access policies. This repository does not include the deployed schema.

## Project structure

- `index.html` contains the page structure, forms and dialogs.
- `styles/app.css` contains the theme and responsive layout rules.
- `js/finance.js` handles local calendar dates and account balance calculations.
- `js/supabase.js` contains the client configuration and database helpers.
- `js/dashboard.js` builds the Overview from budgets, goal contributions and account entries.
- `js/app.js` contains the remaining page controllers, state and workflows.

The browser loads these as classic scripts in the order declared in the HTML. Keep that order when changing entry points.

## Verification

Run `node --test tests/finance.test.cjs` from this directory. The tests use synthetic records.

For a manual dashboard check, record an account income and an account expense this month and check the cash-flow chart against the account history. Add budget expenses for each partner and verify the spending summary includes both partners and every category. Account cash flow and budget spending have different scopes.

## Installment payments

Apply `supabase/migrations/202612170001_installment_payments.sql` to the matching Supabase database before deploying this website version. It adds a nullable request ID to payment history and two PostgreSQL functions. Both run with the signed-in user's database permissions. The existing access policies must allow owners to read and update their installments, manage their payments, and create or delete their linked expenses. Existing expense triggers continue to handle budget totals.

Recording or undoing a payment commits the history row, installment count, and optional expense together. A retry from the open payment dialog reuses the request ID. Historical payments without an expense ID cannot identify a corresponding expense, so Undo only reverses the payment record and count for those entries.

For database regression testing, make `@electric-sql/pglite` available to Node and run `node --test tests/installment-database.cjs`. For the offline browser workflow, provide Playwright and Edge and run `node --test tests/installment-browser.cjs`.
