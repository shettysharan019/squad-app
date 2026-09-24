"use client";

import { useRef, useState, useTransition } from "react";
import { LogOut, MonitorSmartphone, Trash2 } from "lucide-react";
import { deleteAccount } from "@/lib/auth/account";
import { copy } from "@/lib/copy";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";

/**
 * Sign out, sign out everywhere, and delete the account. Both sign-outs post to
 * `/api/session/signout`, which also wipes this phone's cached photos.
 */
export function AccountActions() {
  const signOut = useRef<HTMLFormElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function remove() {
    setError(null);
    start(async () => {
      const res = await deleteAccount();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      signOut.current?.requestSubmit();
    });
  }

  return (
    <>
      <form ref={signOut} method="post" action="/api/session/signout">
        <button className="flex items-center gap-2 py-2 text-[15px] font-medium text-danger">
          <LogOut className="size-5" aria-hidden /> Sign out
        </button>
      </form>
      <form method="post" action="/api/session/signout">
        <input type="hidden" name="everywhere" value="1" />
        <button className="flex items-center gap-2 py-2 text-[15px] font-medium text-danger">
          <MonitorSmartphone className="size-5" aria-hidden /> Sign out everywhere
        </button>
      </form>
      <p className="-mt-1 mb-2 text-sm text-ink-soft">{copy.account.everywhereHint}</p>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setConfirm(true);
        }}
        className="flex items-center gap-2 py-2 text-[15px] font-medium text-danger"
      >
        <Trash2 className="size-5" aria-hidden /> {copy.account.delete}
      </button>

      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title={copy.account.deleteTitle}
        confirmLabel={copy.account.delete}
        danger
        pending={pending}
        error={error}
        typeToConfirm="delete"
        onConfirm={remove}
      >
        {copy.account.deleteBody.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </ConfirmSheet>
    </>
  );
}
