"use server";

import { signIn, signOut } from "@/auth";

/** Only same-site paths, so a crafted form cannot bounce a sign-in elsewhere. */
function samePath(value: FormDataEntryValue | null): string {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/home";
}

/**
 * Straight back to Google with its account chooser, even when a Google session is already
 * active — otherwise Google silently reuses the account you are trying to leave. The new
 * sign-in replaces this session's cookie; nothing of the old account carries over.
 */
export async function switchAccount(form: FormData): Promise<void> {
  await signIn("google", { redirectTo: samePath(form.get("redirectTo")) }, { prompt: "select_account" });
}

export async function signOutToStart(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
