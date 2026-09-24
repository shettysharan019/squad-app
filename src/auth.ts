import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/auth.config";
import { db, schema } from "@/lib/db";

/**
 * Google is the only way in. There is no allowlist: signing in only creates an account, and
 * an account sees nothing until it joins a squad with an invite code.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, account, profile }) {
      // `account` is only present on the sign-in request itself.
      if (account?.provider === "google" && account.providerAccountId) {
        const email = profile?.email ?? token.email ?? "";
        const name = profile?.name ?? token.name ?? email.split("@")[0];
        const image = (profile?.picture as string | undefined) ?? token.picture ?? null;
        // `name` is set only on first sign-in: after that it's yours to change on Profile.
        const [row] = await db()
          .insert(schema.users)
          .values({ googleSub: account.providerAccountId, email, name, image })
          .onConflictDoUpdate({
            target: schema.users.googleSub,
            set: { email, image },
          })
          .returning({ id: schema.users.id, sessionEpoch: schema.users.sessionEpoch });
        token.uid = row.id;
        token.epoch = row.sessionEpoch;
      }
      return token;
    },
  },
});
