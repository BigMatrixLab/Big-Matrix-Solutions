# Store plan: one test product sold through the payment hub

Date: 2026-11-27 · Status: live on big-matrix.com (sandbox run passed locally; Cloudflare set up; first live 10 BDT purchase pending)

## Goal

Add a small store to big-matrix.com with **one product**, the *Big-Matrix Solutions Design
System* (PDF), priced **10 BDT**. It exists to prove, end to end on the live site, that the
SSLCOMMERZ payment path works:

```
/store → /store/design-system → /checkout/design-system → SSLCOMMERZ → /checkout/complete
```

After a successful payment the site tells the buyer that the PDF will be emailed to them. No PDF
is sent by code; the team sends it by hand from Gmail.

## What already exists (checked on 2026-11-27)

| Piece | State |
|---|---|
| Payment hub (`Payment/hub`, Cloudflare Worker + D1) | **Live.** `https://big-matrix.com/payment/health` returns `{"ok":true,"sandbox":false,"configured":true}`, so it is running with **live** SSLCOMMERZ keys. |
| Hub product API | `POST /payment/v1/payments` and `GET /payment/v1/payments/{tran_id}`, HMAC-signed per product. Contract: `Payment/hub/README.md`. |
| BMS site | React + Vite on Cloudflare Pages, pre-rendered (`scripts/prerender.js`), with Pages Functions in `functions/` (`/api/contact` is the pattern to copy). |
| Local Functions in dev | `scripts/dev-api-plugin.js` runs `functions/*` inside Vite on port 3000 and reads `.dev.vars`. |
| Compliance items 1–5 | Done: Terms, Privacy and Refund (7 to 10 working days) links in the footer, About in the footer, registered address in the footer, trade licence `TRAD/DNCC/011096/2026` in `legal.json` / About. |
| Compliance item 6 (checkout checkbox) | **Built by this plan.** |
| Delivery Policy wording | Already says *"licences and download links are sent within 1 working day of payment confirmation"*. The store copy must use that same promise. |

### Cloudflare dashboard (checked read-only on 2026-11-27)

| Item | What's there |
|---|---|
| Pages project | `big-matrix-solutions`, Git `BigMatrixLab/Big-Matrix-Solutions`, branch `main`, auto-deploy on. Custom domain: `big-matrix.com` only (no `www`). Compatibility date `2026-02-12`, no flags. Variables: `MAILTRAP_API_TOKEN` (Secret). **Bindings: none yet.** |
| Hub Worker | `bm-payment-hub-production`, **not connected to Git** (deployed by hand). Routes: `big-matrix.com/payment/*` **and** `big-matrix.com/ipn_listener*`. Compatibility `2026-11-01` + `nodejs_compat`. D1 binding `DB`. |
| Hub variables | `DEMO_ENABLED`, `PUBLIC_BASE_URL`, `SSLCZ_SANDBOX` are plain text, which is fine. **`SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWORD` and `PRODUCT_SCRIPTOR_SECRET` are also plain-text *Variables*, not *Secrets*** (see §7, step 0). |
| D1 | Shown in the dashboard as `bm-payment-hubproduction` (ID `950ef34f-…`, which matches `wrangler.jsonc`; only the display name differs). The `products` table holds only `scriptor`. |

**Note (left as is by decision, 2026-11-27):** the hub's store keys and the Scriptor secret are
plain-text variables. If the hub is ever deployed from the repo with `wrangler deploy`, keep in
mind that this replaces the dashboard's plain-text variables.

`big-matrix.com/ipn_listener*` is **not** stray: it is the IPN URL saved in the SSLCOMMERZ merchant
panel (`https://big-matrix.com/ipn_listener/`), and the live hub forwards it to
`/payment/sslcz/ipn`. That alias was only in the deployed code; it is now in the Payment repo too
(`hub/src/index.ts`, with a test, and the route in `wrangler.jsonc`).

**Open issue (2026-11-27): live payments stay PENDING.** SSLCOMMERZ's live Validation and
Transaction Query APIs answer `APIConnect: FAILED` (authentication failed) for store
`bigmatrix0live`, though the Session API accepts the same keys. The first live purchase
(`BMS261127154215BE53E4`, bKash, 10 BDT) is paid at SSLCOMMERZ but PENDING in the hub. Asked
SSLCOMMERZ (integration@sslcommerz.com) to enable API access. Once fixed, re-run the hub's
reconciliation for that tran_id (POST `tran_id` to `/payment/sslcz/cancel`; the hub asks
SSLCOMMERZ and only marks what SSLCOMMERZ reports) and it becomes PAID.

