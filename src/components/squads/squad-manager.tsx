"use client";

import { useState, useTransition } from "react";
import { Check, ChevronDown, RefreshCw } from "lucide-react";
import { deleteSquad, leaveSquad, regenerateInvite, removeMember, renameSquad, switchSquad, type SquadActionResult } from "@/lib/squads/actions";
import { Avatar } from "@/components/ui/avatar";
import { Button, ErrorText, inputClass } from "@/components/ui/primitives";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { InviteButton } from "./invite-button";
import { cn } from "@/lib/cn";

type Member = { userId: string; name: string; avatar: string | null; role: "owner" | "member" };

type Props = {
  squad: { id: string; name: string; inviteCode: string; role: "owner" | "member" };
  members: Member[];
  youId: string;
  active: boolean;
  /** You are in more than one squad, so this one can be the squad every screen shows. */
  canSwitch: boolean;
};

type Confirm = { kind: "newCode" } | { kind: "remove"; member: Member } | { kind: "leave" } | { kind: "delete" };

/** One squad on the Profile screen: invite, members, and the destructive actions. */
export function SquadManager({ squad, members: allMembers, youId, active, canSwitch }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [name, setName] = useState(squad.name);
  /** A member just removed, hidden before the server has finished. */
  const [removedId, setRemovedId] = useState<string | null>(null);
  const members = allMembers.filter((m) => m.userId !== removedId);
  const owner = squad.role === "owner";
  const others = members.filter((m) => m.userId !== youId);

  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [heir, setHeir] = useState(others[0]?.userId ?? "");

  const ask = (c: Confirm) => {
    setConfirmError(null);
    setConfirm(c);
  };

  /** Squad left or deleted: hidden at once, before the server has finished. */
  const [gone, setGone] = useState(false);

  /** Runs a confirmed action; the sheet stays open to show an error, and closes on success. */
  const confirmWith = (fn: () => Promise<SquadActionResult>) => {
    setConfirmError(null);
    start(async () => {
      const res = await fn();
      if (res.ok) setConfirm(null);
      else setConfirmError(res.error);
    });
  };

  /**
   * A delete: the sheet closes and the result shows at once while the server catches up. If it
   * refuses, the sheet comes back with the reason.
   */
  const deleteWith = (c: Confirm, fn: () => Promise<SquadActionResult>) => {
    setConfirmError(null);
    setConfirm(null);
    if (c.kind === "remove") setRemovedId(c.member.userId);
    else setGone(true);
    start(async () => {
      const res = await fn();
      if (res.ok) return;
      setGone(false);
      setRemovedId(null);
      setConfirmError(res.error);
      setConfirm(c);
    });
  };

  if (gone) return null;

  return (
    <div className="rounded-[var(--radius-card)] bg-surface">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between p-4 text-left">
        <span>
          <span className="block text-[15px] font-semibold">{squad.name}</span>
          <span className="block text-sm text-ink-soft">
            {members.length} {members.length === 1 ? "member" : "members"} · {owner ? "Owner" : "Member"}
            {active ? " · Showing now" : ""}
          </span>
        </span>
        <ChevronDown className={cn("size-5 text-ink-soft transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open ? (
        <div className="flex flex-col gap-5 border-t border-line p-4" aria-busy={pending}>
          {canSwitch && !active ? (
            <Button variant="secondary" pending={pending} onClick={() => start(() => switchSquad(squad.id))}>
              Show this squad
            </Button>
          ) : null}
          <div>
            <p className="text-sm text-ink-soft">Invite code</p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xl font-bold tracking-[0.2em]">{squad.inviteCode}</span>
              {owner ? (
                <button onClick={() => ask({ kind: "newCode" })} className="flex items-center gap-1.5 text-sm font-medium">
                  <RefreshCw className="size-4" aria-hidden /> New code
                </button>
              ) : null}
            </div>
            <InviteButton squadName={squad.name} code={squad.inviteCode} className="mt-3 w-full" />
          </div>

          {owner ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                start(async () => {
                  const res = await renameSquad(squad.id, name);
                  if (!res.ok) setError(res.error);
                });
              }}
            >
              <input aria-label="Squad name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={inputClass} />
              <Button type="submit" variant="secondary" disabled={name.trim() === squad.name}>
                Rename
              </Button>
            </form>
          ) : null}

          <div>
            <p className="mb-2 text-sm text-ink-soft">Members</p>
            <ul className="flex flex-col gap-2">
              {members.map((m) => (
                <li key={m.userId} className="flex items-center gap-3">
                  <Avatar name={m.name} src={m.avatar} you={m.userId === youId} size={36} />
                  <span className="min-w-0 flex-1 truncate text-[15px]">
                    {m.userId === youId ? "You" : m.name}
                    {m.role === "owner" ? <span className="text-ink-soft"> · owner</span> : null}
                  </span>
                  {owner && m.userId !== youId ? (
                    <button onClick={() => ask({ kind: "remove", member: m })} className="text-sm text-danger">
                      Remove
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>

          <ErrorText>{error}</ErrorText>
          <div className="flex flex-col gap-2">
            <Button variant="danger" onClick={() => ask({ kind: "leave" })}>
              Leave squad
            </Button>
            {owner && others.length > 0 ? (
              <Button variant="ghost" className="text-danger" onClick={() => ask({ kind: "delete" })}>
                Delete squad for everyone
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmSheet
        open={confirm?.kind === "newCode"}
        onClose={() => setConfirm(null)}
        title="Make a new code?"
        confirmLabel="Make new code"
        pending={pending}
        error={confirmError}
        onConfirm={() => confirmWith(() => regenerateInvite(squad.id))}
      >
        <p>The old code and any invite links you&apos;ve shared stop working. Everyone already in {squad.name} stays.</p>
      </ConfirmSheet>

      <ConfirmSheet
        open={confirm?.kind === "remove"}
        onClose={() => setConfirm(null)}
        title={confirm?.kind === "remove" ? `Remove ${confirm.member.name}?` : "Remove"}
        confirmLabel="Remove"
        danger
        pending={pending}
        error={confirmError}
        onConfirm={() => {
          if (confirm?.kind === "remove") deleteWith(confirm, () => removeMember(squad.id, confirm.member.userId));
        }}
      >
        <p>
          Their check-ins and photos in {squad.name} are deleted. The squad carries on without them, and their other
          squads aren&apos;t touched.
        </p>
      </ConfirmSheet>

      <ConfirmSheet
        open={confirm?.kind === "leave"}
        onClose={() => setConfirm(null)}
        title={`Leave ${squad.name}?`}
        confirmLabel={others.length === 0 ? "Leave and delete squad" : "Leave squad"}
        danger
        pending={pending}
        error={confirmError}
        typeToConfirm={others.length === 0 ? squad.name : undefined}
        onConfirm={() => deleteWith({ kind: "leave" }, () => leaveSquad(squad.id, owner ? heir : undefined))}
      >
        {others.length === 0 ? (
          <p>You&apos;re the only one here, so leaving deletes {squad.name} along with every check-in and photo in it.</p>
        ) : (
          <>
            <p>
              Your check-ins and photos in {squad.name} are deleted. The squad stays for everyone else, and your other
              squads keep yours.
            </p>
            {owner ? (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-semibold text-ink">Who runs the squad after you?</legend>
                {others.map((m) => (
                  <label
                    key={m.userId}
                    className="group flex cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5 has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-ink"
                  >
                    <input
                      type="radio"
                      name={`heir-${squad.id}`}
                      value={m.userId}
                      checked={heir === m.userId}
                      onChange={() => setHeir(m.userId)}
                      className="sr-only"
                    />
                    <Avatar name={m.name} src={m.avatar} size={32} />
                    <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{m.name}</span>
                    <span
                      aria-hidden
                      className="flex size-5 items-center justify-center rounded-full border border-line group-has-checked:border-ink group-has-checked:bg-ink"
                    >
                      <Check className="size-3.5 text-white opacity-0 group-has-checked:opacity-100" strokeWidth={3} />
                    </span>
                  </label>
                ))}
                <p className="text-sm">They can rename it, change the invite code and remove people.</p>
              </fieldset>
            ) : null}
          </>
        )}
      </ConfirmSheet>

      <ConfirmSheet
        open={confirm?.kind === "delete"}
        onClose={() => setConfirm(null)}
        title={`Delete ${squad.name}?`}
        confirmLabel="Delete for everyone"
        danger
        pending={pending}
        error={confirmError}
        typeToConfirm={squad.name}
        onConfirm={() => deleteWith({ kind: "delete" }, () => deleteSquad(squad.id))}
      >
        <p>This deletes the squad for all {members.length} members — every check-in, photo and reaction in it, for good.</p>
        <p>
          Just want out? <span className="font-semibold text-ink">Leave squad</span> instead and hand it to someone else.
        </p>
      </ConfirmSheet>
    </div>
  );
}
