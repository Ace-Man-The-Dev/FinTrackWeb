# Build: 001-clerk-google-auth
Branch: feature/001-clerk-google-auth   Head: 7c56783

## Changes
- `convex/auth.config.ts`: enabled the Clerk provider with exactly the spec's content (`domain: process.env.CLERK_JWT_ISSUER_DOMAIN!`, `applicationID: "convex"`, `satisfies AuthConfig`). It is byte-identical to the uncommitted copy on the develop checkout (`diff` printed nothing), so merging it should not conflict.
- `convex/users.ts` (new): public `viewer` query with `args: {}` and the spec's `returns` validator. It reads only `ctx.auth.getUserIdentity()`, returns `null` when signed out, and maps `undefined` fields to `null`. It makes no `ctx.db` calls.
- `convex/_generated/api.d.ts`: regenerated with `npx convex codegen`, run with the primary `.env.local` symlinked in (the symlink is gitignored and not committed). The diff is only the `users` import and the `users: typeof users;` entry.
- `app/page.tsx`: added `<AuthLoading>` with a "Checking your session..." message, and a `ViewerBadge` inside `<Authenticated>`. The badge calls `useQuery(api.users.viewer)`, shows "Loading your account..." while the result is `undefined`, then shows "Signed in as {email ?? name}". The modal `SignInButton`/`SignUpButton` and the demo content are unchanged.
- `app/server/page.tsx`: gets the token with `(await (await auth()).getToken({ template: "convex" })) ?? undefined` (`auth` comes from `@clerk/nextjs/server`) and passes `{ token }` as the third argument of `preloadQuery`.
- `eslint.config.mjs`: turned `@convex-dev/no-process-env` off for `convex/auth.config.ts` only. Why: the spec requires `process.env` in that file, and the rule flagged it as an error, which would fail AC13. Putting the exception in the ESLint config keeps `auth.config.ts` exactly as the spec specifies, with no inline disable comment. The rule still applies to every other file in `convex/`.

## Acceptance criteria
AC1 ✅ — `convex/auth.config.ts:10-14` has `domain: process.env.CLERK_JWT_ISSUER_DOMAIN!`, `applicationID: "convex"` and `satisfies AuthConfig`. `git diff main --stat -- convex/auth.config.ts` shows 8 lines added and 9 removed (the provider is uncommented).
AC2 ✅ — `convex/users.ts:2` imports `query` from `./_generated/server`. Line 6 has `export const viewer = query({`, line 7 has `args: {}`, and line 8 starts the `returns` validator.
AC3 ✅ — the only identity source is `ctx.auth.getUserIdentity()`, and the query returns `null` when the identity is null. `grep ctx.db convex/users.ts` finds nothing, and `args` is empty.
AC4 ✅ — `api.d.ts` contains `import type * as users from "../users.js";` and `users: typeof users;`. Typecheck passes.
AC5 ✅ — `components/ConvexClientProvider.tsx:5-6,15` uses `ConvexProviderWithClerk` with `useAuth` from `@clerk/nextjs`. `app/layout.tsx:35-37` has `<ClerkProvider dynamic>` wrapping `<ConvexClientProvider>`. Neither file changed.
AC6 ✅ — `grep -rnE "localStorage|sessionStorage|document\.cookie|getToken" app components convex --exclude-dir=_generated` has one match: `app/server/page.tsx:10`.
AC7 ✅ — `app/page.tsx:4-6` imports `AuthLoading`, `Authenticated` and `Unauthenticated` from `convex/react`, and lines 27-38 render them. `SignInButton mode="modal"` (line 48) and `SignUpButton mode="modal"` (line 53) are unchanged. No Google button was added.
AC8 ✅ — `app/page.tsx:63` calls `useQuery(api.users.viewer)`. It shows a loading message while the result is `undefined`, and lines 76-78 render "Signed in as" with `viewer?.email ?? viewer?.name`.
AC9 ✅ — `app/server/page.tsx:4` imports `auth` from `@clerk/nextjs/server`. Line 10 calls `getToken({ template: "convex" })`, and line 15 passes `{ token }` as the third argument to `preloadQuery`. Typecheck passes.
AC10 ✅ — `proxy.ts:6` calls `auth.protect()` for `/server`, and `ls middleware.ts` reports no such file.
AC11 ✅ — `git diff main --stat -- package.json package-lock.json` is empty.
AC12 ✅ — `npm run typecheck` (`tsc --noEmit`) exits cleanly with no errors.
AC13 ✅ — `npm run lint` (`eslint .`) reports no problems after the scoped override. Without the override it reported one error in `convex/auth.config.ts:10:15`.

