# OpenAPI gap report — staging backend vs. frontend `staging` branch

- **Backend spec source:** live staging OpenAPI at `https://zemen-service-backend-staging-558278833956.europe-west4.run.app/openapi.json` (fetched 2026-12-15, HTTP 200).
- **Frontend source:** `staging` branch (`842d31e`), exported read-only to a temp folder. The checked-out branch at audit time was `telebirr-issues-fix`, not `staging`; `staging` is the branch with the backend-mode API layer (`lib/backend/*`, `NEXT_PUBLIC_DATA_MODE=backend`).
- **Auth:** Bearer JWT in `Authorization` via `apiFetch(..., { auth: true })`; staging spec declares `HTTPBearer` on protected operations.
- **No application files were changed.** Only this report was written. It holds two checks: 15 Dec 2026 (baseline) and 25 Dec 2026 (current).

---

## Re-check 29 Dec 2026 (backend `main` sync + admin cross-check)

### What each app runs

| App | Deployed code | Branch state |
|---|---|---|
| Backend staging | `main@310874a` (28 Dec) | Local `staging` branch is 73 commits behind `main`; ignore it |
| Web staging | `staging@a5f7927` | Naming trap: web `main` (`4dac680`) is the old Supabase-direct code; `staging` holds the backend client and is the deployed branch |
| Admin staging | `staging@73b77ab` | In sync with its origin |

Live spec grew to 288 paths / 377 operations. New since 25 Dec: `/customers/me/documents`, `/admin/customers/{id}/documents*`, `PATCH /admin/settings/{setting_id}`.

### Breaks found and fixed (uncommitted)

1. **FCM token for customers was 404.** Web called `PUT /customers/me/fcm-token`; that route does not exist (404 on both GET and PUT). `PATCH /customers/me` accepts `fcmToken`. Fixed in `services/auth/verificationApi.ts`. Provider path (`PUT /providers/me` with `fcmToken`) is correct: `ProviderPatch` uses camelCase aliases.
2. **Admin settings save deleted stored secrets.** `GET /admin/settings` strips keys matching secret/private/password/token/webhook, and `PATCH /admin/settings/{id}` replaced the whole row, so saving the payment section erased the Chapa secret key stored in `app_settings.payment`. Fixed in backend `SettingsAdminService.update_setting`: existing secret keys are kept when the payload omits them. Test added in `test/test_services/test_settings_service.py`.

### Cross-check results (web vs admin)

- Settings: admin writes ids `settings`, `policy`, `payment`, `contact_us`, `admin_commission`, `status`, `constant` through `PATCH /admin/settings/{id}` with `{ data }`. Web reads the same sections through `GET /config/settings/{id}`. Keys match. OK after fix 2.
- Booking status vocabulary differs: web (`lib/booking-status.ts`) has `cancelled` and no `admin_paid`; admin (`lib/booking-statuses.ts`) has `admin_paid` and no `cancelled`. Backend `admin/bookings.py` `BookingStatus` Literal matches admin. So admin cannot filter cancelled bookings, and a `cancelled` value sent to the admin list returns 422.
- Provider status changes used by web (`in_progress`, `on_the_way`, `pending_extra_payment`, `pending_approval`) are all allowed by `PROVIDER_BOOKING_TRANSITIONS`.
- Tax: backend stopped adding country tax to booking pricing (`dece4a0`). Web only reads `/config/taxes` on the provider taxes page. No mismatch.

### Still open (backend must provide)

| Route | Live | Used by |
|---|---|---|
| `GET /admin/bookings/cycle-reminders` | missing | admin `CycleRemindersBoard` (marked "API pending" in UI) |
| `POST /admin/bookings/{id}/cycle-reminders/send` | 404 | admin `CycleRemindersBoard` (marked "API pending" in UI) |
| `GET/POST/DELETE /admin/bookings/{id}/documents` | 404 | admin `BookingHistoryDocsPanel` (marked "API pending" in UI) |
| `cancelled` in admin `BookingStatus` Literal | missing | admin booking status filter |
| Document `GET /bookings/{id}` and `POST /bookings` | hidden, works | web provider booking read, extra charge, recurring advance |

Backend branches not merged into `main`: `feat/cycle-reminders-cron` (the reminder endpoints), `feat/booking-hire-stage-kanban`, `feat/admin-booking-ops-gaps`, `fix/job-request-create-pending`, `sms-on-admin-create`. That is why the three admin routes above are 404 on staging.

### Checks run

- Backend: `uv run pytest test/test_services/test_settings_service.py -q` -> 9 passed.
- Web: `npx tsc --noEmit` -> exit 0.
- Signed-in flows were not run (no staging login).

---

## Re-check 25 Dec 2026 (superseded, kept as history)

### Can I access staging?

| Target | Result |
|---|---|
| Backend `https://staging.api.zemenservice.com` | 200; `/api/v1/health` -> `{"status":"ok","environment":"STAGING"}` |
| Backend OpenAPI | 200, 363 operations / 277 paths, 350 schemas |
| Web app `https://zemen-service-frontend-staging-558278833956.europe-west4.run.app` | 200; home page renders; `/api/v1/*` proxy returns live data (`/catalog/services` 200, `/config/languages` 200, `/payments/taxes` 200) |

