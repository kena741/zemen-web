# Frontend vs backend staging contract

First generated from the frontend `staging` branch `8669c78` and the live
staging OpenAPI. Re-checked on 29 Dec 2026 against the frontend `staging`
branch `7aef91b` and the live staging OpenAPI (288 paths / 377 operations).
See [Status, 29 Dec 2026](#status-29-dec-2026) for what changed.

For the implementation sequence, see
[`frontend-backend-staging-integration-plan.md`](frontend-backend-staging-integration-plan.md).

## Scope

- Frontend source: `zemen-web` `staging`.
- Backend contract: live staging OpenAPI at
  `https://staging.api.zemenservice.com/openapi.json`.
- This URL returned 288 paths / 377 operations on 29 Dec 2026, the same as
  the Cloud Run staging OpenAPI URL.
- This report lists **frontend features that exist in `zemen-web` but are not
  integrated with the live backend**, or are integrated through a different
  route/client-side behavior.
- It deliberately excludes backend-only admin APIs and backend APIs with no
  corresponding frontend feature.

## Status, 29 Dec 2026

Parts of this document are out of date. Checked again against the live staging
OpenAPI (288 paths / 377 operations) and the `staging` branch `7aef91b`:

| Finding in this document | Now |
|---|---|
| Section 1: `/customers/me/jobs/{job_id}/accept-bid` absent from live backend | **Fixed.** `POST` is live. `acceptJobBid` calls it. |
| Section 2: job update and close not integrated | **Fixed.** `services/customer/bookingsBackend.ts` calls `PATCH /customers/me/jobs/{id}` and `POST /customers/me/jobs/{id}/close`. |
| Section 3: nearby services sorted in the browser | **Fixed.** `fetchNearestCatalogServices` calls `/catalog/services/nearest`. |
| Section 3: notification read/unread state local only | **Fixed.** `markNotificationsRead` and `/notifications/unread/count` are called. |
| Section 4: provider decline and refund not called | **Fixed.** `services/bookings/bookingsApi.ts` calls `/decline` and `/refund-on-decline`. |
| Section 4: provider OTP verified in the browser | **Fixed.** The provider booking page calls `/verify-otp`. |
| Section 3: language/currency config, wallet payment methods, payment status | **Still open.** The frontend does not call these routes. |
| Section 4: Telebirr initialize and notify stay on Next.js | **Still open by decision.** Do not proxy them. |
| Section 4: completion and refund use customer routes | **Still open.** |
| Section 5: `/bookings/create-with-wallet` and `/bookings/create-from-payment` absent live | **Still true.** Both are absent from the live spec. |

## Summary

> Counts below are from the first generation. See the status table above.

| Category | Result |
|---|---|
| Frontend route absent from live backend | 1 |
| Frontend features with missing backend integration | 5 feature areas |
| Customer-job routes present in backend but unused by frontend | 2 |
| Frontend features using a different/incorrect integration | 5 feature areas |
| Backend source routes absent from live OpenAPI | 2 |

## 1. Exists on frontend but not on backend

### `POST /api/v1/customers/me/jobs/{job_id}/accept-bid` — resolved 29 Dec 2026

Live staging now has this route. The notes below record the first finding.

- Frontend call:
  `/customers/me/jobs/{job_id}/accept-bid` with `POST`.
- Source:
  [`services/customer/bookingsApi.ts`](../services/customer/bookingsApi.ts#L492).
- Live staging OpenAPI has no accept-bid path.
- The backend source branch `feat/customer-job-accept-bid` now defines the
  route, but it is not deployed to live staging.
- Backend PR:
  [kena741/zemen_backend#21](https://github.com/kena741/zemen_backend/pull/21)
  is open and mergeable.
- `PATCH /api/v1/customers/me/jobs/{job_id}` only allows `title`, `description`,
  and `price`; it cannot replace the accept-bid action.

This is a deployment blocker: frontend and backend source agree on the route,
but live staging still lacks it.

## 2. Customer-job route integration

The live backend exposes seven customer-job operations. The frontend currently
integrates five of them:

| Backend route | Frontend status |
|---|---|
| `GET /api/v1/customers/me/jobs` | Integrated by `fetchCustomerJobRequests` |
| `POST /api/v1/customers/me/jobs` | Integrated by `createJobRequest` |
| `GET /api/v1/customers/me/jobs/{job_id}` | Integrated by `fetchCustomerJobRequestById` |
| `PATCH /api/v1/customers/me/jobs/{job_id}` | Integrated by `bookingsBackend.ts` |
| `DELETE /api/v1/customers/me/jobs/{job_id}` | Integrated by `deleteJobRequest` |
| `POST /api/v1/customers/me/jobs/{job_id}/close` | Integrated by `closeJobRequest` |
| `POST /api/v1/customers/me/jobs/{job_id}/pay` | Integrated by `markJobRequestPaid` |

### Missing customer-job integrations

- `PATCH /api/v1/customers/me/jobs/{job_id}`
  - Backend schema allows only `title`, `description`, and `price`.
  - Frontend has no backend-mode update-job function.
- `POST /api/v1/customers/me/jobs/{job_id}/close`
  - Backend closes a customer-owned job request.
  - Frontend has no close-job UI/action in the current staging branch.

### Existing customer-job integrations

- Listing, creation, detail fetch, deletion, and mark-paid are already routed
  through `/api/v1/customers/me/jobs`.
- The frontend request schema is compatible with the live `CustomerJobCreate`
  schema: `title`, `description`, `price`, `status`, `handymanId`,
  `serviceId`, `serviceModelList`, and `bidPrice`.

## 3. Frontend features missing backend integration

### Catalog: nearby services — resolved 29 Dec 2026

`fetchNearestCatalogServices` now calls the route. The notes below record the
first finding.

Frontend has a `nearby` sort mode in
[`components/service/service-home-page.tsx`](../components/service/service-home-page.tsx).

Backend route exists:

- `GET /api/v1/catalog/services/nearest`

Current frontend behavior:

- It sorts the already-loaded service list client-side.
- It does not call the backend nearest-services route.

This is a missing integration, not a route-contract mismatch.

### Notifications: read/unread state — resolved 29 Dec 2026

`markNotificationsRead` and `/notifications/unread/count` are called. The notes
below record the first finding.

Frontend has notifications pages and unread-count UI in
[`app/service/notifications/page.tsx`](../app/service/notifications/page.tsx),
[`app/provider/notifications/page.tsx`](../app/provider/notifications/page.tsx),
and [`components/chat/chat-inbox-list.tsx`](../components/chat/chat-inbox-list.tsx).

Backend routes exist:

- `POST /api/v1/notifications/read`
- `GET /api/v1/notifications/unread/count`

Current frontend behavior:

- It loads notifications through `GET /api/v1/notifications`.
- It calculates unread state locally from loaded rows.
- It does not call the backend read or unread-count endpoints.

### Language/currency configuration

Frontend has language and currency-related UI/configuration.

Backend routes exist:

- `GET /api/v1/config/currencies`
- `GET /api/v1/config/currency`
- `GET /api/v1/config/languages`
- `POST /api/v1/settings/languages`

Current frontend behavior:

- Language selection is local/browser state.
- Currency display is local formatting/configuration.
- The frontend does not call these backend configuration endpoints.

### Wallet: payment methods

Frontend has wallet/payment-method UI in
[`app/provider/wallet/page.tsx`](../app/provider/wallet/page.tsx) and
[`components/payments/payment-method-stubs.tsx`](../components/payments/payment-method-stubs.tsx).

Backend routes exist:

- `GET /api/v1/wallet/payment-methods`
- `POST /api/v1/wallet/payment-methods`
- `DELETE /api/v1/wallet/payment-methods/{method_id}`

Current frontend behavior:

- Provider bank/payment methods use
  `/api/v1/providers/me/payment-methods`.
- Wallet payment-method routes are not called.

### Payment status

Frontend has payment completion/status handling in
[`app/pay/done/page.tsx`](../app/pay/done/page.tsx) and
[`app/api/pay/verify/route.ts`](../app/api/pay/verify/route.ts).

Backend route exists:

- `GET /api/v1/payments/status`

Current frontend behavior:

- It uses purpose-specific verify endpoints instead.
- It does not call the generic payment-status endpoint.

## 4. Frontend features using a different/incorrect integration

### Provider booking rejection and refund — resolved 29 Dec 2026

`services/bookings/bookingsApi.ts` calls `/decline` and `/refund-on-decline`.
The notes below record the first finding.

Frontend has provider reject UI in
[`app/provider/bookings/[id]/page.tsx`](../app/provider/bookings/[id]/page.tsx).

Backend routes exist:

- `POST /api/v1/providers/me/bookings/{booking_id}/decline`
- `POST /api/v1/providers/me/bookings/{booking_id}/refund-on-decline`

Current frontend behavior:

- It sends rejected status through
  `POST /api/v1/providers/me/bookings/{booking_id}/status`.
- It does not call the dedicated decline route.
- It does not call the backend refund-on-decline route.

This is incorrect integration for the provider rejection/refund flow.

### Provider booking OTP verification — resolved 29 Dec 2026

The provider booking page calls `/verify-otp`. The notes below record the first
finding.

Frontend has a customer OTP input and start-service flow in
[`app/provider/bookings/[id]/page.tsx`](../app/provider/bookings/[id]/page.tsx).

Backend route exists:

- `POST /api/v1/providers/me/bookings/{booking_id}/verify-otp`

Current frontend behavior:

- It compares the entered OTP against `booking.otp` in the browser.
- It does not call the backend verification route.

This is incorrect integration because OTP verification is performed locally
instead of through the backend.

### Telebirr checkout initialization

Frontend has a Telebirr checkout feature in
[`app/api/pay/telebirr/route.ts`](../app/api/pay/telebirr/route.ts).

Backend route exists:

- `POST /api/v1/payments/telebirr/initialize`

Current frontend behavior:

- It creates the checkout using frontend/server-side Telebirr configuration and
  the external Telebirr API.
- It does not call the backend initialize route.

This is a different integration path.

### Telebirr server notification

Frontend has a Telebirr notification callback in
[`app/api/pay/telebirr/notify/route.ts`](../app/api/pay/telebirr/notify/route.ts).

Backend route exists:

- `POST /api/v1/payments/telebirr/notify`

Current frontend behavior:

- The Next.js callback handles the notification locally.
- It does not forward to the backend notification route.

### Payment completion/refund

Frontend has booking completion and cancellation/refund features in
[`app/api/bookings/complete/route.ts`](../app/api/bookings/complete/route.ts)
and [`app/api/bookings/cancel/route.ts`](../app/api/bookings/cancel/route.ts).

Backend routes exist:

- `POST /api/v1/payments/bookings/{booking_id}/complete`
- `POST /api/v1/payments/bookings/{booking_id}/refund`

Current frontend behavior:

- Completion uses
  `/api/v1/customers/me/bookings/{booking_id}/complete`.
- Cancellation uses
  `/api/v1/customers/me/bookings/{booking_id}/cancel`.
- The frontend performs/refers to refund logic outside the backend payment
  routes.

This is a different integration path for payment completion/refund.

## 5. Backend source vs live staging deployment

This is separate from frontend/backend feature integration.

The backend Git `staging` branch (`8dc9351`) contains these routes, but the live
staging OpenAPI does not expose them:

- `POST /api/v1/bookings/create-with-wallet`
- `POST /api/v1/bookings/create-from-payment`

The backend source branch `feat/customer-job-accept-bid` also contains:

- `POST /api/v1/customers/me/jobs/{job_id}/accept-bid`

That route is not in live staging OpenAPI yet.

This proves the backend source branch and live staging contract are not
identical. It does not prove which commit is deployed; the live deployment
could be older or deployed from another source.

## 6. Not included

The following backend routes are not listed as frontend feature gaps because
there is no corresponding frontend feature in the current `zemen-web` staging
branch:

- Admin APIs (`/api/v1/admin/*`)
- Telegram APIs
- Most payment gateway/utility APIs
- Backend-only health, storage, and settings APIs
- Backend routes for features that are only represented by unused service
  functions or Supabase-only code
