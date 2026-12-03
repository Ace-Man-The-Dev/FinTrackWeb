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
