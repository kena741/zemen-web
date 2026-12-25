# Frontend/backend staging integration plan

## Goal

Integrate the current `zemen-web` frontend with the live staging backend
contract without adding duplicate APIs or integrating backend surfaces that
the frontend does not use.

## Contract baseline

- Frontend: `zemen-web` `staging` commit `8669c78`.
- Live contract:
  `https://staging.api.zemenservice.com/openapi.json`.
- Live contract size: 278 paths / 364 operations.
- The same OpenAPI document is returned by the Cloud Run staging URL.
- Current frontend API modules already cover most customer/provider flows.
- Web integration is scoped to the web app only. `/api/v1/wallet/*` and
  `/api/v1/payments/chapa/*` flows are mobile-only and are intentionally
  excluded from this plan.
- The backend Git `staging` source is not identical to live OpenAPI:
  `create-from-payment` exists in source but is absent from live staging. Use
  live OpenAPI as the integration source of truth.

## Existing integrations that need no change

Do not rework these flows:

- Authentication: login, logout, account delete, current user, refresh,
  signup, OTP, password reset.
- Customer jobs: list, create, get detail, delete, mark paid.
- Provider jobs: open jobs, bids, place bid.
- Provider bookings: list, status update, accept, assign handyman,
  service proof.
- Customer/provider offers: list, detail, accept/reject/cancel.
- Catalog: list, detail, categories, subcategories, coupons, favorites.
- Reviews: list, get by booking, create.
- Payment plans and purpose-specific verification:
  provider activation, service tier, featured request, Telebirr.
- Config: taxes and generic settings.
- Chat: inbox, send, messages, seen.
- Notifications: load provider/customer notifications.

## Implementation status

- Frontend source now calls
  `POST /api/v1/customers/me/jobs/{job_id}/accept-bid`.
- Backend source branch `feat/customer-job-accept-bid` defines that route.
- Live staging OpenAPI still does not expose the route, so the contract check
  correctly fails until the backend is deployed.
- Customer job update/close, provider decline/refund/OTP, notification
  read/unread, chat archive/unread, nearest catalog, and storage delete are
  implemented in frontend source.
- Telebirr initialize and notify remain on Next.js because the backend route
  is not usable from the web deployment due to IP/network restrictions.
- Provider payout/refund and language/currency configuration remain decision
  items because the web flow or expected server-config behavior is not yet
  confirmed.

## Priority 0: contract blocker

### 1. Replace obsolete bid acceptance route

Current frontend:

- [`acceptJobBid`](../services/customer/bookingsApi.ts) calls
  `POST /api/v1/jobs`.

Live backend:

- No `/api/v1/jobs` route.
- No existing route accepts a bid on behalf of a customer.
- `PATCH /api/v1/customers/me/jobs/{job_id}` only permits `title`,
  `description`, and `price`.

Plan:

1. Add a backend endpoint that accepts a bid for a customer-owned job.
2. Prefer a route under the customer job resource, for example:
   `POST /api/v1/customers/me/jobs/{job_id}/accept-bid`.
3. Request body: `{ providerId, bidPrice }`.
4. Replace the frontend `/jobs` call with the new route.
5. Add contract and staging E2E tests for the accepted-bid flow.

Do not invent a frontend-only route or continue calling `/api/v1/jobs`.

Implementation status:

- Backend source route and schema are implemented in
  `feat/customer-job-accept-bid`.
