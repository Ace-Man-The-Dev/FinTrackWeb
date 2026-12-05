VERDICT: PASS
## Required changes

## Notes
- Round 1 had no required changes, so nothing was carried over. The code from round 1 (`convex/users.ts`, `convex/auth.config.ts`, `app/page.tsx`, `app/server/page.tsx`, `eslint.config.mjs`) is the same in this round. Everything in the round-1 notes still applies: `viewer` uses only `ctx.auth.getUserIdentity()`, has `args: {}` and a `returns` validator, makes no `ctx.db` calls, and returns only the caller's own data. The `/server` token is used only on the server.
- Clerk Core 3 upgrade (`package.json`, `package-lock.json`): `@clerk/nextjs` moves from ^6.39.8 to ^7.10.13, and `@clerk/clerk-react` is removed. All 10 new lockfile entries resolve from `https://registry.npmjs.org/` and have `sha512` integrity hashes. None are git or tarball URLs, and no new entry adds `hasInstallScript`. The new packages are all part of Clerk's tree (`@clerk/backend` 3, `@clerk/shared` 4, `@clerk/react` 6, `js-cookie` 3.0.8, `@tanstack/query-core`).
- `proxy.ts` did not change and still works with the v7 `clerkMiddleware` / `createRouteMatcher` / `auth.protect()` API. `/server` is still protected, and the matcher still covers pages and `/api`. `app/page.tsx` still gates user data with Convex `<Authenticated>`, so the Core 3 removal of `SignedIn`/`SignedOut` has no effect here.
- No secrets or `.env*` files are committed. App code does not store tokens. There is no `dangerouslySetInnerHTML`, and no new logging.
- This finding predates the job and is carried forward. It still blocks real financial data: `convex/myFunctions.ts` (`addNumber`, `myAction`, `listNumbers`) is public, has no identity checks, uses a global `numbers` table, and logs document ids (lines 46 and 71). Remove or secure these functions in or before the transactions job.
