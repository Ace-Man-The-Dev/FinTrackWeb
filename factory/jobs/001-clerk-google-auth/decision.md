ESCALATE
## Why
- All four round-2 reviews (code, security, ui, ux) start with `VERDICT: PASS`. Typecheck, lint and build pass. `git merge-tree --write-tree develop feature/001-clerk-google-auth` exits 0, so the branch merges cleanly.
- The change edits auth: `convex/auth.config.ts` turns on the Clerk provider (`domain: process.env.CLERK_JWT_ISSUER_DOMAIN!`, `applicationID: "convex"`). Auth changes always go to a human. The branch copy is byte-identical to the uncommitted copy on develop.
- Round 2 changes dependencies. `@clerk/nextjs` goes from ^6.39.8 to ^7.10.13 (Clerk Core 3), `@clerk/clerk-react` is removed, and about 197 lockfile lines change (`@clerk/backend` 3, `@clerk/shared` 4, `@clerk/react` 6, `js-cookie`, `swr`, `@tanstack/query-core`, and others). That is a major-version upgrade of the auth SDK.
- Because of that upgrade, the spec's AC11 ("no dependencies added or removed") and its "Out: new npm dependencies" no longer hold. rework.md asked for the change, so it is expected, but the spec was never updated to allow it.
- The change also adds an env var dependency: each Convex deployment needs `CLERK_JWT_ISSUER_DOMAIN`, or `convex dev`/`deploy` fails. Nobody has smoke-tested in a browser that Google sign-up through the Clerk modal works on Core 3. The UX reviewer could not run it, and the `@clerk/upgrade` CLI dry-run was blocked.

## For the human
- Look at the `package.json` and `package-lock.json` diff for the Clerk Core 2 to Core 3 upgrade, and at `convex/auth.config.ts` and the scoped `no-process-env` override in `eslint.config.mjs`.
- Before or right after merging, do the manual setup in the spec. Enable Google in Clerk. Create the `convex` JWT template with `aud` set to `convex`. Run `npx convex env set CLERK_JWT_ISSUER_DOMAIN ...` on each deployment. Then run `npm install` in the primary checkout.
- Then run the smoke test. Sign up with Google, reload, and restart the browser. The home page should show "Signed in as ...", and `/server` should show a non-null `viewer`.
- Optionally, run `npx @clerk/upgrade --sdk=nextjs --release=core-3 --skip-upgrade --dry-run` to confirm that no Core 3 migration was missed.
- Carried forward, not part of this job: `convex/myFunctions.ts` (`addNumber`, `myAction`, `listNumbers`) is public and does no identity checks. It has to be secured or removed before real financial data goes in.
- Question: do you accept upgrading the auth SDK to Clerk Core 3 (`@clerk/nextjs` 7) and enabling the Clerk provider in `convex/auth.config.ts`, and did Google sign-up work end to end in your smoke test?

## Human decision
Approved by the user on 2026-12-03.
