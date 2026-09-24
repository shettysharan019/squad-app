import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

/**
 * The database-free half of the auth config. `src/proxy.ts` builds from this so the check
 * that runs on every request only verifies the JWT cookie and never queries Neon.
 */
export const authConfig = {
  providers: [Google],
  pages: { signIn: "/", error: "/" },
  // 30 days since you last opened the app: each visit rolls it forward (Auth.js re-issues the
  // cookie at most once a day), so only a phone left unused for a month signs out on its own.
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  trustHost: true,
  callbacks: {
    async session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      session.user.epoch = typeof token.epoch === "number" ? token.epoch : 0;
      return session;
    },
  },
} satisfies NextAuthConfig;
