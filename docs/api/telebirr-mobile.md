# Telebirr payments — mobile API

The mobile app calls the Next.js payment routes on the web host. It never calls Telebirr directly and never holds Telebirr keys.

- Base URL: `https://zemenservice.com` (production) or your staging web host.
- All bodies are JSON. Send `Content-Type: application/json`.
- Send `Authorization: Bearer <access token>` when you have one. Booking verify uses it to create or update the booking.

## 1. Start payment

`POST /api/pay/telebirr`

### Request body

| Field | Type | Required | Notes |
|---|---|---|---|
| `amount` | number or string | yes | ETB, from `1` to `500000` |
| `purpose` | string | no | `wallet` (default), `booking`, `tier` / `service-tier`, `activation` |
| `mode` | string | no | `h5` (default) or `miniapp` (inside Telebirr SuperApp) |
| `user_id` | string | yes for `wallet` | User who gets the top-up |
| `account_type` | string | no | `customer` (default) or `provider` |
| `return_path` | string | no | Web return path, default `/pay/done` |
| `email` | string | no | Customer email |
| `first_name` | string | no | Customer first name |
| `last_name` | string | no | Customer last name |
| `phone_number` | string | no | Customer phone |
| `provider_id` | string | no | Provider for `booking`, `tier`, `activation` |
| `booking_id` | string | no | Booking for `booking` |
| `service_id` | string | no | Service for `booking` |
| `plan_id` | number | no | Plan for `tier` |
| `from_tier_max` | number | no | Current plan for `tier` |
| `to_tier_max` | number | no | Target plan for `tier` |

### Success response — `200`

| Field | Type | Notes |
|---|---|---|
| `status` | string | `"success"` |
| `checkout_url` | string | Open in a browser. Use for `h5`. |
| `raw_request` | string | Signed JSON string for SuperApp `js_fun_start_pay`. Use for `miniapp`. |
| `tx_ref` | string | Keep this. Send it to verify. |
| `prepay_id` | string | Telebirr prepay id |
| `merchant_app_id` | string | Telebirr merchant app id |
| `merch_code` | string | Telebirr merchant code |
| `amount` | string | Amount with 2 decimals, e.g. `"100.00"` |
| `mode` | string | `h5` or `miniapp` |

Errors: body is `{ "error": "..." }`.

| Code | Meaning |
|---|---|
| `400` | Bad amount (outside 1–500000) |
| `500` | Telebirr is not configured, or the gateway failed |

## 2. Confirm payment

`POST /api/pay/verify`

Call this after the user comes back from Telebirr. If the answer is `202`, wait about 2 seconds and call again.

### Request body

| Field | Type | Required | Notes |
|---|---|---|---|
| `tx_ref` | string | yes | From the start response |
| `gateway` | string | yes | `"telebirr"` |
| `purpose` | string | yes | `wallet`, `booking`, `tier` / `service-tier` |
| `amount` | string | yes for `wallet` | Amount paid |
| `userId` | string | yes for `wallet` | Wallet owner |
| `accountType` | string | no | `customer` or `provider` |
| `bookingId` | string | yes for `booking` (existing) | Booking id |
| `bookingDraft` | object | yes for `booking` (new) | Checkout draft, see below |
| `providerId` | string | yes for `tier` | Provider that upgrades |
| `toTierMax` | number | yes for `tier` | Target plan |
| `nextCycle` | boolean | no | Advance recurring booking period |
| `extraPayment` | boolean | no | Mark as extra payment |
| `remainingBalance` | boolean | no | Pay remaining balance |
| `billingInterval` | string | no | For `nextCycle` |
| `billingIntervalCount` | number | no | For `nextCycle` |

`bookingDraft` fields: `providerId`, `serviceId`, `firstName`, `lastName`, `phoneNumber`, `bookingDate`, `startTime`, `quantity`, `description`, `address`, `location`, `price`, `subTotal`, `discount`, `postJob`, `serviceDetails`, `coupon`.

### Responses

| Code | Body | Meaning |
|---|---|---|
| `200` | `{ "status": "success", "purpose", "gateway", "tx_ref", "bookingId"? }` | Payment is confirmed and applied |
| `202` | `{ "status": "pending", "error": "Payment not confirmed yet", "tx_ref" }` | Wait and call again |
| `400` | `{ "error": "..." }` | Missing or bad field |
| `402` | `{ "status": "failed", "error", "tx_ref" }` | Payment failed |
| `501` | `{ "error": "..." }` | Purpose not supported for Telebirr yet |
| `502` / `503` | `{ "status": "error", "error", "tx_ref", "bookingId"? }` | Gateway error, or paid but booking not saved — call verify again |

`bookingId` is present in the `200` response for `booking` purposes.

## 3. Telebirr callback (server only)

`POST /api/pay/telebirr/notify` — Telebirr calls this. The mobile app must not call it.

## Sample flow (wallet top-up, H5)

1. App starts payment:
   ```http
   POST /api/pay/telebirr
   Authorization: Bearer <token>
   Content-Type: application/json

   { "amount": 100, "purpose": "wallet", "user_id": "u_123", "account_type": "customer", "mode": "h5" }
   ```
2. App gets `{ "status": "success", "tx_ref": "web...", "checkout_url": "https://...", "mode": "h5", ... }`.
3. App opens `checkout_url` in a browser. User pays on Telebirr.
4. User returns to the app. App calls verify with the saved `tx_ref`:
   ```http
   POST /api/pay/verify
   Authorization: Bearer <token>
   Content-Type: application/json

   { "tx_ref": "web...", "purpose": "wallet", "amount": "100", "gateway": "telebirr", "accountType": "customer", "userId": "u_123" }
   ```
5. If the answer is `202`, wait 2 seconds and repeat step 4.
6. On `200`, the wallet is credited. Show success. On `402`, show failure.

Inside Telebirr SuperApp: send `"mode": "miniapp"`, then pass `raw_request` to `js_fun_start_pay`. Everything else is the same.