## Checks           typecheck: pass · lint: pass
Notes for the reviewer:
- `npx convex codegen` printed "Downloading current deployment state... / Uploading functions to Convex..." while it analyzed components. It is a codegen-only command, not `convex dev`/`deploy`, but it did contact the dev deployment set in `.env.local`. The generated output matches the hand-edit shape the spec describes.
- Prettier reports no formatting problems in every changed file.
- The manual Clerk and Convex dashboard setup (enable Google, create the `convex` JWT template, set `CLERK_JWT_ISSUER_DOMAIN`) is still required before the smoke test.

## Round 2 response (human rework.md, 2026-12-03)   Head: dec8738
- human: Clerk modal blocks sign-up ("outdated version of Clerk", Core 2) → upgraded to Clerk Core 3.
  - Versions before → after:
    - `@clerk/nextjs`: `^6.39.8` (6.39.10 installed) → `^7.10.13` (7.10.13 installed).
    - `@clerk/clerk-react`: `^5.61.3` (5.61.12 installed) → removed. Nothing imported it.
    - `@clerk/react`: not a direct dependency → 6.20.0, installed through `@clerk/nextjs`. This satisfies convex 1.51.1's `@clerk/react ^6.4.3` peer for `convex/react-clerk`, which is optional and imports no Clerk package at runtime. `npm ls` shows `convex` → `@clerk/react@6.20.0 deduped`.
  - Lockfile: npm kept `@clerk/clerk-react@5` (and its `@clerk/shared@3`) as a stale optional peer of convex, so I removed those two lock entries and re-ran `npm install`. They did not come back. The lockfile diff touches only Clerk's dependency tree (`@clerk/*`, `js-cookie`, `swr`, `std-env`, `csstype`, `use-sync-external-store`, `@tanstack/query-core`). `next` stays at 16.5.0.
  - Core 3 breaking changes (from https://clerk.com/docs/guides/development/upgrading/upgrade-guides/core-3) checked against `app/`, `components/` and `proxy.ts`. None needed a source change:
    - `SignedIn`/`SignedOut`/`Protect` → `Show`: not used. The page gates on Convex `Authenticated`/`Unauthenticated`/`AuthLoading`.
    - `@clerk/clerk-react` → `@clerk/react`: no imports. All imports come from `@clerk/nextjs` or `@clerk/nextjs/server`.
    - Legacy redirect props (`afterSignInUrl`, `afterSignUpUrl`, `redirectUrl`) and `UserButton afterSignOutUrl`: not used.
    - `appearance.layout`, and the `clerkJSUrl`/`clerkJSVersion`/`clerkJSVariant` props: not used.
    - `ClerkProvider` must be inside `<body>`: it already is (`app/layout.tsx:35`). Its `dynamic` prop still exists in v7 (`@clerk/nextjs/dist/types/types.d.ts:25`).
    - `clerkMiddleware`/`createRouteMatcher`/`auth.protect()` in `proxy.ts`: no API change. In Core 3, unauthenticated server actions get 401 instead of 404, which does not apply here.
    - `auth().getToken({ template: "convex" })` in `app/server/page.tsx`: same signature, and it still returns `null` when signed out, which maps to `undefined`.
    - `useAuth().getToken`: the SSR change does not affect us, because `ConvexProviderWithClerk` calls it from effects, not during render.
  - The `@clerk/upgrade` CLI was not run. A `--dry-run` invocation was blocked by the permission system, so I did the guide's post-CLI checklist by hand. A human can still run `npx @clerk/upgrade --sdk=nextjs --release=core-3 --skip-upgrade --dry-run` to confirm.
  - Everything from the original spec is unchanged: modal Sign in/Sign up buttons (Google comes from the Clerk dashboard), AuthLoading, ViewerBadge, and the `/server` preload with the `convex` token.
  - Worktree setup: the worktree's `node_modules` is now its own install, no longer a symlink to the primary checkout. This keeps develop's installed packages untouched. After merging, run `npm install` in the primary checkout.
  - Node is v22.12.0. Core 3 needs 20.9+, so that is fine. npm printed an EBADENGINE warning (`^20.19.0 || ^22.13.0 || >=24`) for a package that was already a dependency. It is not caused by this change, and the build still works.
- Round-1 reviews (code, security, ui, ux): none had required changes.

## Checks (round 2)   typecheck: pass · lint: pass · build: pass
- `npm run build` (`tsc --noEmit` and `next build`, Next 16.5.0 with Turbopack) compiled successfully: `/` and `/server` are dynamic and the Proxy is detected. The build reads `.env.local` (symlinked, gitignored) and does not touch any Convex deployment. No Convex codegen or other Convex commands were run this round.
