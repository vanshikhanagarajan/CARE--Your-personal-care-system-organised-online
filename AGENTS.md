# Working on CARE

Read PROJECT_SPEC.md and DEVELOPMENT_STATUS.md before changes. Follow the latest user instructions. REFERENCE is read-only planning context. Never import placeholder rows as real data or run the reference SQL blindly.

Keep routes in src/app, presentation in src/components, domain logic in src/lib and server integrations in src/server. Validate API input and generated routines. Enforce owner isolation with Supabase RLS and session checks. Keep private keys server-side. Never log credentials or personal profile data.

Check official API docs and licensing before integrating data. Preserve provenance and flag unknowns. Follow the product limits in PROJECT_SPEC.md.

Run npm run lint, npm run typecheck and relevant browser checks after changes. Record actual results, remaining work and blockers in DEVELOPMENT_STATUS.md. Preserve unrelated files.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
