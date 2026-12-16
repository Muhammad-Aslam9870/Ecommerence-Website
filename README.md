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
This public repository contains NORTHLINE Version 6, with an additional Vercel-compatible release. It excludes original hosting identity, secrets, production database rows and privately uploaded images. The original ChatGPT-hosted store is unchanged. The original Cloudflare Worker remains available; only its original trusted Sites runtime may supply ChatGPT identity headers.

## Deploy the independent Vercel release
The Vercel release uses an Express serverless entry point, Turso/libSQL for centrally persisted SQLite-compatible commerce data, Google OpenID Connect for verified customer identity, private Vercel Blob storage for uploaded product photos, and database-backed opaque login sessions. The API does not accept external identity headers. The authenticated account's stable Google subject controls owner access; email alone does not grant administration.

### One-time setup
1. Import this repository into Vercel, choose the Express preset (or its detected preset), keep the project root, use Node.js 24.x, and use the repository's build command. The initial deployment can show the storefront design and motion videos before connecting services, but checkout and admin fail closed.
2. Create a **new Turso database** (or a dedicated empty database for this store). Add its database URL and database auth token as Vercel environment variables. The app initializes the commerce and auth schema when it first connects. Do not reuse a production database that is already running another app.
3. Create a **private Vercel Blob store** attached to the project and add its write token. Upload only product photographs intended for public display; product images are served through /media/, not a private-document hosting interface. Vercel release supports JPG, PNG and WebP up to 4 MB to stay within the default serverless request-size limit.
4. In Google Cloud, configure an OAuth Web application with an appropriately published consent screen and the **exact** redirect URL `https://YOUR-VERCEL-HOST/auth/callback`. Add the Google OAuth Client ID and secret to the Vercel project. Google only requests openid/email identity scopes. The app exchanges the authorization code server-side, validates the ID token through Google's SDK, verifies the nonce and verified email, and stores only a hashed random session token for up to seven days.
5. Set `STORE_ORIGIN` to the exact canonical HTTPS origin (no trailing path). Do this after Vercel assigns the domain. See `.env.example` for all variable names. Use different databases/credentials for preview and production; do not enable preview hosts against a production database.
6. Redeploy after setting variables. Sign in with Google and visit `/auth/account`. Copy your own stable Google account ID into the private Vercel variable `ADMIN_GOOGLE_SUB`, then redeploy. Your signed-in account can now open `/admin`. All other accounts are customers, regardless of submitted identity headers or email.
7. In Admin initialize the sample catalog for tests or add real products, set WhatsApp/social links, and test checkout and order cancellation. The initial database is new; the original ChatGPT-hosted site's real products, inventory, orders, customers or uploads are NOT automatically migrated.
8. The deployment has `ENABLE_LIVE_ORDERS=false` by default. Keep it false until actual inventory, merchant setup, policies, privacy notice and delivery information are verified. After approval, the owner must set the environment switch true **and** explicitly enable live orders in Admin. Bank Alfalah remains a manual bank-hosted Pay by Link and verification workflow, not a live payment gateway API. Never put bank card numbers, API secrets or customer data in GitHub.

### Development and checks
- Install exact dependencies: `npm ci` (Node.js 24.x).
- Build original Cloudflare worker: `npm run build`. For ChatGPT Sites, copy `.openai/hosting.example.json` to `.openai/hosting.json` and set a new project ID.
- Build Vercel standalone: `npm run build:vercel`. Generated files in dist/server are ignored in Git and built on install/deployment.
- Full automated regression: `npm run test:all`. Tests use an actual in-memory libSQL database with fake Google/Blob services and an Express HTTP smoke test. They never perform real payments or contact live auth/storage services.
- Before launch: perform an end-to-end check on the actual Vercel domain with the connected Turso DB, Google OAuth, Blob, and a test order; configure auth rate limits/monitoring and data backup/retention appropriate to the business. No live Vercel deployment or real credential-based integration test has been performed yet.

### Official setup references
- https://vercel.com/docs/frameworks/backend/express
- https://docs.turso.tech/
- https://vercel.com/docs/vercel-blob/private-storage
- https://developers.google.com/identity/openid-connect/openid-connect
