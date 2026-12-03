import { v } from "convex/values";
import { query } from "./_generated/server";

// Returns the identity Convex verified from the caller's Clerk JWT, or null
// when the caller is not authenticated. Only ever returns the caller's own data.
export const viewer = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      tokenIdentifier: v.string(),
      name: v.union(v.string(), v.null()),
      email: v.union(v.string(), v.null()),
      pictureUrl: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (identity === null) {
      return null;
    }
    return {
      tokenIdentifier: identity.tokenIdentifier,
      name: identity.name ?? null,
      email: identity.email ?? null,
      pictureUrl: identity.pictureUrl ?? null,
    };
  },
});
