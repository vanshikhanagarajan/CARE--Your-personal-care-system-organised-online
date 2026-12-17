<p align="center">
  <img src="public/care.png" width="210" alt="CARE" />
</p>

# CARE

CARE is a personal-care organizer for skincare, haircare, body care, oral care and personal hygiene. Save a profile, record the products you own and build a routine around your preferences and the available product evidence.

[Desktop preview](docs/ui/login.png) · [Mobile preview](docs/ui/login-mobile.png) · [Design system](UI_DESIGN_SYSTEM.md)

## Features

- **Account and profile** — Supabase email authentication, recovery, personal preferences, allergies and ingredient exclusions.
- **My Shelf** — Search by name, brand or barcode, scan with a camera, create private entries and edit product notes.
- **Product details** — View available photos, original label text, normalized ingredients, sources and unresolved information.
- **My Routine** — Generate, edit, reorder and save morning, evening and weekly steps. Review uncertain package details and see why products were left out.

CARE cannot establish product safety or diagnose medical conditions. Check the current label for your market.

## Technology and architecture

| Layer | Implementation |
| --- | --- |
| Interface | Next.js App Router, React, TypeScript, Tailwind CSS, Lucide, locally bundled Fontsource fonts |
| Browser capabilities | ZXing barcode scanning, SVG logo masks and WebGL water with a static fallback |
| Application server | Next.js Server Actions and route handlers, Zod validation, optional OpenAI Responses API |
| Identity and persistence | Supabase Auth, cookie sessions, PostgreSQL, row-level security and transactional SQL functions |
| Checks | TypeScript, ESLint, PGlite and Playwright Core with Chrome |

The browser uses the publishable Supabase key. Protected pages verify the session. Profile, shelf and routine operations use owner-scoped access. Catalogue lookups check PostgreSQL first. Server-side providers can retrieve missing records, and the privileged writer handles shared catalogue ingestion. Private shelf rows reference catalogue products independently.

The [routine engine](ROUTINE_ENGINE.md) validates owned products and profile constraints before scheduling. It rechecks proposed steps on save and retrieval. A deterministic planner works without an OpenAI key. Available evidence and the user's shelf determine which steps can be generated.

## Installation

Use Node.js 24 LTS with npm, Git and a Supabase development project. The application declares Node.js 22.12 or later. Node.js 24 is recommended for the maintenance scripts that import TypeScript directly.

From the repository root, install the locked dependency versions.

```sh
npm ci
```

For a new checkout, copy the environment template **only if you do not already have a local configuration**.

```sh
cp -n .env.example .env.local
```

In PowerShell use `if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }`.

## Environment variables

Edit the untracked `.env.local` beside `package.json`. Use the [Supabase dashboard](https://supabase.com/dashboard) project Connect dialog and Settings → API Keys.

| Variable | Scope and purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Required. Project HTTPS URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Required. Browser-safe publishable key from the same project. |
| `SUPABASE_SECRET_KEY` | Server only. Required for privileged catalogue writes and administrative test scripts. Use a dedicated development secret. |
| `OPEN_BEAUTY_FACTS_USER_AGENT` | Required for Open Beauty Facts requests. Include a real project contact address in the format `CARE/0.1 (contact@example.org)`. The provider receives this contact. |
| `OPENAI_API_KEY` | Optional server credential for assisted routine selection. API usage may incur charges. |
| `OPENAI_MODEL` | Optional. Leave unset to use the configured default, `gpt-4.1-mini`. |

Keep secrets out of public variables, Git, screenshots and logs. No database password is needed for dashboard setup. See [Supabase key handling](https://supabase.com/docs/guides/api/api-keys).

## Database setup

1. Create an empty Supabase development project with the Data API enabled.
2. In the SQL Editor, run each complete file in [supabase/migrations](supabase/migrations) once, in ascending filename order. The five migrations install the schema and access policies, profile save function, catalogue ingestion, shelf operations and routine persistence.
3. Optionally run [demo_30.sql](supabase/seeds/demo_30.sql) after the migrations for 30 product identities across the five categories. Review its membership checks before using it on an existing project. It does not copy user data, photos or enriched ingredient records.
4. Enable email authentication. Set the local Site URL to `http://localhost:3000` and allow both callback URLs below. Use a development inbox you control.

```text
http://localhost:3000/auth/callback
http://localhost:3000/auth/callback?flow=reset
```

See [Supabase setup](SUPABASE_SETUP.md) for the account verification checklist. Never apply the historical planning schema.

## Local development

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000). Register, confirm your email if prompted, save My Profile and add products to My Shelf. Camera access requires permission and a secure context such as localhost or HTTPS. Manual barcode entry is available.

In development, **Load demo shelf** adds seeded items to the signed-in account. Product identities alone do not guarantee routine eligibility. A fresh database will have less evidence than the enriched development catalogue. Supply authorized data before expecting the same routine results.

### Checks and production build

```sh
npm run typecheck
npm run lint
node scripts/profile.mjs
node scripts/database.mjs
npm run build
npm start
```

Stop the development server before using the same port for the production server. With Chrome and the development server running, `node scripts/smoke.mjs` and `node scripts/access.mjs` exercise the opening and signed-out flows. Hosted integration scripts can create users and write records. Use a separate test project and inspect their prerequisites first.

## Data sources

- [Open Beauty Facts](https://world.openbeautyfacts.org/data) supplies community product records and photos where available. Preserve contributor attribution and review the ODbL, DbCL and applicable photo licences before redistribution.
- [PubChem PUG REST](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest) supports chemical identity checks. Source-specific rights and ambiguous matches require review.
- [European Commission CosIng](https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database_en) is a reference. CARE supports licensed file imports and EU glossary matching. Historical function references do not establish current regulatory status.

See [data source notes](DATA_SOURCES.md) for provider limits, historical findings and attribution. Do not run legacy import procedures as part of a fresh installation.

## Project structure

```text
src/app/               Routes, server-rendered pages and shared styles
src/components/        Authentication, profile, shelf, scanner and routine UI
src/lib/               Validation, ingredient parsing and scheduling logic
src/server/            Session handling, server actions and data providers
src/proxy.ts           Session refresh and protected-route handling
supabase/migrations/   Ordered PostgreSQL schema and policy changes
supabase/seeds/        Reviewed demo identity seed
public/                CARE logo and water fallback
scripts/               Checks, ingestion utilities and browser tests
docs/ui/               Selected public interface previews
```

## Publication scope

The repository contains application source, migrations, the identity seed and selected first-party visuals. Local planning files, signed-in screenshots, private reports, database copies and third-party dataset snapshots stay outside Git. The user-supplied logo and CARE branding remain subject to their owner's rights.

Some historical checks require local inputs. `phase6.mjs` and `routine-test.mjs` require authorized `scripts/product-evidence.json` and `scripts/reviewed-variants.json`. The demo replacement and verification scripts require the historical `products_seed_30.json` snapshot. The enriched browser tests also expect matching database records. None of these files is required to compile the app.

No open-source licence is granted for CARE. Third-party dependencies and source materials retain their respective terms.