- Method: static scan of `staging` branch `249264f` (418 `apiFetch`/`fetch` call sites) against the live spec, then a live probe of every  ts`; `app/api/pay/verify/route.ts` (Telebirr initial payment) |
| `GET /api/v1/bookings/{id}` | 401 (exists) | `fetchBookingById`, `updateBookingFields`, recurring period advance, `app/api/pay/verify/route.ts` |
| `POST /api/v1/bookings/recurring-cycle-due/scan` | 200 `{"status":"ok","flagged_count":0}` | `services/recurring/recurringApi.ts` |

So the 15 Dec line "root booking routes return 404 on staging" is wrong for these three. They still work. The risk is different: they are undocumented, so no contract test covers them and they can vanish without warning.

### Fixed since 15 Dec (no action)

- Signup and OTP payloads use camelCase in backend mode.
- Bookings, jobs and offers use the `/customers/me/*` and `/providers/me/*` routes; `assign-handyman` sends `handymanId`.
- Customer cancel/complete proxies point to `/customers/me/bookings/{id}/*`.
- Provider service write uses lowercase `type: "fixed"`, `allows_custom_offer` and image objects; `mapServiceRow` reads image objects and top-level category names.
- Storage `folder` is a query parameter.
- Customer avatar reads `profilePic`; FCM token uses `PATCH /customers/me`; signup phone check uses `/auth/password/reset/check-phone` (`/customers/check-phone` is 404, correctly unused).
- Chapa booking payment uses `/payments/chapa/initialize` (the admin route is no longer called).
- Provider earnings use `/providers/me/bookings/earnings/monthly`.

### Open gaps

1. **The three hidden booking routes must be in the schema, or replaced.** Ask backend to document them and add a contract test. `GET /providers/me/bookings/{id}` already exists and can replace the provider-side `GET /bookings/{id}`.
2. **No documented booking update route.** Extra charge and recurring period advance are written through the hidden `POST /bookings` upsert with `providerId`. Ask for `PATCH /providers/me/bookings/{id}` (or `PATCH /admin/bookings/{id}` for admin edits).
3. **Booking create contract is split.** `POST /customers/me/bookings` accepts only `serviceId`, `bookingDate`, `bookingAddress`, `description`, `quantity`, `coupon` (string), `paymentType`. The old checkout path needs `providerId`, `price`, `subTotal`, `totalAmount`, `discount`, `postJob`, `serviceDetails`, `paymentStatus`, which only the hidden `POST /bookings` accepts. Decide one route per ADR 0001.
4. **Telebirr initial payment needs one idempotent call.** `app/api/pay/verify/route.ts` does create-then-fetch-then-mark against the hidden routes. Ask for `POST /payments/telebirr/verify` (or a booking create) that creates the booking once per `tx_ref`.
5. **Spec is stale against the deployment.** Regenerate it from the running service and add a check that fails when a frontend-called path is absent.

### Backend routes with no caller in this app (verified by text search)

| Route | Note |
|---|---|
| `GET /config/languages`, `/config/currencies`, `/config/currency`, `/config/coupons` | UI reads codes from local files / settings |
| `GET|POST|DELETE /wallet/payment-methods`, `POST /wallet/withdrawals/{id}/cancel` | provider bank methods are used instead |
| `POST /storage/upload-batch`, `DELETE /storage/delete` | single-file `/storage/upload` is used |
| `GET /payments/status`, `GET /payments/chapa/banks`, `GET /payments/taxes` | `GET /config/taxes` is used |
| `POST /chats/send` | thread messages use `POST /chats/{peer_id}/messages` |
| `GET /documents/catalog`, `GET /health` | not needed by the UI |
| `GET /providers/me/bookings/{id}`, `GET /providers/me/offers/{id}`, `GET /customers/me/offers/{id}` | lists carry the needed fields |
| `DELETE /customers/me/bookings/{id}/unpaid` | no UI action yet |
| `/telegram/*`, `/admin/*`, legacy `/sms/*` | other apps (admin, bots) |

The remaining operations in the spec have a caller. Dynamic path templates (`/providers/me/offers/${id}/${action}`, PATCH/DELETE by id) look uncalled to a static scan but are used.

---

## Executive Summary (15 Dec 2026 baseline)

| Metric | Count |
|---|---|
| Staging paths | 275 |
| Staging operations (GET/POST/PUT/PATCH/DELETE) | 360 |
| Staging component schemas | 350 |
| Frontend `fetch`/`apiFetch` call sites scanned | 104 (62 matched live spec, 30 did not match, 3 method/symbol artifacts, 9 internal Next.js routes) |
| Distinct frontend backend calls matched to live spec | 50 |
| Saved local spec `docs/api/openapi-staging.json` | **stale** — 354 ops; missing the moved `/customers/me/*` and `/providers/me/*` routes |

### Top critical blockers

1. **Bookings, jobs, and offers moved to role-scoped routes on staging, while the frontend still calls the old root routes.** Examples: `GET /bookings`, `GET /bookings/provider`, `POST /jobs`, `GET /jobs/open`, `GET /jobs/my-bids`, `GET /offers`, `POST /offers`, `POST /offers/{id}/accept|reject|cancel`. These return 404/405 on live staging.
2. **Booking lifecycle endpoints moved under `/customers/me/bookings/{id}/*` and `/providers/me/bookings/{id}/*`.** The frontend still calls `/bookings/{id}/cancel|complete|pay-wallet|status|accept|assign-handyman|service-proof`. Telebirr booking verification also calls `/bookings/create-from-payment`, which does not exist on staging.
3. **Signup is sent in `snake_case`, but staging requires `camelCase`.** `POST /auth/signup/customer` and `/auth/signup/provider` require `firstName`, `lastName`, `phone`, `password`; the frontend sends `first_name`, `last_name`, `user_name`, `country_code`, `login_type`. Signup returns 422.
4. **OTP send/verify fields are `snake_case` on the frontend, but `camelCase` on staging.** `verification_id` → staging expects `verificationId`; `code_length` / `message_prefix` → `codeLength` / `messagePrefix`.
5. **Provider service create/edit fails schema validation.** Frontend sends `type: "Fixed"` (staging enum is `fixed|flexible`), `allowsCustomOffer` / `billingInterval` / `billingIntervalCount` instead of `allows_custom_offer` / `pricing_type` / `billing_interval` / `billing_interval_count`, and `serviceImage: string[]` while staging requires `[{ url, sort_order?, is_primary? }]`.
6. **Provider service responses render broken images and missing category names.** Staging returns `serviceImage` as an array of objects and `categoryName` / `subCategoryName` at the top level; `mapServiceRow` converts each image with `String(...)` (producing `"[object Object]"`) and reads category names only from a nested `categoryModel` / `subCategoryModel`.
7. **Chapa booking payment proxy uses an admin route with a customer token.** `app/api/pay/chapa/route.ts` proxies to `/admin/bookings/{id}/payment` with body `{amount, email, ...}`, while staging declares that route as admin scope with body `InitiateBookingPaymentRequest { bookingId?, phoneNumber? }`. Expect 403/422.
8. **Saved OpenAPI copy is stale.** `docs/api/openapi-staging.json` still has `/bookings/*`, `/jobs/*`, and `/offers/*`; 34 operations moved and 13 schemas were added on live staging. Any types or notes derived from the saved file are wrong.

---

## High-Severity Mismatches (Will Break Runtime)

### 1. Auth — signup request casing (422)
- **Endpoint:** `POST /api/v1/auth/signup/customer`, `POST /api/v1/auth/signup/provider`
- **Frontend:** `services/auth/signupApi.ts` → `signUpCustomerBackend`, `signUpProviderBackend`
- **Staging expects:** required `password`, `firstName`, `lastName`, `phone`; optional `email`, `countryCode`, `userName`, `address`, `loginType`, `fcmToken`, `profilePic` (provider adds `categoryId`, `professionId`, `profileImage`).
- **Frontend sends:** `first_name`, `last_name`, `user_name`, `country_code`, `login_type`, and for customer also `wallet_amount`, `active`, `signup_source`, `profile_pic` in the legacy path. In backend mode: `first_name`, `last_name`, `user_name`, `country_code`, `login_type`.
- **Effect:** Required `firstName` / `lastName` are absent → FastAPI 422; signup cannot complete.
- **Fix:** Rename to `firstName`, `lastName`, `userName`, `countryCode`, `loginType` and send only fields in the live schema. Also note `address` for customer signup is `anyOf[object, null]` in staging, while the frontend sends a string/null.

### 2. Auth — OTP send/verify field casing
- **Endpoint:** `POST /api/v1/auth/otp/send`, `POST /api/v1/auth/otp/verify`
- **Frontend:** `services/sms/smsApi.ts` → `sendPhoneOtp`, `verifyPhoneOtp`
- **Staging expects:**
  - send: `recipient?`, `phone?`, `codeLength`, `ttl`, `messagePrefix`
  - verify: `code` (required), `recipient?`, `phone?`, `verificationId?`
- **Frontend sends:**
  - send: `{ recipient, phone, code_length, ttl, message_prefix }`
  - verify: `{ code, recipient, phone, verification_id }`
- **Effect:** `verificationId` arrives as `null`; OTP verification cannot match the send record. `codeLength` / `messagePrefix` are silently dropped and defaults are used.
- **Fix:** Send camelCase keys. Response parsing in `parseSendOtpResponse` already accepts `verificationId`.

### 3. Bookings — old root paths and sub-routes do not exist on staging
- **Frontend files/symbols:**
  - `services/customer/bookingsBackend.ts`: `fetchCustomerBookings`, `fetchCustomerBookingById`, `createCustomerBooking`, `createBookingWithWallet`, `payBookingWithWallet`, `cancelCustomerBooking`, `completeCustomerBooking`
  - `services/bookings/bookingsApi.ts`: `fetchProviderBookings`, `fetchBookingById`, `updateBookingStatus`, `assignBookingWorker`, `updateBookingFields`, `saveBookingServiceProof`, `uploadProofImages`, `fetchDashboardSnapshot`, `fetchProviderCompletedPayments`, `fetchYearlyRevenueChart`
  - `services/services/servicesApi.ts` (line ~603): provider bookings fetch
  - `app/api/pay/verify/route.ts`: `POST /api/v1/bookings/create-from-payment`, `POST /api/v1/bookings`, `GET /api/v1/bookings/{id}`
- **Missing on staging vs. replacement:**

| Frontend call | Status on live staging | Staging route to use |
|---|---|---|
| `GET /bookings` | Missing | `GET /customers/me/bookings` (`{items, meta}`; query `status`, `isUpcoming`, `isCompleted`, `includeArchived`, `limit`, `offset`; default limit 50) |
| `GET /bookings/provider` | Missing | `GET /providers/me/bookings` (`{items, meta}`) |
| `POST /bookings/create-with-wallet` | Missing | `POST /customers/me/bookings` then `POST /customers/me/bookings/{id}/pay-wallet` (or backend atomic endpoint — not present in spec) |
| `POST /bookings/{id}/cancel` | Missing | `POST /customers/me/bookings/{id}/cancel` body `{reason?}` |
| `POST /bookings/{id}/complete` | Missing | `POST /customers/me/bookings/{id}/complete` |
| `POST /bookings/{id}/pay-wallet` | Missing | `POST /customers/me/bookings/{id}/pay-wallet` body `{extraPayment?, remainingBalance?, fullObligation?}` |
| `POST /bookings/{id}/status` | Missing | `POST /providers/me/bookings/{id}/status` body `{status, reason?, otp?}` |
| `POST /bookings/{id}/accept` | Missing | `POST /providers/me/bookings/{id}/accept` |
| `POST /bookings/{id}/assign-handyman` | Missing | `POST /providers/me/bookings/{id}/assign-handyman` body `{handymanId}` |
| `POST /bookings/{id}/service-proof` | Missing | `POST /providers/me/bookings/{id}/service-proof` body `{serviceProof}` |
| `POST /bookings/create-from-payment` | Missing | No staging route. Use `POST /bookings` or `POST /customers/me/bookings` per ADR 0001; verify backend intent |
| `GET /bookings/{id}` | Exists (generic) | Kept in live spec |
| `POST /bookings` | Exists | Requires `providerId`; accepts camelCase booking fields including `paymentStatus`, `coupon`, etc. |

- **Additional break:** `completeCustomerBooking` catches the provider-only `/payments/bookings/{id}/complete` failure and falls back to `POST /bookings` with `{id, status: "completed", paymentCompleted: true, paymentStatus: "payment_completed"}`. `POST /bookings` requires `providerId`, so this fallback returns 422.
- **Additional break:** `app/api/bookings/cancel/route.ts` proxies to `/bookings/{bookingId}/cancel` (missing); `app/api/bookings/complete/route.ts` proxies to `/payments/bookings/{id}/complete` (exists, but documented as payout writer; frontend comment says provider-only). Use `/customers/me/bookings/{id}/cancel|complete`.

### 4. Booking cancel response shape mismatch
- **Frontend:** `services/customer/bookingsBackend.ts` → `cancelCustomerBooking` expects `{ newBalance, refunded }`.
- **Staging:** `POST /customers/me/bookings/{id}/cancel` returns `BookingOut` (id, providerId, bookingDate, etc.) — no `refunded` and no `newBalance`.
- **Effect:** UI reports `refunded: 0` and `newBalance: null` even when a refund happened.
- **Fix:** Align with backend response (re-fetch booking / wallet balance after cancel), or add refund fields to the backend response.

### 5. Provider booking actions — payload and path drift
- `assignBookingWorker` (`services/bookings/bookingsApi.ts`) sends `{ handyman_id: ... }`; staging requires `{ handymanId }` (required field) → 422.
- `accept` sends `{ provider_my_self: true }` to `/bookings/{id}/accept`; live `/providers/me/bookings/{id}/accept` declares no request body (extra field likely ignored; confirm whether accepting as self is handled).
- `updateBookingFields` posts `{id, ...fields}` to `POST /bookings` to emulate PATCH. Live has no generic booking PATCH; role routes above are the only per-action updates.
- Provider earnings: frontend `fetchYearlyRevenueChart` / `fetchDashboardSnapshot` derive data from `GET /bookings/provider` (404). Live provides `GET /providers/me/bookings/earnings/monthly?year=` and `GET /providers/me/bookings`; the frontend does not use the monthly endpoint.

### 6. Jobs — old routes missing; pagination & display fields drift
- **Frontend:** `services/jobs/jobsApi.ts`, `services/customer/bookingsBackend.ts`, `services/customer/bookingsApi.ts`
- **Missing vs. replacement:**

| Frontend call | Live staging |
|---|---|
| `GET /jobs?as=customer` | `GET /customers/me/jobs` (`{items, meta}`, default limit 50) |
| `POST /jobs` | `POST /customers/me/jobs` (body: `title?`, `description?`, `price?`, `status?`, `handymanId?`, `serviceId?`, `serviceModelList?`, `bidPrice?`) |
| `DELETE /jobs/{id}` | `DELETE /customers/me/jobs/{job_id}` |
| `GET /jobs/open` | `GET /providers/me/jobs/open` |
| `GET /jobs/my-bids` | `GET /providers/me/jobs/bids` |
| `POST /jobs/{id}/bid` | `POST /providers/me/jobs/{job_id}/bid` body `{bidPrice, message?, note?}` |
| `POST /jobs/{id}/pay` | `POST /customers/me/jobs/{job_id}/pay` |
| `GET /jobs/{id}` | Exists as `GET /jobs/{job_id}` (kept) |

- **Drift:** staging job items expose `customerDisplayName` / `customerDisplayPhone`, `bidPrice`, `isPaid`, and status enum `none|pending|rejected|accepted`. `mapJobRequestRow` sets `customerName: null` and tries to hydrate via Supabase, which is a stub in backend mode → customer names never load. Also `bidList` items are untyped `{}` in the spec.
- **Extra drift:** `fetchCustomerJobRequests` sends `query: { as: "customer" }`; staging has no `as` query param (role comes from path).

### 7. Offers — old routes missing; provider actions moved
- **Frontend:** `services/customer/offersApi.ts` (`fetchCustomerOffers`, `createCustomerServiceOffer`, `cancelCustomerOffer`), `services/offers/offersApi.ts` (`fetchProviderOffers`, `fetchOfferById`, `respondToOffer`)
- **Missing vs. replacement:**
  - `GET /offers?as=customer` → `GET /customers/me/offers` (`{items, meta}`)
  - `GET /offers?as=provider` → `GET /providers/me/offers` (`{items, meta}`)
  - `POST /offers` → `POST /customers/me/offers` (same required fields: `serviceId`, `providerId`, `offeredPrice` number, `bookingAddress` object, `serviceDescription`)
  - `POST /offers/{id}/cancel` → `POST /customers/me/offers/{offer_id}/cancel`
  - `POST /offers/{id}/accept` → `POST /providers/me/offers/{offer_id}/accept`
  - `POST /offers/{id}/reject` → `POST /providers/me/offers/{offer_id}/reject`
  - `GET /offers/{id}` → exists as `GET /offers/{offer_id}` (kept)
  - `POST /offers/{id}/attach-booking` → exists; body `{bookingId}` matches
- **Drift:** live OfferOut adds `updatedAt`, `providerName`, `bookingDate`, `bookingAddress`, `serviceDescription`; it does not include `serviceImage`, so the frontend's `serviceImage` fallback stays null. `mapOffer` already handles camelCase fields.
- **Unused:** `GET /offers/by-booking/{booking_id}` exists on staging but is not used.

### 8. Provider services — request schema and response mapping breakage
- **Frontend:** `services/services/servicesApi.ts` → `upsertService` (POST `/providers/me/services`, PATCH `/providers/me/services/{id}`), `toggleServiceActive`; `services/services/types.ts` → `mapServiceRow` (also used by `services/catalog/backend.ts`, `services/jobs/jobsApi.ts`)
- **Request drift (POST/PATCH `/providers/me/services`):**
  - `type`: staging enum `fixed|flexible` (lowercase). Frontend sends `"Fixed"` → 422.
  - `allowsCustomOffer` → staging expects `allows_custom_offer`
  - `billingInterval` → staging expects `billing_interval`
  - `billingIntervalCount` → staging expects `billing_interval_count`
  - `pricing_type` is supported but not sent (optional)
  - `serviceImage`: staging expects `[{ url: string, sort_order?: integer, is_primary?: boolean }]`; frontend sends `string[]` → 422.
  - `location`: staging accepts `{ latitude?, longitude?, geohash?, geopoint? }`; frontend sends `{ latitude, longitude }` — accepted. `position` is extra and ignored.
  - `serviceLocationMode` `"onsite"` matches.
  - PATCH toggle sends `{ status, active }` — both accepted.
- **Response drift (catalog + provider service list):**
  - `serviceImage` is `[{url, sort_order, is_primary}]`; `mapServiceRow` does `row.serviceImage.map(String)` → `["[object Object]"]` → broken image URLs everywhere mapServiceRow is used.
  - `categoryName` / `subCategoryName` are top-level in staging `ServiceOut`; `mapServiceRow` reads only `categoryModel?.categoryName` / `subCategoryModel?.subCategoryName` → both become `null` (catalog cards, filters, service detail lose category labels).
  - Response uses camelCase (`allowsCustomOffer`, `pricingType`, `billingInterval`, `billingIntervalCount`) — mapServiceRow's dual-case readers handle these; request side does not.
- **Fix:** Map request field names to the staging schema, send `type` lowercase, convert `serviceImage` strings to `{url}` objects (with order/primary), and make `mapServiceRow` handle both object and string image entries plus top-level category names.

### 9. Customer phone check endpoint missing
- **Frontend:** `services/auth/backend.ts` → `phoneAlreadyRegistered` (customer mode) calls `GET /customers/check-phone?phone=...`
- **Staging:** no `/customers/check-phone` (and no `/customers/by-phone` / `/by-email`); only `POST /auth/password/reset/check-phone` exists.
- **Effect:** 404 → `{ taken: null }`; signup phone guard always fails for customers.
- **Fix:** Use a supported check path (e.g. `/auth/password/reset/check-phone` with `role: "customer"`, as provider mode already does) or ask backend to add the endpoint.

### 10. Customer FCM token endpoint missing
- **Frontend:** `services/auth/verificationApi.ts` → `saveFcmToken` (customer mode) calls `PUT /customers/me/fcm-token` body `{fcmToken}`.
- **Staging:** no `/customers/me/fcm-token`; `PATCH /customers/me` accepts `fcmToken`. Provider path uses `PUT /providers/me {fcmToken}` which is accepted (optional field).
- **Effect:** customer push token sync returns 404 and is swallowed silently.
- **Fix:** Use `PATCH /customers/me` with `{ fcmToken }`.

### 11. Chapa booking payment proxy uses admin route (403/422)
- **Frontend:** `app/api/pay/chapa/route.ts` (backend mode, when `booking_id` is present) proxies `POST /api/v1/admin/bookings/{id}/payment` with body `{amount, email, first_name, last_name, phone_number, return_path, purpose}` and the customer's Bearer token.
- **Staging:** `/admin/bookings/{booking_id}/payment` is under admin scope and expects `InitiateBookingPaymentRequest { bookingId?, phoneNumber? }`. Customer tokens should not pass admin guard; body fields do not match.
- **Fix:** Proxy to the customer-facing payment route (`POST /api/v1/payments/chapa/initialize` per live spec) or the intended booking payment endpoint; verify auth scope and field names.

### 12. New customer booking create contract is incompatible with existing helper
- **Frontend:** `services/customer/bookingsBackend.ts` → `createCustomerBooking` posts to `POST /bookings` with providerId, price, camelCase address, etc.; `createBookingWithWallet` posts to missing `/bookings/create-with-wallet`.
- **Staging:**
  - `POST /customers/me/bookings` (the new customer create endpoint) requires `serviceId`, `bookingDate`, `bookingAddress` (object) and accepts only `description`, `quantity`, `coupon` (**string|null**), `paymentType`. It does not accept `providerId`, `price`, `subTotal`, `totalAmount`, `discount`, `postJob`, `serviceDetails`, etc.
  - `POST /bookings` still exists and accepts those fields but requires `providerId`; it is the upsert/general route.
- **Fix:** Decide one path. For the ADR flow, post the checkout draft to the appropriate staging route and convert `coupon` object to its code string; split wallet payment into `POST /customers/me/bookings` + `/pay-wallet` (unless backend adds atomic create-with-wallet).

---

## Medium / Low Drift & Unused Contracts

### Catalog
- **Query params ignored by staging:** `services/catalog/backend.ts` → `fetchCatalogServices` sends `feature`, `approved`, `status`, `liked_by`. Live `GET /catalog/services` accepts only `categoryId`, `subCategoryId`, `search`, `limit`, `offset`. Featured-only home feed is not filtered server-side; favorites query via `liked_by` is ignored and should use `GET /catalog/services/favorites` (auth) instead.
- **Categories/sub-categories:** live returns plain arrays (frontend handles arrays). Good.
- **Coupons:** live returns array; `/catalog/coupons/by-code/{code}` exists. Good.
- **Banners:** frontend uses `GET /config/banners` (exists); `/catalog/banners` also exists unused.

### Storage upload
- **Frontend:** `services/auth/verificationApi.ts`, `services/services/servicesApi.ts`, `services/bookings/bookingsApi.ts`, `services/customer/customerServicesApi.ts` append `folder` as a multipart form field.
- **Staging:** `POST /storage/upload` declares `folder` and `bucket` as **query parameters**, body only `file` (multipart). Response: `{url, filename, size, contentType, path, bucket}` (no `publicUrl`; frontend reads `url ?? publicUrl`, so URL is found).
- **Effect:** folder is ignored (uploads land in default folder); strict validation could reject unexpected form fields.
- **Fix:** Move `folder` to `apiFetch(..., { query: { folder } })`; response handling already compatible.

### Auth / payment headers / errors
- `POST /payments/service-tier/verify` and `POST /payments/wallet/topup` are called from `app/api/pay/verify/route.ts` with `X-Zemen-Pay-Sig`; live spec does not document this header or 401/403 responses. Add header param + error responses to spec (or confirm gateway).
- `POST /auth/refresh` body `{refreshToken}` matches; response camelCase matches `normalizeSession`.
- `GET /auth/me` response `{userId, email, roles, customerId, providerId, handymanId}` matches frontend reads.
- `POST /auth/login/customer|provider` body `{email?, phone?, password}`: frontend sends `identifier` extra (ignored) plus `email` or `phone` — compatible.
- `POST /auth/password/reset/check-phone`, `/reset/phone`, `/password/change`, `/auth/logout`, `DELETE /auth/account` match.
- **Error shapes:** live OpenAPI lists only `422` for most operations, but staging returns 400/401/403/404/409 in practice (e.g. role errors, expired tokens, booking state conflicts). `lib/backend/client.ts` + `lib/backend/errors.ts` parse FastAPI `detail` string/array and `message`. They do **not** handle `{errors: ...}` or the Next proxy `{error: ...}` shape uniformly; `toAuthErrorKey` maps by message substrings that are not documented in OpenAPI. Add error responses to spec and centralize parsing if backend adds non-`detail` envelopes.

### Profiles / addresses / wallet
- **Customer `GET/PATCH /customers/me`:** live returns `profilePic` (camelCase) while `mapCustomerRow` reads `profileImage ?? profile_pic` → customer avatar drops. PATCH accepts `firstName`, `lastName`, `userName`, `email`, `countryCode`, `phone`, `profilePic`, `fcmToken`, `customerAddresses`, `defaultAddress`, `address`; frontend `addressesApi.saveCustomerAddresses` sends `customerAddresses`, `address`, `defaultAddress` — compatible (loose object types).
- **Provider `GET/PUT /providers/me`:** live ProviderOut has no `userType` (frontend handles missing), no `fcmToken` in response. PUT accepts `fcmToken`. Provider `serviceTierMax` is in response but no plan-change field in PUT (handled via payments).
- **Wallet:** `GET /wallet/balance` `{balance, currency}`, `GET /wallet/transactions` and `/wallet/withdrawals` paginated `{items, meta}` match frontend readers; `POST /wallet/withdrawals` body `{amount, paymentMethodId?, note?}` matches.
- **Unused wallet routes:** `/wallet/withdrawals/{id}/cancel`, `/wallet/payment-methods` (GET/POST/DELETE), customer Telebirr withdraw flow in backend not wired (no `/wallet/provider-withdraw-telebirr` route in staging branch; frontend has no backend-mode call to it).

### Provider payment methods / handymen / documents
- `PUT /providers/me/payment-methods` body built in `services/bank/bankApi.ts` uses camelCase (`methodType`, `methodCode`, `methodName`, `bankName`, `accountNumber`, `holderName`, `swiftCode`, …) — matches live schema. `PATCH/DELETE /providers/me/payment-methods/{id}` match.
- Handymen PATCH active sends `{is_active, isActive}`; live accepts `isActive` / `active`, so `isActive` works. `POST/PATCH /providers/me/handymen` bodies are passed through from UI callers; verify they use camelCase (`firstName`, `lastName`, `phoneNumber`, `profileImage`, `isActive`) per live schema.
- Documents: `PUT /providers/me/documents` body `{documents:[{documentId, documentImage}], providerName?, providerEmail?}` matches exactly. The provider document center now lists deliveries and requests, supports acknowledgment and requested-document submissions, and uploads signed copies through `POST /providers/me/document-deliveries/{id}/upload-signed`.

### Chat / notifications / reviews / config
- `/chats/inbox`, `/chats/{peer_id}/messages` (GET/POST), `/chats/{peer_id}/seen`, `/notifications` GET match; response camelCase fields align with mappers. Live adds `/chats/{peer_id}/archive` and `/notifications/read` + `/notifications/unread/count` — frontend does not call mark-read/unread-count endpoints in backend mode (verify if needed by UI).
- `POST /reviews` requires `rating` (number), `comment` (string), optional `serviceId`, `bookingId` — frontend matches. `GET /reviews` query `serviceId`, `limit`, `offset` match. Live returns `customerName`/`customerImage`; frontend hydration via Supabase for missing customer names will not work in backend mode.
- `GET /config/settings/{setting_id}` returns `{id, data, updated_at}`; frontend reads `row.data` — good. `GET /config/taxes` returns `CountryTaxOut {id, active, country, isFix, name, value, type}`; `taxesApi` reads `name ?? title`, `value ?? tax`, `type` — matches.
- `GET /payments/settings` `{chapaPublicKey, isTest, currency, paymentMethods}` matches `paymentConfigApi`.
- `GET /payments/plans` returns plan records with `id` (integer), `title`, `price`, `serviceLimit`, `planType`, `active` — verify `services/provider/tiersApi.ts` mapping (plan `id` is integer, not UUID like most IDs).
- `POST /payments/service-tier/initiate` request body has `planId?`, `tierMax?` per live spec; `app/api/pay/chapa/route.ts` sends `planId`, `tierMax`, `returnUrl`, `callbackUrl` — check response fields `checkoutUrl`, `txRef` (route reads `checkoutUrl`? verify).
- `POST /bookings/recurring-cycle-due/scan` exists (empty object response).
- Provider document deliveries, document requests, catalog documents match shape.

### Unused staging contracts (not called by this frontend)
- Entire `/admin/*` surface (roughly 100+ operations: admin bookings, customers, providers, payments, document verification, blog, banners, marketing tracker, settings, mobile config, storage, notifications, push, SMS). `app/api/pay/chapa` currently reaches one admin route accidentally (see High #11).
- Payments gateway routes: `/payments/chapa/initialize|verify|webhook`, `/payments/telebirr/initialize|notify|verify`, `/payments/provider-activation/verify`, `/payments/featured-request/verify`, `/payments/status`, `/payments/chapa/banks`, `/payments/taxes`.
- `GET /providers/me/bookings/earnings/monthly`, `GET /offers/by-booking/{booking_id}`, `GET /providers/me/bookings/{id}` / `.../decline` / `.../refund-on-decline` / `.../verify-otp`, `GET /catalog/services/{id}`, `/catalog/services/category/{category_id}`, `/catalog/services/nearest`, `/catalog/services/favorites` (frontend hacks favorites via query), `/config/currencies`, `/config/currency`, `/config/languages`, `/config/coupons`, `/config/mobile/{app_key}`, `/health`, legacy `/sms/*`.

### Saved spec drift (`docs/api/openapi-staging.json`)
- Live staging has 360 ops / 275 paths / 350 schemas; saved copy has 354 ops.
- 34 ops removed from saved vs live (moved to scoped routes): `/bookings` GET + provider/cancel/decline/reject/assign-handyman/status/verify-otp/service-proof/refund-on-decline/pay-wallet; `/jobs` list/create/open/my-bids/patch/delete/close/bid/pay; `/offers` list/create/accept/create-booking/reject/cancel; customer check-phone/by-email/by-phone/{id}; PUT fcm-token.
- 40 ops present only in live: `/customers/me/bookings*`, `/customers/me/jobs*`, `/customers/me/offers*`, `/providers/me/bookings*`, `/providers/me/jobs/*`, `/providers/me/offers*`, `/chats/{peer_id}/archive`, `/payments/chapa/webhook`, `GET /customers`.
- 13 new schemas in live: `ChatArchiveBody`, `CustomerBookingCreate`, `CustomerJobCreate`, `CustomerJobPatch`, `CustomerOfferCreate`, `GeoPoint`, `PaymentMethodPatch`, `PaymentMethodUpsert`, `PricingType`, `ServiceImageItem`, `ServiceLocation`, `ServiceLocationMode`, `ServiceType`. Removed in live: `CheckPhoneRegisteredResponse`, `FcmTokenBody`, `JobPatch`, `JobRequestCreate`, `PaymentMethodWrite`, `ServiceOfferCreate`.

---

## Action Plan (Priority Order)

1. **Refresh the schema source of truth**
   - Replace `docs/api/openapi-staging.json` with the live staging spec, or generate types from the live URL in CI. Confirm which API path the staging build actually targets (`.env.local` points to `https://zemen-service-backend-staging-558278833956.europe-west4.run.app`).
2. **Fix auth request payloads (blocker)**
   - `services/auth/signupApi.ts`: camelCase signup fields (`firstName`, `lastName`, `userName`, `countryCode`, `loginType`), remove legacy-only fields, fix `address` type for customer.
   - `services/sms/smsApi.ts`: send `codeLength`, `messagePrefix`, `verificationId`.
   - `services/auth/backend.ts`: replace `GET /customers/check-phone` with a supported route or backend addition.
   - `services/auth/verificationApi.ts`: customer FCM token via `PATCH /customers/me { fcmToken }`.
3. **Migrate booking endpoints to scoped routes (blocker)**
   - `services/customer/bookingsBackend.ts` and `services/bookings/bookingsApi.ts`: update list/detail/create/pay/cancel/complete/provider actions to `/customers/me/bookings*` and `/providers/me/bookings*`; handle `{items, meta}` and pagination (default limit 50); fix `assign-handyman` body to `{handymanId}`.
   - `services/bookings/bookingsApi.ts`: remove `create-with-wallet` call; implement via separate create + pay-wallet or request backend atomic route; point `fetchYearlyRevenueChart` at `/providers/me/bookings/earnings/monthly` or keep client aggregation over scoped bookings.
   - `app/api/pay/verify/route.ts`: remove/replace `/bookings/create-from-payment`; confirm Telebirr Initial Payment creation path with backend (`POST /customers/me/bookings` / `POST /bookings`).
   - `app/api/bookings/cancel|complete/route.ts`, `app/api/pay/chapa/route.ts`: update proxy paths and Chapa booking payment route; test with staging token.
4. **Migrate jobs and offers to scoped routes (blocker)**
   - `services/jobs/jobsApi.ts`, `services/customer/bookingsBackend.ts`, `services/customer/bookingsApi.ts`, `services/customer/offersApi.ts`, `services/offers/offersApi.ts`: move to `/customers/me/jobs*`, `/providers/me/jobs/*`, `/customers/me/offers*`, `/providers/me/offers*`; remove `as` query; use `customerDisplayName`/`customerDisplayPhone` from staging.
5. **Fix provider service schema mapping (blocker)**
   - `services/services/servicesApi.ts`: request field names (`allows_custom_offer`, `pricing_type`, `billing_interval`, `billing_interval_count`), lowercase `type`, `serviceImage` object array.
   - `services/services/types.ts` `mapServiceRow`: read image objects (`url`), read top-level `categoryName` / `subCategoryName`, keep fallback for Supabase mode. Apply same to catalog and jobs service mappings.
6. **Fix medium drift**
   - Move storage `folder` from form data to query string.
   - Update catalog favorites/featured calls: use `/catalog/services/favorites`; remove unsupported query keys; filter featured client-side or request backend support.
   - Map customer `profilePic`.
   - Align cancel response handling with `BookingOut` (or add fields on backend).
   - Verify `tiersApi` plan field mapping and `/payments/service-tier/initiate` response fields; add `X-Zemen-Pay-Sig` + 4xx error responses to the OpenAPI spec with backend.
7. **Add contract verification**
   - Add one small check against the live spec (or a snapshot) that fails when frontend-called paths/methods are missing; this would have caught the `/bookings`, `/jobs`, `/offers` migration and signup/OTP casing issues.
