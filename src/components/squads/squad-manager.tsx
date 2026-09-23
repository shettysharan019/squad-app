"use client";

import { useState, useTransition } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";
import { deleteSquad, leaveSquad, regenerateInvite, removeMember, renameSquad, type SquadActionResult } from "@/lib/squads/actions";
import { Avatar } from "@/components/ui/avatar";
import { Button, ErrorText, inputClass } from "@/components/ui/primitives";
import { InviteButton } from "./invite-button";
import { cn } from "@/lib/cn";

type Props = {
  squad: { id: string; name: string; inviteCode: string; role: "owner" | "member" };
  members: { userId: string; name: string; avatar: string | null; role: "owner" | "member" }[];
  youId: string;
  active: boolean;
};

/** One squad on the Profile screen: invite, members, and the destructive actions. */
export function SquadManager({ squad, members, youId, active }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [name, setName] = useState(squad.name);
  const owner = squad.role === "owner";

  const run = (fn: () => Promise<SquadActionResult>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error);
    });
  };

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
          <div>
            <p className="text-sm text-ink-soft">Invite code</p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xl font-bold tracking-[0.2em]">{squad.inviteCode}</span>
              {owner ? (
                <button
                  onClick={() => run(() => regenerateInvite(squad.id), "Make a new code? The old code and links stop working.")}
                  className="flex items-center gap-1.5 text-sm font-medium"
                >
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
                run(() => renameSquad(squad.id, name));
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
                    <button
                      onClick={() =>
                        run(
                          () => removeMember(squad.id, m.userId),
                          `Remove ${m.name}? Their check-ins and photos in ${squad.name} are deleted. Other squads aren't affected.`,
                        )
                      }
                      className="text-sm text-danger"
                    >
                      Remove
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>

          <ErrorText>{error}</ErrorText>
          {owner ? (
            <Button
              variant="danger"
              pending={pending}
              onClick={() =>
                run(
                  () => deleteSquad(squad.id),
                  `Delete ${squad.name} for everyone? Every check-in and photo in it is permanently deleted.`,
                )
              }
            >
              Delete squad
            </Button>
          ) : (
            <Button
              variant="danger"
              pending={pending}
              onClick={() =>
                run(() => leaveSquad(squad.id), `Leave ${squad.name}? Your check-ins and photos there are deleted. Other squads keep yours.`)
              }
            >
              Leave squad
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
