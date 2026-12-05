# 001-clerk-google-auth: Clerk + Convex auth wiring with Google sign-in
Request: make sure the app is connected properly between clerk and convex, i want to be able to sign in or sign up with google and stay logged in using  jwt or whatever the best way is

## Goal
A user can sign in or sign up through Clerk (Google is one of the options), stay signed
in across reloads and browser restarts, and every Convex query and mutation, on the client
and in server-side preloads, gets that user's identity from a Clerk-issued JWT that Convex
validates.

"Best way" for staying logged in: keep using Clerk's own session handling. Clerk keeps a
long-lived session cookie and issues short-lived JWTs. `ConvexProviderWithClerk` fetches the
`convex` JWT template token and refreshes it automatically. The app must not store, copy,
or refresh tokens itself.

## Scope
In:
- Commit `convex/auth.config.ts` in its Clerk-enabled state (see Design 1). It is currently
  an uncommitted change on the develop checkout only, so the builder's branch will not
  have it unless the builder writes it.
- A small public Convex query `users.viewer` that returns the identity Convex sees, so the
  Clerk-to-Convex link can be checked in the UI.
- Home page (`app/page.tsx`): add an auth-loading state so a signed-in user who reloads
  does not briefly see the sign-in form, and show the Convex-verified identity when signed in.
- Server-rendered page (`app/server/page.tsx`): pass the Clerk `convex` token to
  `preloadQuery` so server-side Convex calls are authenticated as well.
- Regenerate or update `convex/_generated/api.d.ts` for the new module.

Out:
- Custom sign-in or sign-up pages (`/sign-in`, `/sign-up` routes) and custom Google buttons.
  Clerk's prebuilt modal (`SignInButton` / `SignUpButton mode="modal"`, already present)
  shows every social connection that is enabled in the Clerk dashboard, including Google.
- A `users` table or storing user profiles in Convex. Later jobs (transactions) can key
  ownership on `identity.tokenIdentifier` directly.
- Clerk webhooks, roles, and organizations.
- Removing or securing the template demo (`convex/myFunctions.ts`, `numbers` table). See Risks.
- Any dashboard configuration. That is listed under "Manual setup" below and is not an AC.
- New npm dependencies.

## Design

### 1. `convex/auth.config.ts` (must exist on the branch with exactly this content)
```ts
import { AuthConfig } from "convex/server";

export default {
  providers: [
    {
      // Clerk Frontend API URL, set per deployment with:
      //   npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-instance>.clerk.accounts.dev
      // Tokens come from the "convex" JWT template in Clerk.
      // See https://docs.convex.dev/auth/clerk#configuring-dev-and-prod-instances
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
```
`applicationID: "convex"` must match the audience (`aud`) of Clerk's `convex` JWT template,
and that template name is the one `ConvexProviderWithClerk` requests
(`getToken({ template: "convex" })`). Keep `process.env` here. Convex documents this file
with `process.env`, and there is no `convex/convex.config.ts` in this repo.

### 2. Data model
No schema change.

### 3. Convex functions
New file `convex/users.ts`:
- `viewer`: **public** `query`.
  - `args: {}` (no arguments; never accept a user id).
  - `returns`: `v.union(v.null(), v.object({ tokenIdentifier: v.string(), name: v.union(v.string(), v.null()), email: v.union(v.string(), v.null()), pictureUrl: v.union(v.string(), v.null()) }))`.
  - Handler: `const identity = await ctx.auth.getUserIdentity(); if (identity === null) return null;`
    then return the four fields from `identity`, mapping `undefined` to `null`.
  - No database reads.

Codegen: `convex/_generated/api.d.ts` is committed and static. Run `npx convex codegen` if
the worktree has a configured deployment. If it does not (`.env.local` is gitignored, so a
worktree may lack `CONVEX_DEPLOYMENT`), hand-edit `api.d.ts` the same way `myFunctions`
appears there: add `import type * as users from "../users.js";` and add a
`users: typeof users;` entry in the `ApiFromModules<{...}>` block. Do not edit any other
generated file.

### 4. Client and routes
- `components/ConvexClientProvider.tsx`: keep as is (`ConvexProviderWithClerk` +
  `useAuth` from `@clerk/nextjs`). No change expected.
- `app/layout.tsx`: keep `<ClerkProvider dynamic>` wrapping `<ConvexClientProvider>`. No change expected.
- `proxy.ts`: keep `clerkMiddleware` with `/server` protected by `auth.protect()`. Next 16
  uses `proxy.ts`; do not rename it to `middleware.ts`. No change expected.
- `app/page.tsx`:
  - Import `AuthLoading` from `convex/react` and render a short loading message inside it,
    next to the existing `<Authenticated>` / `<Unauthenticated>` blocks. Use the Convex
    components rather than Clerk's `SignedIn`/`SignedOut`, because the Convex ones wait
    until Convex has validated the token.
  - Inside `<Authenticated>`, add a small `ViewerBadge` (or similar) component that calls
    `useQuery(api.users.viewer)` and renders "Signed in as {email ?? name}". While the result
    is `undefined`, show a loading message.
  - Keep `SignInButton mode="modal"` and `SignUpButton mode="modal"` in `<Unauthenticated>`.
    Do not add a custom Google button.
  - Leave the rest of the demo content in place.
- `app/server/page.tsx`:
  - `import { auth } from "@clerk/nextjs/server";`
  - `const token = (await (await auth()).getToken({ template: "convex" })) ?? undefined;`
  - Pass it as the options argument: `preloadQuery(api.myFunctions.listNumbers, { count: 3 }, { token })`.
    Then the server-rendered `viewer` field reflects the signed-in user rather than `null`.

