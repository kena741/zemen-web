## Run with Docker Compose

Install Docker with the Compose plugin, then create the local environment file:

```bash
cp .env.example .env
```

Fill in the Supabase, Edge Functions, site URL, Google Maps, and Firebase values
in `.env`. `SUPABASE_SERVICE_ROLE_KEY` is supplied only to the running
container; it is not passed to the Docker build. Keep `.env` private and do not
commit it.

Build and start the production app:

```bash
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000). To view logs or stop the
app, run:

```bash
docker compose logs -f web
docker compose down
```

The `NEXT_PUBLIC_*` values are compiled into browser assets during the image
build. Rebuild the image with `docker compose up --build -d` after changing
those values.

### Coolify

Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as
build-time variables in Coolify; Next.js needs them to generate the static blog
pages and browser bundle. Configure the other `NEXT_PUBLIC_*` variables as
build-time variables as well so their values are included in browser assets.
Set the remaining variables as runtime variables. In particular,
`SUPABASE_SERVICE_ROLE_KEY` is runtime-only and must not be a build-time
variable. Trigger a new deployment after changing build-time values.

## Bing Webmaster Tools and IndexNow

### Site verification

The root layout renders `<meta name="msvalidate.01">` from
`BING_SITE_VERIFICATION` (falling back to `NEXT_PUBLIC_BING_SITE_VERIFICATION`)
and `google-site-verification` from `GOOGLE_SITE_VERIFICATION` (falling back to
`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`). Static pages are prerendered, so in
Coolify set them as build-time **and** runtime variables, then redeploy.

### IndexNow

- `INDEXNOW_KEY` (runtime): 8-128 characters of `a-z A-Z 0-9 -`, e.g.
  `openssl rand -hex 16`. The key is public by design: `proxy.ts` serves it at
  `https://zemenservice.com/<INDEXNOW_KEY>.txt`. Empty = IndexNow off.
- `INDEXNOW_WEBHOOK_SECRET` (runtime): bearer token for `POST /api/indexnow`,
  e.g. `openssl rand -hex 32`. Empty = endpoint returns 503.
- `INDEXNOW_DRY_RUN=1` logs instead of submitting. Development builds never
  submit. Use it whenever you run `next start` locally with a key set.

`lib/indexnow.ts` (`submitToIndexNow`) normalizes URLs to the canonical origin,
keeps only public marketing pages (the sitemap's set), dedupes, skips URLs
already submitted with the same last-modified date (or in the last 10 minutes
when there is none), batches 10,000 URLs per request and logs every response.

Public content is edited outside this app (blog and catalog in
lolelink-admin, provider listings straight to Supabase), so submissions are
driven by **Supabase database webhooks**. In Supabase: Database → Webhooks →
Create, once per table `blog_post`, `category`, `sub_category` and `service`:

- Events: Insert, Update, Delete
- Type: HTTP Request, `POST https://zemenservice.com/api/indexnow`
- HTTP header: `Authorization: Bearer <INDEXNOW_WEBHOOK_SECRET>`

`lib/indexnow-changes.ts` maps each change to the pages it affects and ignores
drafts, hidden listings and updates that only touch fields the pages do not
show (views, likes, reviews). Code-only changes (page copy, videos) ship with a
deploy; submit those by hand:

```bash
curl -X POST https://zemenservice.com/api/indexnow \
  -H "Authorization: Bearer $INDEXNOW_WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"urls": ["/about", "/services/maintenance/electrician"]}'
```

Add `"dryRun": true` to see what would be sent without calling IndexNow.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# zemen-web