## Decisions

1. **The store is a hub product**, like Scriptor: slug `store`, `tran_id` prefix `BMS`, secret
   `PRODUCT_STORE_SECRET`. The hub needs no code changes: one new D1 row and one secret.
2. **The price lives on the server.** The browser sends only the item slug and the buyer's
   details. The Pages Function looks up `10.00` from the catalog. This follows the hub rule:
   *never take the amount from the browser*.
3. **No order database on the BMS side.** The order ID is generated in the Pages Function, and
   the hub's D1 `payments` row is the record (customer name, email, phone, status).
4. **No webhook in v1.** The product row has `webhook_url = NULL`. The result page asks the hub
   for the status through a signed GET. To find out who paid and needs the PDF, query D1 (§8)
   or check the SSLCOMMERZ merchant panel. Webhooks and an automatic team email are optional
   Phase 2 work (§10).
5. **Pages → hub uses a service binding** (`HUB`, pointing at `bm-payment-hub-production`).
   A Pages Function calling `fetch("https://big-matrix.com/payment/...")` is a request to its
   own zone, and Cloudflare may route that around the hub's Worker route. A service binding
   avoids the question and is free. The client code falls back to `fetch(PAYMENT_HUB_URL)` when
   no binding exists (local dev, `http://localhost:8787/payment`).
6. **Visibility:** a "Store" link in the footer's Company column and in the sitemap, so
   SSLCOMMERZ reviewers can find a product and a checkout. It stays out of the header nav.
   `/checkout/design-system` and `/checkout/complete` are `noindex`.
7. **Delivery promise:** "We'll email the PDF to *you@…* within 1 working day", matching the
   Delivery Policy.

## 1. Catalog (single source of truth)

`src/data/store.json`, imported by the React pages **and** the Pages Function (as
`legal.json` is shared today):

```json
{
  "currency": "BDT",
  "items": [{
    "slug": "design-system",
    "name": "Big-Matrix Solutions Design System",
    "price": "10.00",
    "format": "PDF",
    "delivery": "Sent to your email within 1 working day of payment confirmation.",
    "summary": "The portable spec for the Big-Matrix visual language: tokens, foundations, components and the porting checklist.",
    "includes": [
      "Design intent and anti-patterns",
      "Layer architecture and full token set",
      "Foundations and component recipes",
      "Responsive strategy, motion and accessibility contract",
      "Component conventions and porting checklist"
    ],
    "testNotice": "Test product used to verify our payment system."
  }]
}
```

The `includes` list mirrors the section headings of `design.md`, which is the product itself.

## 2. Pages (React)

All four use the existing `Layout`, `Breadcrumb`, `Seo` and `bm-*` tokens/components (see
`design.md`), with no new colours or fonts. Styles go in `src/assets/css/sections/store.css`.

| Route | File | Content |
|---|---|---|
| `/store` | `src/pages/Store.jsx` | Heading and one product card (cover, name, "PDF · ৳10.00", **View** button). Indexed. |
| `/store/design-system` | `src/pages/StoreProduct.jsx` (`/store/:slug`, 404 for an unknown slug) | Summary, "What's included" list, format, delivery line, price, a small "Test product" note, and a **Buy now** button to `/checkout/design-system`. Indexed. |
| `/checkout/design-system` | `src/pages/Checkout.jsx` (`/checkout/:slug`; a path, not `?item=`, so pre-rendering and hydration match) | Checkout form (below). `noindex`. |
| `/checkout/complete` | `src/pages/CheckoutComplete.jsx` | Result page (below). `noindex`. |

Register the lazy routes in `src/App.jsx` next to the legal routes.

### Checkout page (`/checkout/design-system`)

Layout: form on the left, order summary on the right; stacked on mobile.

- **Order summary:** product name, "PDF, delivered by email", quantity 1, price ৳10.00,
  **Total ৳10.00**. It is read from `store.json` by slug. An unknown or missing `item` shows a
  "Product not found" message with a link back to `/store`.
