VERDICT: PASS
## Required changes

## Checks
typecheck: pass · lint: pass

## Notes
- All ACs verified against the diff. The generated api.d.ts diff is minimal. No middleware.ts exists. No dependency changes.
- eslint.config.mjs override for convex/auth.config.ts is scoped and justified, since the spec requires process.env there.
- ViewerBadge has a "unknown user" fallback when email and name are both null. This is harmless.
