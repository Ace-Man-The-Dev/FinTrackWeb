VERDICT: PASS
## Required changes

## Notes
- Signed-in flow: AuthLoading shows "Checking your session...", then ViewerBadge shows "Loading your account..." while `useQuery` is undefined, then "Signed in as {email ?? name}". Signed-out users see the Sign in / Sign up modal buttons, which are real `<button>` elements. No sign-in form flash on reload.
- app/page.tsx:78 falls back to "unknown user" if both email and name are null. This is acceptable, though "your account" would read better.
- No error state exists for a failed `viewer` query. It is non-blocking for this small badge, since Convex errors surface through the error boundary.
- The new buttons and messages have no custom focus styles. The existing buttons use browser defaults, which stay visible. This is pre-existing template styling.
- Loading copy is inconsistent: "loading... (consider a loading skeleton)" in Content (app/page.tsx:95) is template text. Clean it up in a later job.
