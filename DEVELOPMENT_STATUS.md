# CARE development status

## First publication review

Initialized an empty main branch. No previous tracked files or commits existed in this workspace. The proposed source distribution includes the official logo, the procedural water poster, signed-out previews, five migrations and the owner-supplied identity seed. Raw datasets, planning references, third-party photos, signed-in captures and local configuration remain outside Git. See the [README](README.md) for prerequisites and limitations of the source-only checkout.

Type checking, linting, production build, profile checks and isolated database policy tests passed. Applying the seed twice to a fresh migrated PGlite database left 30 product identities. No live database change or publication was performed for this review.

## Branded UI implementation

See [UI design system](UI_DESIGN_SYSTEM.md) and [browser captures](docs/ui/). Implemented the original-logo opening, procedural WebGL water and static poster, glass authentication forms, responsive navigation, profile assessment, shelf cards and filters, product and ingredient details, camera dialog and three routine periods. No database migrations, product changes or routine rule changes during this phase.

Chrome screenshots were inspected at the initial stroke, branch growth, blurred lettering, complete logo and login. The public logo file matches the original SHA-256. Skip, session refresh, reduced motion and password visibility passed. Login, logout, protected redirects, invalid callbacks, signup and reset form transitions, authenticated password change and subsequent sign-in passed. Email delivery, new-user email verification and email recovery links were not exercised.

scripts/ui-browser.mjs checked 375, 390, 768, 1024, 1440 and 1920px with no horizontal overflow on authentication, profile, shelf, product details and generated routines. Profile field coverage, saving and reload passed. Shelf browser checks covered 30 items, five filters, search, synthetic EAN-8 and EAN-13, camera denial and cleanup, manual entry, editing and removal. All nine existing photos decoded. The other 21 remain unavailable. No physical camera test.

The routine test saved 16 edited steps, verified logout persistence, isolation and rollback, and repeated the restricted-profile package check flow. Temporary test accounts were removed. Profile and routine unit tests, ESLint, type checking and production build passed. Chrome viewport checks do not replace real-device or assistive technology testing.

## Routine eligibility repair

The restricted test reproduced 30 excluded and zero steps using latex and niacinamide exclusions. Confirming only the toothbrush and shampoo in the test account produced 2 eligible, 28 excluded and 3 saved steps (one per period). Reload retained all three. Changing profile exclusions invalidated the checks. Test accounts were removed. Planner tests, type checking, ESLint and production build passed. The affected owner's post-fix result remains unverified.

The affected account screenshots showed 30 shelf rows, 0 eligible, 30 excluded, all categories selected and an empty saved plan. Owner-only access prevented independent inspection of private rows. The old rules blocked unresolved ingredient names, community labels and missing accessory materials whenever any exclusion existed. Even “None” counted as an exclusion. The same filter supplied the generator and manual options. Products outside the seed were unconditionally blocked.

The editor now shows counts, filter state, reviewable package checks and individual exclusions. Checks require explicit confirmation for one owned package at a time. They are stored under user_profiles.preferences.packageChecks with an owner, product, profile and evidence fingerprint. Saving the profile clears checks. Known matches and conflicting evidence cannot be overridden. No migration or permission change. No existing account data edited during testing.

Chrome tests used the actual Supabase catalogue in temporary accounts. The 30-item baseline with None and N/A produced 14 eligible items including optional and overlapping choices, 16 excluded, 7 morning, 7 evening and 2 weekly steps. Nine lacked confirmed directions (3, 12, 19, 21, 26–30), two had conflicting formulas (14, 18), one required hair colour confirmation (8), and four lacked supported scheduling rules (7, 10, 13, 22). Numbers refer to PRODUCT_VERIFICATION.md. Generation and saving returned HTTP 200. No OpenAI key was loaded. Browser editing, filters, ordering, manual addition, nine catalogue photos, logout and login, shelf removal, cross-account isolation and rollback passed.

## Phase 6 · 17 December 2026

Hosted verification found all 30 approved products linked to evidence, including comparison listings. See the local PRODUCT_VERIFICATION.md report and [planning rules](ROUTINE_ENGINE.md). Remaining gaps include 21 photos, physical pack confirmation, unresolved label names, current CosIng inventory and live OpenAI testing. OPENAI_API_KEY was absent at the last check.

