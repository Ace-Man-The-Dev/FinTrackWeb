VERDICT: PASS
## Required changes

## Notes
- `convex/users.ts` `viewer`: public `query` with `args: {}` and a full `returns` validator. Identity comes only from `ctx.auth.getUserIdentity()`, it returns `null` when signed out, it makes no `ctx.db` calls, and it takes no user-selecting argument. It can only return the caller's own `tokenIdentifier`, name, email and picture. This matches guidelines.md lines 53-54.
- `convex/auth.config.ts`: the issuer comes from the `CLERK_JWT_ISSUER_DOMAIN` deployment env var, `applicationID` is `"convex"`, and no secrets are hardcoded. The ESLint override in `eslint.config.mjs` only covers this file, so `no-process-env` still applies to every other file in `convex/`.
- `app/server/page.tsx`: the Clerk token is used only on the server, in `preloadQuery`. The serialized `Preloaded` payload sent to `inner.tsx` has the function name, args and result, not the token. `/server` is still protected by `auth.protect()` in `proxy.ts`. A `null` token falls back to an unauthenticated preload, which is safe.
- `app/page.tsx`: the user's email or name renders as JSX text (escaped), with no `dangerouslySetInnerHTML`. User data is only shown inside `<Authenticated>`.
- No tokens are stored or handled by app code (no localStorage, sessionStorage or document.cookie). No `.env*` file is committed on the branch, and no logging was added.
- Not caused by this job, but carried forward from the spec's Risks and still blocking real financial data: `myFunctions.addNumber`, `myFunctions.myAction` and `myFunctions.listNumbers` are public, do not check identity, and use a global `numbers` table. `addNumber` has no `returns` validator and logs document ids. Remove or lock these down before or during the transactions job. Future user-data tables should key ownership on `identity.tokenIdentifier`, as `viewer` already does.
