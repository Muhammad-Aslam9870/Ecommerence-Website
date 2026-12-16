# Northline Commerce — enterprise release
## Owner setup
1. Open /admin while signed in with the account that owns the Site.
2. Initialize the sample catalog for testing or add your own products immediately. Sample stock of 10 per item is illustrative, not real inventory.
3. Edit SKU, price, available quantity and upload product photos. Archived products disappear from the storefront.
4. Settings: add WhatsApp and official social profiles, optionally enable NORTH10. Test mode is the default.
5. Place a test order from the storefront with sample information, check it in Orders, then cancel an unpaid test order to restore stock.
6. Payments: use the Bank Alfalah merchant portal to generate an invoice/payment link for the exact reference and amount. Attach the link to an order. For test orders only use a bank sandbox URL. For live orders only use a production bank-hosted link. Verify the bank transaction and reference before marking paid; never enter card numbers or merchant API credentials into Northline.
7. Before launch replace samples, confirm returns/refunds, stock, pricing, delivery, payment merchant setup and legal/privacy terms. Opt into live order requests in Settings; actual public Site access stays unchanged unless the owner requests it.
## Implementation
- Cloudflare D1 central products, customers, orders, order lines, settings, and stock audit history.
- R2 image upload limited to JPG, PNG or WebP (5 MB).
- Owner-only admin server authorization through signed-in account email in the secret ADMIN_EMAIL. Store orders scoped to signed-in Site user ID. CSRF origin validation and server-side pricing.
- Bank Alfalah manual Pay by Link workflow. No automated bank API, webhook, refund execution, card collection, or real card transactions implemented.
- Local automated integration tests use an isolated SQLite database and a fake image storage adapter. No real personal data or payment transaction included in tests.
- Build: node scripts/build-worker.mjs. Tests: node scripts/test-worker.mjs; node scripts/test-store.mjs.

## Source export and hosting
This repository contains NORTHLINE Version 6, including the motion clips, storefront, admin, SQL schema and test scripts. It excludes the original hosting identity, secrets, production database rows and privately uploaded images.

The original backend uses Cloudflare D1, R2 and the ChatGPT Sites trusted identity boundary. **Do not deploy the existing Worker directly as a public Vercel API:** its identity headers are only trustworthy behind the original hosting boundary. Vercel deployment requires a persistent database and image storage adapter, independently verified customer/admin authentication, and runtime environment configuration. Live payment and customer data must not be committed.

Local build: `npm run build`. Local tests: `npm test`, `node scripts/test-store.mjs`, `node scripts/test-motion.mjs`. To configure a separate ChatGPT Sites deployment, copy `.openai/hosting.example.json` to `.openai/hosting.json` and fill in the new hosting project ID.
