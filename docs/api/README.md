# Zemen backend API

Pulled from [kena741/zemen_backend](https://github.com/kena741/zemen_backend) live Cloud Run services.

| Env | Base URL | OpenAPI | Docs |
|-----|----------|---------|------|
| Staging | https://zemen-service-backend-staging-558278833956.europe-west4.run.app | [openapi-staging.json](./openapi-staging.json) | [/docs](https://zemen-service-backend-staging-558278833956.europe-west4.run.app/docs) |
| Production | https://zemen-service-backend-prod-558278833956.europe-west4.run.app | [openapi-prod.json](./openapi-prod.json) | [/docs](https://zemen-service-backend-prod-558278833956.europe-west4.run.app/docs) |

- Health: `GET /api/v1/health`
- Prefix: `/api/v1/...`
- Supabase inventory (shared DB): [schema_inventory.json](./schema_inventory.json) (`project_ref=rffptyqhqvzrpmyxlwwu`)

Refresh (files are gitignored; keep a local copy for diffs):

```bash
STAGING_API=https://zemen-service-backend-staging-558278833956.europe-west4.run.app
curl -sS "$STAGING_API/openapi.json" -o docs/api/openapi-staging.json
```

Last pulled staging OpenAPI (29 Dec 2026): **288 paths / 377 operations**. Production has 176 paths. The staging spec now includes `/auth/login/customer|provider`, jobs bid and accept-bid, `/config/settings/{id}`, `/bookings/recurring-cycle-due/scan`, provider booking `decline` / `refund-on-decline` / `verify-otp`, and `/notifications/read` + `/notifications/unread/count`. It has no `fcm-token` path; the FCM token goes through `PATCH /customers/me`.

FE sync (staging/`DATA_MODE=backend`): provider profile/docs/company/banks, customer reviews/offers/saved-services, contact/policy/recurring, accept-bid, recurring scan/advance via setOrder, `/payments/settings` → gateway toggles. Still intentional gaps: public blog (admin-only APIs), customer-complete payout (provider-owned `/payments/bookings/{id}/complete`; customer falls back to setOrder status), pay-verify hybrid Next routes.

## Production frontend flip gate

Do **not** set `NEXT_PUBLIC_DATA_MODE=backend` on production until prod OpenAPI includes:

- `/api/v1/auth/login`
- `/api/v1/auth/session/restore`
- `/api/v1/storage/upload`

Check locally / in Cloud Build:

```bash
npm run check:prod-backend-gate
```

Staging may ship backend mode while prod backend catches up. Never point production frontend at the staging API.
