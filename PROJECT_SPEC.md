# CARE

CARE helps people manage skincare, haircare, body care, oral care and personal hygiene. Prioritize working flows before the separate design phase.

## Current delivery

Phase 6 covers the approved 30 products across five groups and the [routine editor](ROUTINE_ENGINE.md). Retain product IDs, distinguish evidence per field, preserve original labels and use only permitted variant photos. Track unresolved work in the local PRODUCT_VERIFICATION.md report.

Generate morning, evening and weekly drafts from the current profile and owned items. Enforce exclusions, evidence limits, schedules and ownership for generated and manual changes. Allow filtering, adding, removing, reordering, editing approved directions and days, and saving all periods atomically. Recheck saved steps after shelf and profile changes. Model assistance is optional and server-only. Keep the rules planner available on every failure.

## Product requirements

1. Register, sign in, persist sessions across reloads and sign out using Supabase Auth.
2. My Profile stores personal details, skin, hair and body profiles, oral-care goals, hygiene preferences, allergies and ingredient exclusions.
3. My Shelf supports real product search, ingredient viewing, camera scanning, typed barcodes and manual product creation. Owners can edit and remove their products.
4. My Routine generates personalized morning, evening and weekly steps using only owned products. Respect exclusions and allergies. Support editing and saving. Use structured OpenAI output validated on the server with a conservative deterministic fallback.
5. Catalogue 30 verified real products across all five categories. Never invent names, barcodes, ingredients or provenance.
6. Integrate Open Beauty Facts, PubChem and CosIng/INCI references. Check current official documentation, licensing, attribution and reuse terms before implementation. Record sources and verification. Use documented access methods only. Do not assume a CosIng API exists.

## Architecture and limits

Next.js App Router, TypeScript, Tailwind CSS, server route handlers, Supabase PostgreSQL and Auth, OpenAI API and a browser barcode library. Keep presentation separate from domain and integration logic. No chatbot, AI positioning, native app, Expo, NestJS or additional features.