- **Fields:** Full name (required, ≤ 100), Email (required, "the PDF will be sent here"),
  Mobile number (required, Bangladeshi format `01XXXXXXXXX`, `+8801…` accepted and
  normalised). Use the same validation and error style as `Contact.jsx`, plus a hidden honeypot
  field.
- **Compliance checkbox (item 6)**, placed directly above the pay button:
  - `<input type="checkbox" required>`, **unchecked on load** and never pre-checked or remembered.
  - Label: *I have read and agree to the [Terms and Conditions], [Privacy Policy] and [Return and
    Refund Policy].*
  - The three links go to `/terms-and-conditions`, `/privacy-policy` and `/refund-policy`, open
    in a new tab (`target="_blank" rel="noopener"`), so the filled form isn't lost.
  - The **Pay ৳10.00** button is `disabled` until the box is checked. Submitting without it
    shows an inline error on the checkbox.
  - The server also rejects any request without `agreed: true` (§3), so the rule can't be
    bypassed.
- **Under the button:** "You'll be taken to SSLCOMMERZ to pay securely. We never see your card
  details." Optional: the SSLCOMMERZ payment-methods banner image.
- **Submit:** `POST /api/store/checkout`, with the button showing "Redirecting to payment…" and
  locked against double clicks. On success, save `{order_id, email}` to `sessionStorage` (for
  display on the result page only), then `window.location.assign(gateway_url)`. On error, show
  the message from the response and re-enable the button.

### Result page (`/checkout/complete?tran_id=…&order_id=…`)

The hub sends the customer here with a 303 after SSLCOMMERZ. The query values **aren't proof
of payment**, so the page asks the server:

1. Pre-rendered in a neutral "Checking your payment…" state. On mount it reads `tran_id` and
   calls `GET /api/store/order?tran_id=…`.
2. Show by `status`:

| Status | Message | Action |
|---|---|---|
| `PAID` | **Payment received.** "Thank you! We'll email the Design System PDF to **you@…** within 1 working day." Then the order ID, transaction ID, amount ৳10.00, and "Questions? contact@big-matrix.com". | Back to store |
| `HOLD` | **Payment received, under review.** "SSLCOMMERZ is verifying this payment. We'll email you once it's confirmed." | Contact link |
| `PENDING` | "Still confirming…" Poll every 3 s for up to 30 s, then: "We're still waiting for the bank. If money left your account, we'll email you once it's confirmed." | Refresh |
| `FAILED` | **Payment failed.** "No money was taken." | Try again (`/checkout/design-system`) |
| `CANCELLED` | **Payment cancelled.** | Try again |
| `ERROR` / 404 / no `tran_id` | "We couldn't find this payment." | Contact link |

3. If the hub reports `sandbox: true`, show a small "Sandbox: no real money" badge so local
   tests are never mistaken for live ones.
4. The email shown comes from `sessionStorage` and is masked if missing (for example, when the
   customer comes back on another device). It is display only.

## 3. Server: Pages Functions

### `server/payment-hub.js` (shared helper, outside `functions/` so it isn't a route)

- `signRequest(secret, ts, method, pathWithQuery, rawBody)`: lowercase hex
  `HMAC-SHA256(secret, ts + "\n" + METHOD + "\n" + path + "\n" + body)` using Web Crypto
  (`crypto.subtle`), which works in both Workers and Node 20.
- `hubFetch(env, method, path, body)`: builds the URL
  `${PAYMENT_HUB_URL}${path}` (path is `/v1/...`; the signed path is the **full** pathname,
  e.g. `/payment/v1/payments`), sets `X-BM-Product: store`, `X-BM-Timestamp`,
  `X-BM-Signature` and `Content-Type`, and sends it through `env.HUB.fetch(...)` if the binding
  exists, otherwise `fetch(...)`. It uses a 15 s timeout.
- `isBdPhone`, `normalisePhone`, `isEmail` and `clean` (copied from `contact.js`, or moved
  here and imported by both).

### `functions/api/store/checkout.js` (`onRequestPost`)

1. Origin check (same `originAllowed` logic as `contact.js`, including the localhost:3000/3001
   dev origins). Otherwise `403`.
2. Body ≤ 4 KB JSON: `{ item, name, email, phone, agreed, website /* honeypot */ }`.
3. Reject if the honeypot is filled (pretend success with `400`), `agreed !== true`, the item
   isn't in `store.json`, or name, email or phone are invalid. Return `400 {ok:false, error, field}`.
