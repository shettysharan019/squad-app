"use client";

import { useState, useTransition } from "react";
import { Clock } from "lucide-react";
import {
  approveJoinRequest,
  cancelJoinRequest,
  declineJoinRequest,
  type SquadActionResult,
} from "@/lib/squads/actions";
import type { JoinRequestView } from "@/lib/squads/requests";
import { copy } from "@/lib/copy";
import { Avatar } from "@/components/ui/avatar";
import { Button, Card, ErrorText } from "@/components/ui/primitives";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";

/**
 * For owners: everyone waiting to get into a squad you own. Letting someone in asks first,
 * because from that moment they can see every photo in the squad, past weeks included.
 */
export function JoinRequests({ requests, showSquad }: { requests: JoinRequestView[]; showSquad: boolean }) {
  const [approving, setApproving] = useState<JoinRequestView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (key: string, fn: () => Promise<SquadActionResult>, onDone?: () => void) => {
    setError(null);
    setConfirmError(null);
    setBusy(key);
    start(async () => {
      const res = await fn();
      setBusy(null);
      if (res.ok) onDone?.();
      else if (onDone) setConfirmError(res.error);
      else setError(res.error);
    });
  };

  if (requests.length === 0) return null;

  return (
    <section className="mt-6" aria-labelledby="join-requests">
      <h2 id="join-requests" className="text-[17px] font-semibold">
        {requests.length === 1 ? "1 person wants in" : `${requests.length} people want in`}
      </h2>
      <p className="mt-1 mb-3 text-sm text-ink-soft">{copy.requests.ownerHint}</p>
      <ul className="flex flex-col gap-2">
        {requests.map((r) => {
          const key = `${r.squadId}:${r.userId}`;
          return (
            <li key={key}>
              <Card className="flex flex-col gap-3 p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={r.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{r.name}</p>
                    <p className="truncate text-sm text-ink-soft">
                      {r.email}
                      {showSquad ? ` · ${r.squadName}` : null}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    disabled={pending}
                    pending={busy === `decline:${key}`}
                    onClick={() => run(`decline:${key}`, () => declineJoinRequest(r.squadId, r.userId))}
                  >
                    Decline
                  </Button>
                  <Button
                    className="h-12 text-[15px]"
                    disabled={pending}
                    onClick={() => {
                      setConfirmError(null);
                      setApproving(r);
                    }}
                  >
                    Let in
                  </Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <div className="mt-2">
        <ErrorText>{error}</ErrorText>
      </div>

      <ConfirmSheet
        open={approving != null}
        onClose={() => setApproving(null)}
        title={approving ? `Let ${approving.name} in?` : "Let them in?"}
        confirmLabel="Let them in"
        pending={pending}
        error={confirmError}
        onConfirm={() => {
          if (approving) run("approve", () => approveJoinRequest(approving.squadId, approving.userId), () => setApproving(null));
        }}
      >
        {approving ? (
          <>
            <p>
              <span className="font-semibold text-ink">{approving.email}</span> asked to join {approving.squadName}.
            </p>
            <p>{copy.requests.approveBody}</p>
          </>
        ) : null}
      </ConfirmSheet>
    </section>
  );
}

/** For the person asking: which squads they are waiting on, with a way to withdraw. */
export function PendingRequests({ requests }: { requests: { squadId: string; squadName: string }[] }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (requests.length === 0) return null;

  return (
    <section aria-labelledby="pending-requests">
      <h2 id="pending-requests" className="text-[15px] font-semibold">
        Waiting to get in
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {requests.map((r) => (
          <li key={r.squadId}>
            <Card className="flex items-center gap-3 px-4 py-3">
              <Clock className="size-[18px] shrink-0 text-ink-soft" strokeWidth={1.75} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{r.squadName}</p>
                <p className="text-sm text-ink-soft">Asked · waiting on the owner</p>
              </div>
              <Button
                variant="ghost"
                className="text-sm text-ink-soft"
                disabled={pending}
                pending={busy === r.squadId}
                onClick={() => {
                  setError(null);
                  setBusy(r.squadId);
                  start(async () => {
                    const res = await cancelJoinRequest(r.squadId);
                    setBusy(null);
                    if (!res.ok) setError(res.error);
                  });
                }}
              >
                Cancel
              </Button>
            </Card>
          </li>
        ))}
      </ul>
      <div className="mt-2">
        <ErrorText>{error}</ErrorText>
      </div>
    </section>
  );
}
