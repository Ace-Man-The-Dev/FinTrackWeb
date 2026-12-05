VERDICT: PASS
## Required changes

## Checks
typecheck: pass · lint: pass

## Notes
- Round 1 had no required changes. Round 2 is the Core 3 upgrade from rework.md.
- package.json: `@clerk/nextjs` is now ^7.10.13, and `@clerk/clerk-react` is removed. `npm ls` shows `@clerk/react@6.20.0` installed through nextjs and deduped for convex's peer. Nothing in app/, components/ or proxy.ts imports `@clerk/clerk-react`.
- AC11 (no dependency changes) no longer holds. The rework asked for this change, so it is expected.
- Source files are unchanged for Core 3. They import only `ClerkProvider`, `SignInButton`, `SignUpButton`, `UserButton`, `useAuth`, `clerkMiddleware`, `createRouteMatcher` and `auth` from `@clerk/nextjs` and `@clerk/nextjs/server`. None of the removed or renamed Core 3 APIs are used.
- The lockfile diff is limited to the Clerk dependency tree, as build.md says.
- I did not re-run `npm run build`. build.md reports it passing.
