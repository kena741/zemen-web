# Payment before Booking on new checkout

New checkout must not persist an unpaid Booking. Gateway Initial Payment verifies first, then creates a paid Booking from a client Checkout Draft + `tx_ref`. Wallet Initial Payment is an atomic create+debit. Offer may exist unpaid; Follow-on Payment updates an existing Booking without an unpaid Initial Payment state. Same Payment Reference is idempotent; Orphan Settlements are support-reconciled. Legacy unpaid rows stay forward-only.

**Considered:** create-then-pay (current; leaves 0% Bookings); unpaid draft/Payment Intent rows (rejected — “do not store unpaid”); create-then-delete on abandon (still creates unpaid).

**Consequences:** `/api/pay/verify` must create Booking when `bookingId` is absent but Checkout Draft is present; Telebirr/Chapa init for Initial Payment must not require a Booking id; BE needs atomic wallet create+debit; FE `POST /bookings` may send `paymentCompleted: true` only after settlement.