The hosted routines migration was exercised in Chrome with two temporary accounts and the approved selection. Empty shelf, generation, editing, reordering, schedule changes, save and retrieval of 16 steps, logout and login, changed exclusions, shelf removal, regeneration and manual addition passed. Cross-account reads, updates and references were denied and the invalid transaction rolled back. Test accounts were removed. No personal demo account session was used.

Database migration tests, demo verification, planner tests including malformed responses and simulated service failures, authentication, profile, shelf, search and barcode regression checks passed. Chrome decoded the nine photos on shelf and catalogue pages and checked search, barcode and details. Physical camera use was not tested.

Final type checking, ESLint and Next.js production build passed. The local routine URL responded successfully.

## Historical demo replacement before enrichment

The user applied supabase/seeds/demo_30.sql in Supabase SQL Editor after approval. scripts/verify-demo.mjs confirmed 30 active variants and the previous 30 preserved with their original IDs and barcodes. The prior products_seed_30.json and CATALOGUE_VERIFICATION.md describe the previous selection only. All new variants remain pending verification.

Chrome verified six products per category, Personal Hygiene, pending labels, search, synthetic camera decoding, manual CRUD, cross-user isolation, persistence and repeat demo loading. Temporary accounts were removed. Existing shelves are additive because the database does not distinguish manually owned items from earlier demo loads. The offline scripts/test-demo-seed.mjs test passed for repeat runs, preservation and conflict rollback. Type checking, lint and production build passed.

## Phases 4 and 5 — catalogue and My Shelf

- Supabase migration 004 applied and verified. Live Open Beauty Facts, EU Publications Office glossary, NIST CAS checks and PubChem PUG REST succeeded. No full CosIng bulk source verified. No safety scoring or routine implementation.
- Hosted counts checked directly. 30 products, six per category, 30 checksum-valid text barcodes, 30 responding image URLs, 30 ingredient texts, 29 India market tags, 632 ordered links, 338 normalized label strings, 235 distinct stored EU matches, three confirmed PubChem compounds. 131 occurrences remain unresolved. See CATALOGUE_VERIFICATION.md and products_seed_30.json. The first import added 29 products alongside the existing one. Two reruns each skipped all 30 and added zero glossary rows.
- My Shelf supports owned and catalogue views, category filters, database-first lookup by name, brand and barcode, product details, private notes and manual CRUD. In development, sign in at http://localhost:3000/shelf and choose Load demo shelf → Add all 30. This never targets another account. Existing user shelves were not prefilled.
- scripts/shelf-browser.mjs passed on Chrome with two temporary accounts that were removed after testing. Verified initially empty shelf, catalogue counts and filters, search, barcode confirmation, details, notes, duplicate prevention, unknown barcode and manual entry, removal, logout and login persistence, cross-user isolation, repeated demo loads and individual removal.
- Simulated EAN-8 and leading-zero EAN-13 streams decoded in ZXing. UPC-A equivalent lookup, denied permission fallback, repeated-frame suppression and stream cleanup passed. Physical webcam and phone camera tests remain manual. Use HTTPS off localhost. See DATA_SOURCES.md.
- scripts/database.mjs and scripts/catalogue-test.mjs passed including external timeout and role tests. Type checking, ESLint and Next production build passed. Next development action argument logging disabled for privacy.

## Foundation

- Inspected the planning documents, SQL table definitions and CSV. All 30 rows are unverified placeholders. No reference files were imported or changed.
- Installed checksum-verified portable Node.js 24.24.0 with npm 11.21.3 and MinGit 2.56.1.windows.2 under ignored .tools. No global PATH changes.
- Manually scaffolded Next.js App Router with TypeScript and Tailwind CSS in the existing workspace. Added a static preview and a Chrome smoke test. No credentials needed for the preview.

## Local commands

From PowerShell in CARE, use `.\care.cmd run dev -- --hostname localhost` and visit http://localhost:3000. The wrapper temporarily adds local tools to PATH. On a new checkout install Node.js 24 and Git, then run `npm ci`. With the server running, run `.\.tools\node-v24.24.0-win-x64\node.exe scripts/smoke.mjs` or use system Node with Chrome installed.

