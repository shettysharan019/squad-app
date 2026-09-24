import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    /** `epoch` is `users.session_epoch` as it was at sign-in — see `currentUser`. */
    user: { id: string; epoch: number } & DefaultSession["user"];
  }
}
