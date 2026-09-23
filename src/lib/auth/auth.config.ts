import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

/**
 * The database-free half of the auth config. `src/proxy.ts` builds from this so the check
 * that runs on every request only verifies the JWT cookie and never queries Neon.
 */
export const authConfig = {
  providers: [Google],
  pages: { signIn: "/", error: "/" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 90 },
  trustHost: true,
  callbacks: {
    async session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      return session;
    },
  },
} satisfies NextAuthConfig;