## Phase 3 — data integration, 2026-12-17

- Read DATA_SOURCES.md for provider contracts, imports, licensing, operational limits and test commands. Migration 003 was applied by the user and verified through hosted Supabase. All four environment settings loaded. No secret or contact address was found in 15 production browser assets.
- Open Beauty Facts live lookups and search passed. NIVEA Creme 42164104 persisted with 21 ordered label entries. Missing ingredients and unknown barcode tested separately. Shared data stays separate from the shelf.
- PubChem live lookup passed for glycerin CID 753. Stored EU glossary name GLYCERIN lacks independent CAS evidence so the hosted result remains a candidate. Alias resolution and compound persistence passed in isolated PostgreSQL. No safety scoring.
- EU glossary importer verified with 30,418 parsed names and one hosted reference. The full CosIng inventory is blocked pending a documented, licensed source. JSON importer available. No bulk import.
- scripts/database.mjs, scripts/catalogue-test.mjs and scripts/hosted-catalogue.mjs passed, including duplicate prevention, timeout, access control and database-first retrieval. All five API endpoints passed signed-in Chrome testing via scripts/catalogue-browser.mjs. A temporary Supabase user could not read other profiles or invoke ingestion. Login, profile save, refresh, logout and HTTP 400, 401 and 404 checks passed. Temporary account removed.
- npm run lint, npm run typecheck, npm run build, scripts/access.mjs and scripts/smoke.mjs passed. The 30-product catalogue, shelf UI and routine generation remain deferred.

## Phase 2 implementation and verification — 2026-12-17

Phase 1 rechecked with npm ls --depth=0, TypeScript and HTTP 200. Supabase SSR 0.12.7 and supabase-js 2.120.1 were already installed.

- Two versioned SQL migrations under supabase/migrations define 12 RLS-protected tables, taxonomy, provenance, composite ownership constraints and an atomic profile save function. Shared records are read-only for authenticated accounts. No template products imported.
- Implemented Supabase SSR cookie clients, proxy refresh, protected server checks, email/password forms, PKCE callback, logout, recovery and profile viewing/editing. Email comes from Auth. Optional fields use profile JSON and exclusions use separate rows. Shelf and routine are placeholders.
- npm run lint, npm run build and npm run typecheck passed after fixing a navigation link. Build ran without Supabase configuration. Rebuild with project settings before deployment.
- node scripts/database.mjs passed twice in isolated PGlite PostgreSQL with Supabase-compatible role and identity fixtures. Checked both migrations, category count, RLS, two-owner isolation, unauthorized writes, routine ownership, barcode zeros, profile creation, reading, editing and rollback. This harness does not exercise Supabase Auth.
- node scripts/profile.mjs passed validation tests. Chrome scripts/smoke.mjs and scripts/access.mjs passed on localhost:3000. Verified HTTP 200, landing layout, signed-out redirects while unconfigured, invalid callback, auth form switching and disabled setup state.
- Live connection verified after .env.local setup. Supabase Auth settings returned 200 with email signup enabled and confirmation required. Anonymous user_profiles query denied (401, 42501). Chrome scripts/access.mjs passed again with forms enabled and all four protected routes redirecting.
- User confirmed the initial profile save, session and profile persistence after refresh, editing and saving, logout and repeat login, retrieval of the edited profile after login, and navigation to the My Shelf and My Routine placeholders.
- Password recovery remains unverified. Two-owner policy checks passed locally. A hosted cross-account read check subsequently passed in Phase 3.

## Verification on 2026-12-17

- npm installed runtime and development dependencies. Audit reported zero vulnerabilities across 389 packages. ESLint 9.39.5 is deprecated. Check plugin compatibility before upgrading.
- npm run lint produced no diagnostics. npm run typecheck passed.
- Next.js 16.5.2 started on localhost port 3000 outside the sandbox after spawn EPERM. Chrome passed scripts/smoke.mjs for HTTP 200, title, heading, five categories, Tailwind display, no horizontal overflow at 375px and no uncaught page errors. A subsequent curl check returned 200.
- Production build and external services were not tested. No outstanding foundation blocker.
