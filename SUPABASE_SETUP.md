# CARE development project

1. Open https://supabase.com/dashboard and select an empty development project. Choose Connect and Next.js. Copy the project URL and publishable key. If needed, create the publishable key under Settings → API Keys.
2. Create .env.local beside package.json in CARE. Replace the example values. Use plain text and check that Windows did not append .txt.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

Only the two public settings above are bundled into the browser. Set SUPABASE_SECRET_KEY and the provider contact in .env.local as described in [README](README.md). Keep all credentials out of Git. Database passwords and personal access tokens are unnecessary.

3. In SQL Editor → New query, paste the complete contents of supabase/migrations/202612170001_care.sql and click Run. Wait for success. Repeat in a new query with supabase/migrations/202612170002_save_profile.sql. Continue with migrations 003, 004 and 005 in filename order. Run each once. If you already applied the old reference schema, use a fresh project to avoid conflicting tables. The app uses the public schema through the Supabase Data API. Ensure it is enabled.
4. In Authentication → Sign In / Providers, enable Email and allow new users. Keep email confirmation enabled if required. Use the default confirmation and recovery email links. In Authentication → URL Configuration set the Site URL to http://localhost:3000 and add both redirect URLs below.

```
http://localhost:3000/auth/callback
http://localhost:3000/auth/callback?flow=reset
```

5. Restart the local server after changing variables if it hasn't reloaded. From CARE in PowerShell run `npm run dev` when the port is free. Rebuild before production use. Open http://localhost:3000/login.

## Live verification checklist

Use a development inbox you control. The built-in Supabase mail service may restrict delivery to project team addresses. Open confirmation and recovery links in the same browser profile on the same device where the request began so the PKCE verifier is present.

- Register, confirm if prompted and verify the protected profile loads. Save a name, preferences and one exclusion per line. Refresh and check values and the account email. Edit a preference, clear an exclusion, save and reload.
- Log out and verify /profile, /shelf, /routine and /reset-password redirect to login. Sign in again and check persistence. Request a password reset, follow the link and change the password. Log out and verify the new password works.
- In a separate browser profile sign in as a second development user. Verify the first profile is absent. Test policies through an authenticated client, since the dashboard SQL editor normally runs with elevated privileges.
- Local reproducible checks are in scripts/database.mjs, scripts/profile.mjs, scripts/smoke.mjs and scripts/access.mjs. The last two require Chrome and a running server. The database test uses only an isolated PostgreSQL instance.

[Supabase keys](https://supabase.com/docs/guides/api/api-keys) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [SSR clients](https://supabase.com/docs/guides/auth/server-side/nextjs)
