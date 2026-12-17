# CARE routine engine

Package checks are available only for otherwise supported uses with uncertain ingredient or material evidence. Check the actual regional pack before confirming. A known exclusion match always takes precedence. Undo a check when replacing the pack. Saving My Profile resets confirmations. The server verifies ownership and current eligibility again on save and load. A category filter affects only the displayed draft and manual choices. Exclusion reasons cover the full shelf.

Basic subcategories can use general guidance without a demo position, including toothbrushes, floss, gentle face washing and optional [handwashing reminders](https://www.cdc.gov/clean-hands/about/index.html). Unsupported schedules remain excluded.

Sign in at http://localhost:3000/routine after saving My Profile and adding products to My Shelf. Generate a draft, review the unscheduled list, edit and save. Regeneration replaces the draft. Saving replaces the current three periods together. There is no version history.

## Decision process

1. The server loads the signed-in user's profile, exclusions and available shelf rows. The shelf row ID identifies an owned item even when the catalogue product is shared.
2. src/lib/eligibility.ts applies reviewed product rules and checks label evidence, aliases, exclusions, preferences and usage limits. Missing evidence can prevent scheduling. Products outside the reviewed rules need review. Check current packaging for reformulations. Free text and alias matching cannot establish allergy safety.
3. src/lib/routine.ts builds a conservative plan and checks period, order, permitted days, purpose overlap and allowed instructions. Edit the direction using reviewed options and use the reminder for a personal note. User notes carry no manufacturer endorsement. Unscheduled products stay on the shelf.
4. src/server/routine-actions.ts optionally calls the [Responses API with Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) using server-only OPENAI_API_KEY and configurable OPENAI_MODEL (default gpt-4.1-mini). Only eligible choices, shelf IDs, reviewed context and selected preference tags are needed. Account identifiers, raw profile text and credentials are excluded. Storage is disabled for the response. The planner selects bounded reasons and products. CARE constructs the detailed steps locally and validates the result again. Missing credentials, invalid selections, timeouts (14 seconds), quota and service failures use the rules planner.
5. On save and retrieval the server checks current eligibility again. Migration 202612170005_routines.sql defines care_save_plan, an invoker transaction under RLS. Ownership keys prohibit references to someone else's items. Shelf deletion cascades to dependent steps. Use the application for planning checks. Database ownership checks alone do not evaluate cosmetic instructions.

## References and verification

See the local PRODUCT_VERIFICATION.md report for individual limitations. References include [AAD face washing](https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101), [ADA oral care](https://www.mouthhealthy.org/oral-health-recommendations), [CDC menstrual hygiene](https://www.cdc.gov/hygiene/about/menstrual-hygiene.html), [Kérastase](https://www.kerastase.com/products/blond-absolu/bain-ultra-violet) and [L’Oréal Paris India](https://www.lorealparis.co.in/shampoo/hyaluron-moisture). No medical treatment, ingredient concentration estimates or compatibility scores are generated.

Run node scripts/routine-test.mjs for planner checks. In a configured development project with the local server running, run node --env-file=.env.local scripts/routine-browser.mjs for temporary-account tests. The browser run exercises hosted writes and cleanup. A configured model can incur API usage. The recorded run used rules. Live model behavior remains unverified.