4. `order_id = "DS-" + yyyymmdd + "-" + 8 random hex` (matches the hub's `^[A-Za-z0-9._:-]{1,64}$`).
5. `POST /v1/payments` with:
   ```json
   { "order_id": "...", "amount": "10.00",
     "product_name": "Big-Matrix Solutions Design System (PDF)",
     "return_url": "<STORE_SITE_URL>/checkout/complete",
     "customer": { "name": "...", "email": "...", "phone": "01XXXXXXXXX" } }
   ```
   The amount comes from the catalog. `return_url` is built from `env.STORE_SITE_URL` (default
   `https://big-matrix.com`), never from the request host, so it always matches the hub
   allowlist.
6. Map the hub's response:
   - `201` / `200 reused` → `200 {ok:true, order_id, gateway_url}`
   - `400` → `400`: "Please check your details." Log the hub's `detail` server-side only.
   - `401`, `409`, `5xx`, timeout or a missing secret → `502`: "Payment is temporarily
     unavailable. Please try again shortly."
7. Never return or log the secret, and never log the full customer record.

### `functions/api/store/order.js` (`onRequestGet`)

1. `tran_id` must match `^BMS\d{12}[0-9A-F]{6}$` (the hub builds it as prefix +
   `yyMMddHHmmss` + 6 hex, upper-cased, see `newTranId` in `hub/src/payments.ts`), otherwise
   `400`.
2. Signed `GET /v1/payments/{tran_id}`. The hub only returns `store` payments, so another
   product's IDs give 404.
3. Return only `{ok, status, order_id, tran_id, amount, currency, sandbox}`, with
   `cache-control: no-store`.

### Dev bridge: `scripts/dev-api-plugin.js`

- Add `['/api/store/checkout', '/functions/api/store/checkout.js']` and
  `['/api/store/order', '/functions/api/store/order.js']` to `ROUTES`.
- **Fix:** the plugin rebuilds the URL as `http://host${urlPath}` and **drops the query
  string**, so `?tran_id=` would never reach `order.js`. Use `urlPath + req.url` (after
  Connect's prefix strip, `req.url` holds the remainder, including `?…`), keeping `/` handling.

### Config

`.dev.vars.example` gains:

```ini
# Payment hub (store). Local: the hub from Payment/hub running on `npm run dev`.
PAYMENT_HUB_URL=http://localhost:8787/payment
# Same value as PRODUCT_STORE_SECRET in Payment/hub/.dev.vars
PAYMENT_HUB_SECRET=
STORE_SITE_URL=http://localhost:3000
```

Production values go in the Cloudflare Pages dashboard (§7).

## 4. Pre-rendering, sitemap, SEO

- `scripts/generate-sitemap.js`: add `/store` and `/store/design-system` to the static list.
  Optionally add a "Store" line to `llms.txt`.
- `scripts/prerender.js` renders only sitemap URLs; everything else gets `404.html` with a 404
  status. **SSLCOMMERZ lands customers directly on `/checkout/complete`**, so add an
  `unlistedRoutes()` list (`/checkout/complete` + `/checkout/<slug>` per item) that is pre-rendered but kept out
  of the sitemap.
- Both checkout pages use `<Seo noindex />`. Neither reads `window` or `sessionStorage` during
  render (only in `useEffect`), so hydration matches the pre-rendered HTML.
- `public/robots.txt` (generated): add `Disallow: /checkout/` in the generator.

## 5. Footer

`src/components/FooterArea.jsx`: add `{ to: '/store', label: 'Store' }` to `COMPANY_LINKS`
after "Products". The policy and address blocks are unchanged.

## 6. Hub side (`Payment/` repo, no code changes)

- `hub/seeds/production.sql`: append
  ```sql
  INSERT OR REPLACE INTO products (slug, name, tran_prefix, webhook_url, return_origins, active)
  VALUES ('store', 'Big-Matrix Store', 'BMS', NULL, '["https://big-matrix.com"]', 1);
  ```
- `hub/seeds/local.sql`: the same row with
  `'["http://localhost:3000", "http://127.0.0.1:3000"]'` (the hub accepts `http` return URLs only
  in sandbox). For phone testing, add `http://<PC LAN IP>:3000`.
- `hub/.dev.vars.example`: add `PRODUCT_STORE_SECRET=`.
- Leave `production-dashboard.sql` alone: it's a one-time file for an empty database. The new
  row is run on its own (§7, step 1).

## 7. Cloudflare steps: you do these in the dashboard

I don't change anything in Cloudflare. These are the steps for you, in order, after the code is
merged and **before** the BMS deploy goes live.

1. **Add the product row:** Storage & databases → D1 → `bm-payment-hubproduction` →
   **Explore Data → Query**. Paste the single `INSERT OR REPLACE … 'store' …` statement from
   §6 and run it. Check it with `SELECT slug, tran_prefix, return_origins FROM products;`,
   which should show `scriptor` and `store`.
2. **Create the shared secret** on your PC, in PowerShell (no Node needed):
   `$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | % { $_.ToString('x2') })`
   This prints 64 hex characters. Keep it out of chat and out of git.
3. **Hub Worker secret:** Workers & Pages → `bm-payment-hub-production` → Settings →
   Variables and Secrets → **Add** → type *Secret*, name `PRODUCT_STORE_SECRET`, value from
   step 2 → **Deploy**.
4. **Pages variables:** `big-matrix-solutions` → Settings → Variables and secrets (Production):
   - `PAYMENT_HUB_SECRET`: *Secret*, same value as step 2. This is the only required one.
   - `PAYMENT_HUB_URL` and `STORE_SITE_URL`: **don't add them** in production. The code
     defaults to `https://big-matrix.com/payment` and `https://big-matrix.com`. They exist
     only for local runs, in `.dev.vars`.
5. **Pages service binding:** `big-matrix-solutions` → Settings → Bindings → **Add** →
   *Service binding*: variable name `HUB`, service `bm-payment-hub-production`, Production.
6. **Redeploy** the Pages project (push to its branch or *Retry deployment*) so the variables
   and binding take effect.
7. **Smoke checks:** `https://big-matrix.com/payment/health` is still `ok`,
   `https://big-matrix.com/` loads, and `/store`, `/store/design-system` and
   `/checkout/design-system` load (the footer shows a **Store** link).
   `https://big-matrix.com/checkout/complete` (no query) loads and shows
   "We couldn't find this payment", which proves the page and the API answer.
8. **Live test:** buy the product yourself (§9, "Production").

**If Pay shows "Payment is temporarily unavailable":** check the Pages Functions log
(Deployments → latest → **Functions** → *Begin log stream*) for a `[store]` line:
- `PAYMENT_HUB_SECRET is not set` means step 4 is missing.
- `hub refused the payment … status 401` means the two secrets differ, or the `store` row
  is missing (step 1).
- `status 0` means the hub wasn't reached, so check the `HUB` binding (step 5).

If any screen shows a price, Upgrade or Purchase, stop. All of this is on the Free plan.

## 8. Fulfilment (manual, for now)

When a test payment succeeds:

1. Find it: D1 Console (read-only query)
   ```sql
   SELECT tran_id, order_id, status, cus_name, cus_email, created_at
   FROM payments WHERE product = 'store' ORDER BY created_at DESC LIMIT 20;
   ```
   or the SSLCOMMERZ merchant panel (look for a `BMS…` transaction).
2. Send the Design System PDF from Gmail to `cus_email` only if `status = 'PAID'`. For
   `HOLD`, wait for SSLCOMMERZ to clear it.

## 9. Testing

### Local (sandbox, no real money)

0. Install **Node.js 22 LTS** (<https://nodejs.org>), then open a new terminal.
1. `Payment/hub`: `npm install`, then `.dev.vars` (copy of `.dev.vars.example`) with
   **sandbox** store keys, `PRODUCT_DEMO_SECRET` and `PRODUCT_STORE_SECRET`. Then `npm run db:migrate:local`, `npm run db:seed:local` and
   `npm run dev` (port 8787). `npm test` must still pass (32 tests).
2. `Big-Matrix-Solutions`: `.dev.vars` with `PAYMENT_HUB_URL=http://localhost:8787/payment`
   and `PAYMENT_HUB_SECRET` set to the same value. Then `npm run dev` (port 3000).
3. Run through the flow at `http://localhost:3000/store` with card `4111 1111 1111 1111`, any
   future expiry date, CVV `111`:

| # | Case | Expected |
|---|---|---|
| 1 | Pay button with the box unchecked | Disabled; no request sent |
| 2 | `curl` POST with `agreed:false` or `amount:"1"` | `400`; the amount field is ignored |
| 3 | Invalid email or phone | Inline field error |
| 4 | OTP **Success** | `/checkout/complete` → PAID → "We'll email the PDF…" |
| 5 | OTP **Success with risk** | HOLD message |
| 6 | OTP **Failed** | FAILED; *Try again* returns to checkout |
| 7 | ✕ on the gateway | CANCELLED |
| 8 | Open `/checkout/complete?tran_id=BMSfake` | "We couldn't find this payment" |
| 9 | Reload the result page | Same status; no new payment |
| 10 | Legal links in the checkbox label | Open in a new tab; form keeps its values |
| 11 | Mobile width (375 px), dark mode, keyboard only | Usable; checkbox focusable; errors announced |

4. `npm run lint` and `npm run build` (pre-render must include `store.html`,
   `store/design-system.html`, `checkout.html` and `checkout/complete.html`).

### Production (live, real 10 BDT)

After §7: you buy the product yourself on `https://big-matrix.com/store` with your own card or
wallet. Check that the result page shows PAID, the D1 query shows `PAID` with `validated_by`
set, and the merchant panel shows the 10 BDT `BMS…` transaction. Then email yourself the PDF
from Gmail. That completes the test. The 10 BDT is a real charge (it settles to the company,
minus the gateway fee).

## 10. Optional Phase 2 (not in v1)

- **Automatic "new order" email to contact@big-matrix.com** (Mailtrap, already set up for the
  contact form): set the store's `webhook_url` to `https://big-matrix.com/api/store/webhook` and
  add a receiver that verifies `X-BM-Signature` over the raw body. Two things are needed first:
  - The hub webhook payload has no customer email, so it needs an additive `customer` field
    (a hub code change with new tests).
  - The hub → Pages call is same-zone, so it needs either the `global_fetch_strictly_public`
    compat flag on the hub or a verified test.
- **Send the PDF automatically:** a signed, expiring download link in the buyer email, as
  Scriptor does for invoices.
- **Record the checkbox consent** (timestamp, policy versions) once there is an order store.

## Files touched

| Repo | File | Change |
|---|---|---|
| BMS | `src/data/store.json` | new: catalog |
| BMS | `src/pages/Store.jsx`, `StoreProduct.jsx`, `Checkout.jsx`, `CheckoutComplete.jsx` | new |
| BMS | `src/assets/css/bm-store.css` (imported in `src/main.jsx`, so pre-rendered pages are styled before JS loads) | new |
| BMS | `src/components/StoreCover.jsx`, `public/assets/images/store/design-system.svg` | new: product photo. To swap it, drop a file in `public/assets/images/store/` and change `image` in `store.json` |
| BMS | `src/utils/store.js`, `src/utils/structuredData.js` | new helpers; `storeProduct` JSON-LD |
| BMS | `src/App.jsx` | 4 lazy routes |
| BMS | `src/components/FooterArea.jsx` | "Store" link |
| BMS | `server/payment-hub.js` | new: signing + hub client |
| BMS | `functions/api/store/checkout.js`, `functions/api/store/order.js` | new |
| BMS | `scripts/dev-api-plugin.js` | 2 routes + keep the query string |
| BMS | `scripts/generate-sitemap.js`, `scripts/prerender.js` | store URLs; extra noindex routes; robots line |
| BMS | `.dev.vars.example` | hub variables |
| Payment | `hub/seeds/production.sql`, `hub/seeds/local.sql`, `hub/.dev.vars.example` | `store` product row and secret name |

## Build order

1. Payment seeds and `.dev.vars.example` (§6). Run hub tests.
2. Catalog, `server/payment-hub.js`, the two Functions, and the dev-plugin fix (§1, §3).
   Test with `curl` against the local hub.
3. The four pages, CSS, routes and footer (§2, §5).
4. Pre-render, sitemap and robots (§4). Run `npm run build`.
5. The local test matrix (§9).
6. You do the Cloudflare steps (§7). Then deploy, run the live 10 BDT test, and fulfil by hand (§8).
