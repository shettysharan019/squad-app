"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Plus, Users } from "lucide-react";
import { switchSquad } from "@/lib/squads/actions";
import type { SquadSummary } from "@/lib/squads/access";
import { IconButton } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

/**
 * The people icon, top right of Home, Progress, Squad and Profile: pick which squad every screen
 * is showing. A `?squad=` deep link (from a notification or the week picker) would keep showing
 * the old squad, so switching drops it.
 */
export function SquadSwitcher({ squads, activeId }: { squads: SquadSummary[]; activeId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <>
      <IconButton label="Switch squad" onClick={() => setOpen(true)}>
        <Users className="size-[22px]" strokeWidth={1.75} />
      </IconButton>
      <Sheet open={open} onClose={() => setOpen(false)} title="Your squads">
        <ul className="flex flex-col gap-2" aria-busy={pending}>
          {squads.map((s) => {
            const active = s.id === activeId;
            return (
              <li key={s.id}>
                <button
                  aria-pressed={active}
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await switchSquad(s.id);
                      setOpen(false);
                      if (searchParams.has("squad")) {
                        const next = new URLSearchParams(searchParams);
                        next.delete("squad");
                        router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
                      }
                    })
                  }
                  className={cn(
                    "flex w-full items-center justify-between rounded-[var(--radius-card)] border bg-surface p-4 text-left",
                    active ? "border-ink" : "border-transparent",
                  )}
                >
                  <span>
                    <span className="block font-medium">{s.name}</span>
                    <span className="block text-sm text-ink-soft">{s.role === "owner" ? "You own this squad" : "Member"}</span>
                  </span>
                  {active ? (
                    <span className="flex items-center gap-1 text-sm font-medium text-brand-deep">
                      <Check className="size-4" aria-hidden /> Showing
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
          <li>
            <Link
              href="/welcome"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-[var(--radius-card)] p-4 text-[15px] font-medium"
            >
              <Plus className="size-5" aria-hidden /> Start or join another squad
            </Link>
          </li>
        </ul>
      </Sheet>
    </>
  );
}
