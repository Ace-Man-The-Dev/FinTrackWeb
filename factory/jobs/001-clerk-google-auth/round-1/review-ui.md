VERDICT: PASS
## Required changes

## Notes
- Visual surface is small: AuthLoading text, ViewerBadge in app/page.tsx. Uses existing patterns (mx-auto wrappers, text-sm, text-foreground token).
- ViewerBadge uses text-slate-600 with dark:text-slate-400, so both themes are covered and contrast is readable. The bold identity uses text-foreground.
- No inline styles, no new tokens, no numeric columns. Text-only blocks hold at mobile width.
- Non-blocking: the "Checking your session..." and "Loading your account..." states are plain text with no muted color, so they are slightly heavier than the badge. Optional: add the same muted slate classes.
- app/server/page.tsx change has no visual surface.
