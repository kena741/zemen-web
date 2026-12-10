# Zemen Service

Customer booking and payment language for the customer web app and its staging backend.

## Language

### Booking & payment

**Booking**:
A confirmed service engagement. From new checkout it exists only after Initial Payment has settled (gateway verify, successful wallet debit, or zero-due/free). It is never persisted unpaid from that flow.
_Avoid_: unpaid booking, pending_payment booking (as the outcome of new checkout)

**Initial Payment**:
The first successful settlement that creates a Booking for a new checkout (including zero-due as already settled).
_Avoid_: deposit (unless we later define partial prepaid), booking hold

**Checkout Draft** (client-only):
The book payload the client holds until verify; it is not domain state and must not be stored as an unpaid Booking or server unpaid draft.
_Avoid_: Payment Intent (as unpaid domain entity), unpaid draft row

**Offer**:
A negotiation artifact (custom price / bid) before a Booking exists. It may exist unpaid; it is not a Booking.
_Avoid_: unpaid booking for custom offer, pending custom booking

**Follow-on Payment**:
A settlement against an existing Booking (remaining balance, extras, next cycle). It does not create a Booking and must not put that Booking into an unpaid Initial Payment state while money is in flight.
_Avoid_: new booking per top-up, unpaid booking for remaining balance

**Payment Reference** (`tx_ref`):
The gateway settlement id. At most one Booking is created per Initial Payment reference; repeats resolve to that same Booking.
_Avoid_: duplicate booking per refresh, new booking on re-verify

**Orphan Settlement**:
Gateway money that cleared without a Booking because Checkout Draft was missing or create failed. It is not a Booking; reconciliation is via Payment Reference / support — no auto-wallet credit, no invented Booking.
_Avoid_: auto Booking, silent wallet top-up

**Legacy Unpaid Booking**:
A Booking created unpaid by the old create-then-pay flow. Forward-only: left as-is; may still show awaiting payment.
_Avoid_: mandatory migration before shipping the new rule

**Wallet Initial Payment**:
Creating a Booking by debiting wallet in one atomic commit (Booking appears only if debit succeeds). Not create-then-debit.
_Avoid_: unpaid booking then pay-wallet, delete-if-debit-fails
