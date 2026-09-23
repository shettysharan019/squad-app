import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Member, MemberProgress } from "@/lib/checkins/queries";
import { formatDayMonth } from "@/lib/dates";
import { Avatar } from "@/components/ui/avatar";

/**
 * Squad-mates on Home: one compact row each, so your own check-in stays the focus. A row
 * opens that person's full history in this squad.
 */
export function SquadProgress({ members, progress }: { members: Member[]; progress: Map<string, MemberProgress> }) {
  return (
    <ul className="flex flex-col gap-2">
      {members.map((m) => {
        const p = progress.get(m.userId);
        const delta = p?.latestKg != null && p.firstKg != null ? p.latestKg - p.firstKg : null;
        return (
          <li key={m.userId}>
            <Link
              href={`/squad/member/${m.userId}?from=home`}
              className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3"
            >
              <Avatar name={m.name} src={m.avatar} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{m.name}</p>
                <p className="truncate text-sm text-ink-soft tabular-nums">
                  {p ? `${p.count} check-in${p.count === 1 ? "" : "s"} · last ${formatDayMonth(p.lastWeekOf!)}` : "No check-ins yet"}
                </p>
              </div>
              {p?.latestKg != null ? (
                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-[15px] font-semibold">{p.latestKg} kg</p>
                  {delta != null && delta !== 0 ? (
                    <p className="text-xs text-ink-soft">
                      {delta > 0 ? "+" : ""}
                      {delta.toFixed(1)} kg
                    </p>
                  ) : null}
                </div>
              ) : null}
              <ChevronRight className="size-4 shrink-0 text-ink-soft" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