### Manual setup (human, not builder; not acceptance criteria)
1. Clerk dashboard (development instance), under User & authentication / SSO connections:
   enable **Google**. Development instances can use Clerk's shared Google OAuth credentials.
   Production instances need your own Google OAuth client ID and secret, with the redirect
   URI that Clerk shows.
2. Clerk dashboard: activate the **Convex** integration, or create a JWT template from the
   Convex preset that is named exactly `convex`. Copy the **Issuer / Frontend API URL**.
3. Set the issuer on each Convex deployment:
   `npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<instance>.clerk.accounts.dev`
   (dev). Repeat with `--prod` and the production Clerk instance's issuer when you deploy.
4. Run `npm run dev` (`convex dev`) so the auth config is pushed. The push fails if
   `CLERK_JWT_ISSUER_DOMAIN` is unset.
5. Optional: in Clerk dashboard, under Sessions, adjust the maximum session lifetime and
   inactivity timeout. This controls how long "stay logged in" lasts.
6. Smoke test: sign up with Google, reload, close and reopen the browser, and confirm the
   home page shows "Signed in as ..." and `/server` shows a non-null `viewer`.

## Acceptance criteria
AC1. `convex/auth.config.ts` exists on the branch with a single provider whose `domain` is `process.env.CLERK_JWT_ISSUER_DOMAIN!` and `applicationID` is `"convex"`, typed with `satisfies AuthConfig`. — verify: read `convex/auth.config.ts`; `git diff main -- convex/auth.config.ts` shows the provider enabled.
AC2. `convex/users.ts` exports `viewer` registered with `query` from `./_generated/server` (public), with an explicit `args: {}` validator and an explicit `returns` validator. — verify: read `convex/users.ts`.
AC3. `users.viewer` gets identity only from `ctx.auth.getUserIdentity()`, returns `null` when the identity is `null`, accepts no user id or identity argument, and reads no table. — verify: read `convex/users.ts`; confirm that no `ctx.db` call is made and that `args` is empty.
AC4. `convex/_generated/api.d.ts` references the `users` module, so `api.users.viewer` resolves. — verify: read the file; `npm run typecheck`.
AC5. `components/ConvexClientProvider.tsx` still uses `ConvexProviderWithClerk` with `useAuth` from `@clerk/nextjs`, and `app/layout.tsx` still nests `ConvexClientProvider` inside `ClerkProvider`. — verify: read both files.
AC6. App code does not store or handle tokens itself. — verify: Grep for `localStorage|sessionStorage|document\.cookie|getToken` in `app/`, `components/`, `convex/` (excluding `convex/_generated`). The only match should be the `getToken({ template: "convex" })` call in `app/server/page.tsx`.
AC7. `app/page.tsx` renders `<AuthLoading>`, `<Authenticated>`, and `<Unauthenticated>` from `convex/react`. `<Unauthenticated>` contains `SignInButton` and `SignUpButton` with `mode="modal"`, and no custom Google button is added. — verify: read `app/page.tsx`.
AC8. Inside `<Authenticated>`, `app/page.tsx` calls `useQuery(api.users.viewer)` and renders the returned email (falling back to name) after "Signed in as", with a loading state while the result is `undefined`. — verify: read `app/page.tsx`.
AC9. `app/server/page.tsx` gets a token with `getToken({ template: "convex" })` from `auth()` (imported from `@clerk/nextjs/server`) and passes `{ token }` as the third argument to `preloadQuery`. — verify: read `app/server/page.tsx`; `npm run typecheck`.
AC10. `proxy.ts` is still the request proxy (no `middleware.ts` added) and still calls `auth.protect()` for `/server`. — verify: read `proxy.ts`; Glob for `middleware.ts` at the repo root returns nothing.
AC11. No dependencies are added or removed. — verify: `git diff main -- package.json package-lock.json` shows no dependency changes.
AC12. Typecheck passes. — verify: `npm run typecheck`.
AC13. Lint passes. — verify: `npm run lint`.

## Risks
- **Auth config not on the branch.** The Clerk provider exists only as an uncommitted edit
  on develop. If the builder does not write AC1's content, every
  `ctx.auth.getUserIdentity()` returns `null`, and the UI stays stuck in `<Unauthenticated>`
  or loading even after a Clerk sign-in. When merging, the reviewer should check that this
  does not conflict with the developer's local uncommitted copy. The two should be identical.
- **Missing env var blocks deploy.** `process.env.CLERK_JWT_ISSUER_DOMAIN!` is evaluated
  at push time. If the var is unset on a Convex deployment (dev or prod), `convex dev` and
  `convex deploy` fail. Dev and prod Clerk instances have different issuers, so each Convex
  deployment needs its own value.
- **Template name and audience coupling.** The JWT template must be named `convex` (that
  is what `ConvexProviderWithClerk` and AC9 request), and its `aud` claim must be `convex`
  (matching `applicationID`). If either is wrong, sign-in appears to work in Clerk but
  Convex treats the user as anonymous.
- **Server token may be null.** `getToken` returns `null` if the template is missing. AC9
  maps that to `undefined`, so the preload runs unauthenticated instead of throwing. `/server`
  is protected by `proxy.ts`, so a signed-out user never reaches that code.
- **Hand-edited generated file.** If codegen cannot run in the worktree, `api.d.ts` is
  edited by hand. The next `convex dev` regenerates it, so the reviewer should confirm that
  the hand edit matches the generated shape exactly to avoid churn.
- **Pre-existing unauthenticated writes (out of scope).** `myFunctions.addNumber` and
  `myFunctions.myAction` (template demo) do not check identity, and `numbers` is global
  rather than per user. This job does not change them. They should be removed or secured
  before real financial data ships, ideally in the transactions job.
- **PII exposure.** `users.viewer` returns the caller's own email, name, and picture, and
  only to that caller. It must never take an argument that selects another user.