- Frontend call is implemented.
- Backend PR
  [kena741/zemen_backend#21](https://github.com/kena741/zemen_backend/pull/21)
  is open and mergeable.
- Deployment to live staging is still required before the contract check can
  pass.

## Priority 1: backend routes with frontend feature gaps

### 2. Complete customer-job integration

Backend routes:

- `PATCH /api/v1/customers/me/jobs/{job_id}`
- `POST /api/v1/customers/me/jobs/{job_id}/close`

Frontend currently integrates list/create/detail/delete/pay, but not update or
close.

Plan:

1. Add `updateCustomerJobRequest` to the backend job module.
2. Add `closeCustomerJobRequest` to the backend job module.
3. Use the existing `CustomerJobPatch` schema:
   `title`, `description`, `price`.
4. Add edit and close actions to the customer request detail page.
5. Keep delete separate; do not replace delete with close.
6. Test PATCH and close with customer auth and ownership checks.

Relevant source:

- [`services/customer/bookingsBackend.ts`](../services/customer/bookingsBackend.ts)
- [`services/customer/bookingsApi.ts`](../services/customer/bookingsApi.ts)
- [`app/service/requests/[id]/page.tsx`](../app/service/requests/[id]/page.tsx)

### 3. Correct provider booking rejection/refund flow

Backend routes:

- `POST /api/v1/providers/me/bookings/{booking_id}/decline`
- `POST /api/v1/providers/me/bookings/{booking_id}/refund-on-decline`

Current frontend:

- Sends rejected status through
  `POST /api/v1/providers/me/bookings/{booking_id}/status`.
- Does not call the dedicated decline/refund routes.

Plan:

1. Add a dedicated provider decline function.
2. Call decline with `{ reason }`.
3. If the booking was paid, call refund-on-decline after a successful decline.
4. Keep status update for lifecycle transitions other than rejection.
5. Update the provider booking detail UI to use this flow.
6. Test paid and unpaid rejection paths.

Relevant source:

- [`services/bookings/bookingsApi.ts`](../services/bookings/bookingsApi.ts)
- [`app/provider/bookings/[id]/page.tsx`](../app/provider/bookings/[id]/page.tsx)

### 4. Move provider OTP verification to backend

Backend route:

- `POST /api/v1/providers/me/bookings/{booking_id}/verify-otp`

Current frontend:

- Compares the entered OTP against `booking.otp` in the browser.

Plan:

1. Add a backend verify-OTP function.
2. Call verify-OTP before changing the booking to in-progress.
3. Remove browser comparison of the stored OTP.
4. Preserve existing UI error text for invalid OTP.
5. Test valid, invalid, and expired/missing OTP behavior.

### 5. Integrate provider payout/refund payment routes

Backend routes:

- `POST /api/v1/payments/bookings/{booking_id}/complete`
- `POST /api/v1/payments/bookings/{booking_id}/refund`

Current frontend:

- Uses customer lifecycle routes for completion/cancellation.
- Does not call the provider payout or payment refund route.

Plan:

1. Confirm whether provider payout should run after customer approval or
   provider completion.
2. Add a service wrapper for payment completion and refund.
3. Call provider payout only from the provider-authorized completion flow.
4. Call refund through the centralized cancellation/decline flow.
5. Keep the customer lifecycle route for booking status changes.
6. Test Telebirr payment types.

### 6. Keep Telebirr on Next.js

Backend routes:

- `POST /api/v1/payments/telebirr/initialize`
- `POST /api/v1/payments/telebirr/notify`

Decision:

- Keep checkout initialization and server notification handling in Next.js.
- Do not proxy `/payments/telebirr/initialize` or
  `/payments/telebirr/notify` to the backend.
- The backend route is not usable from the web deployment because of the
  current IP/network restriction.
- Keep the existing Next.js Telebirr config, checkout, notification, verify,
  and return handling.

Relevant source:

- [`app/api/pay/telebirr/route.ts`](../app/api/pay/telebirr/route.ts)
- [`app/api/pay/telebirr/notify/route.ts`](../app/api/pay/telebirr/notify/route.ts)
- [`app/api/pay/verify/route.ts`](../app/api/pay/verify/route.ts)

## Priority 2: state/config integrations

### 7. Notification read/unread state

Backend routes:

- `POST /api/v1/notifications/read`
- `GET /api/v1/notifications/unread/count`

Plan:

1. Add read and unread-count functions to the notification service.
2. Mark notifications read when a notifications page/item is opened.
3. Use backend unread count for badges.
4. Keep local calculation only as a temporary fallback.

### 8. Chat archive/unread count

Backend routes:

- `POST /api/v1/chats/{peer_id}/archive`
- `GET /api/v1/chats/unread/count`

Plan:

1. Add archive and unread-count functions to `chatApi`.
2. Add archive action to the chat inbox UI.
3. Use backend unread count for navigation badges.
4. Keep existing local seen state for message display.

### 9. Catalog nearest-services route

Backend route:

- `GET /api/v1/catalog/services/nearest`

Current frontend:

- Has a nearby sort mode but sorts the loaded list client-side.

Plan:

1. Add a backend nearest-services call with location parameters.
2. Use it only when the user selects nearby sorting.
3. Keep the current client-side sort as a fallback for missing location.
4. Do not call nearest-services when no location is available.

### 10. Backend language/currency configuration

Backend routes:

- `GET /api/v1/config/currencies`
- `GET /api/v1/config/currency`
- `GET /api/v1/config/languages`
- `POST /api/v1/settings/languages`

Plan:

1. Confirm whether staging config is expected to control web language/currency.
2. Add a small config service for these routes.
3. Use backend values only where the UI currently has a server-configurable
   choice.
4. Keep browser locale as the fallback.
5. Do not replace the existing locale switch with a backend round-trip on every
   render.

### 11. Storage delete for backend document replacement

Backend route:

- `DELETE /api/v1/storage/delete`

Current frontend:

- Uploads verification documents through `/storage/upload`.
- Deletes previous files through Supabase storage in the Supabase-mode path.
- Backend mode does not delete the previous file.

Plan:

1. Add a backend storage-delete wrapper.
2. Use it after a replacement upload succeeds.
3. Never delete the previous file before the replacement upload succeeds.
4. Keep Supabase deletion only in Supabase mode.

## Priority 3: optional/decision-only routes

These routes have a frontend feature but do not currently need a new
integration:

- `GET /api/v1/payments/status`: purpose-specific verify routes already cover
  the current payment flows.
- `POST /api/v1/providers/me/offers/{offer_id}/create-booking`: current accept
  route already creates and links the booking.
- `GET /api/v1/catalog/services/category/{category_id}`: frontend uses
  `/catalog/services?categoryId=...`.
- `GET /api/v1/catalog/banners`: frontend uses `/config/banners`.
- `GET /api/v1/config/coupons`: frontend uses `/catalog/coupons`.
- `GET /api/v1/config/taxes`: frontend uses `/config/taxes`.
- `POST /api/v1/storage/upload-batch`: no current UI requires batch upload.
- `GET /api/v1/customers/me/service-details/{detail_id}`: frontend only needs
  list behavior.
- `GET /api/v1/customers/me/offers/{offer_id}`: frontend only needs list and
  booking lookup.
- `DELETE /api/v1/providers/me/documents/{document_id}`: no document-delete UI.
- `DELETE /api/v1/customers/me/bookings/{booking_id}/unpaid`: no current
  unpaid-booking cleanup UI.

Provider document deliveries are integrated end to end: admins choose whether
the provider acknowledges a shared document or uploads a signed PDF, and
providers can submit documents requested by admins. Booking-document uploads
remain separate and need a backend booking-document endpoint before they can be
integrated.

## Contract verification and test plan

### Contract check

1. Update `docs/api/openapi-staging.json` from live staging.
2. Add a CI check that compares frontend static API paths against the OpenAPI
   snapshot.
3. Fail the check for literal frontend calls absent from live OpenAPI.
4. Allow only explicit dynamic route templates and known proxy routes.
5. Run the check on frontend changes and backend staging changes.

### Unit tests

Add focused tests for:

- Accept-bid request and response.
- Customer job update and close.
- Provider decline/refund sequence.
- OTP verify before status transition.
- Notification read/unread count.
- Chat archive/unread count.
- Storage delete after successful replacement.
- Telebirr initialize/notify/verify/return.

### Staging E2E tests

Add staging flows for:

1. Customer creates a job, provider bids, customer accepts bid.
2. Customer edits/closes a job.
3. Provider rejects paid booking and refund completes.
4. Provider verifies OTP and starts service.
5. Provider completes booking and payout completes.
6. Telebirr initialize, notify, verify, and return.
7. Notification/chat unread states.
8. Nearby catalog sort with location.

## Delivery sequence

1. Refresh OpenAPI snapshot and add contract check.
2. Resolve backend accept-bid contract.
3. Integrate customer job update/close.
4. Integrate provider decline/refund/OTP.
5. Integrate payment payout/refund; keep Telebirr on Next.js.
6. Integrate state/config routes.
7. Run contract check, targeted tests, then staging E2E.

## Exit criteria

- No frontend literal API call is absent from live staging OpenAPI.
- All Priority 0/1 flows pass staging E2E.
- No frontend flow compares sensitive OTP/state locally when a backend
  verification route exists.
- Live staging OpenAPI and the saved snapshot are identical.
- Backend source-only routes are not used unless deployed to live staging.
