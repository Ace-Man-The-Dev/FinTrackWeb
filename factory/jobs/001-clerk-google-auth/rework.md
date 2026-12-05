## 2026-12-03
User report: testing sign-up, the Clerk modal shows "This app uses an outdated version of Clerk, so signing up isn't available right now ... If your app is still on Core 2, follow the Core 3 upgrade guide" (https://clerk.com/docs/guides/development/upgrading/upgrade-guides/core-3, reference DO3SsU4m). The "Continue with Google" button is shown but sign-up is blocked.

Orchestrator diagnosis: the app is on Clerk Core 2 — @clerk/nextjs 6.39.10 and @clerk/clerk-react 5.61.12 installed. Latest @clerk/nextjs is 7.x (Core 3). In Core 3 @clerk/clerk-react was renamed to @clerk/react; convex 1.51.1's peer deps already accept @clerk/react ^6.4.3 (convex/react-clerk).

Required:
- Upgrade @clerk/nextjs to the latest 7.x (Core 3). Replace @clerk/clerk-react with @clerk/react (latest) in package.json, or remove it if nothing imports it, as long as convex/react-clerk's peer is satisfied. Update package-lock.json via npm install.
- Apply every Core 3 breaking change the upgrade guide lists to app/, components/, proxy.ts (e.g. renamed/removed components or props such as SignedIn/SignedOut/Protect, afterSignInUrl-style redirect props, clerkMiddleware/auth() API changes, ConvexProviderWithClerk useAuth wiring). Running `npx @clerk/upgrade` in the worktree is fine if it helps; check its output.
- Keep everything from the original spec working (Google via the modal buttons, AuthLoading state, viewer badge, server preload with the "convex" template token).
- Re-run npm run typecheck and npm run lint; also run `npm run build` if it doesn't need a Convex deployment. Note in build.md the before/after versions.
- Do not run convex dev/deploy/run or codegen against the deployment.
