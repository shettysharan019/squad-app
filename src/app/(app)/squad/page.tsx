import Link from "next/link";
import { eq } from "drizzle-orm";
import { Camera } from "lucide-react";
import { appContext, scopeFor } from "@/lib/squads/access";
import { listMembers, weekFeed } from "@/lib/checkins/queries";
import { db, schema } from "@/lib/db";
import { formatDayMonth, formatFullDay, formatWeekday, isWeekKey, recentWeekKeys, todayIST, weekKeyFor } from "@/lib/dates";
import { AppFrame, ScreenTitle } from "@/components/ui/layout";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink, EmptyState } from "@/components/ui/primitives";
import { FeedCard } from "@/components/feed/feed-card";
import { FeedWeekPicker, WeekSwipe } from "@/components/feed/week-picker";
import { InviteButton } from "@/components/squads/invite-button";
import { SquadSwitcher } from "@/components/squads/squad-switcher";

export default async function SquadPage({ searchParams }: PageProps<"/squad">) {
  const params = await searchParams;
  const ctx = await appContext();
  const today = todayIST();

  // Notifications deep-link with ?squad=; honoured only if you are a member of it.
  const scope = (typeof params.squad === "string" && (await scopeFor(ctx.user.id, params.squad))) || ctx.scope;
  const weeks = recentWeekKeys(today, 8);
  const week = typeof params.week === "string" && isWeekKey(params.week) && params.week <= weekKeyFor(today) ? params.week : weeks[0];
  const weekChips = (weeks.includes(week) ? weeks : [week, ...weeks]).map((k) => ({ key: k, top: formatWeekday(k), bottom: formatDayMonth(k) }));

  const [members, feed, squad] = await Promise.all([
    listMembers(scope),
    weekFeed(scope, week),
    db().query.squads.findFirst({ where: eq(schema.squads.id, scope.squadId) }),
  ]);
  if (!squad) return null;
  const done = new Set(feed.map((f) => f.userId));
  const waiting = members.filter((m) => !done.has(m.userId));
  const iHaveCheckedIn = done.has(ctx.user.id);

  return (
    <AppFrame>
      <ScreenTitle
        title={squad.name}
        subtitle={`${members.length} ${members.length === 1 ? "member" : "members"} · check-ins every Sunday`}
        action={<SquadSwitcher squads={ctx.squads} activeId={scope.squadId} />}
      />

      <WeekSwipe weeks={weekChips.map((c) => c.key).sort().reverse()} value={week} squadId={scope.squadId}>
        {params.welcome ? (
          <div className="mb-6 rounded-[var(--radius-card)] bg-mint p-5">
            <p className="text-[17px] font-semibold">Your squad is ready.</p>
            <p className="mt-1 text-[15px]">Send the invite to your friends — they join with Google and this code.</p>
            <p className="mt-3 text-2xl font-bold tracking-[0.2em]">{squad.inviteCode}</p>
            <InviteButton squadName={squad.name} code={squad.inviteCode} className="mt-4 w-full" />
          </div>
        ) : null}

        <FeedWeekPicker weeks={weekChips} value={week} squadId={scope.squadId} />

        <p className="mt-5 text-[15px]">
          <span className="font-semibold tabular-nums">
            {done.size} of {members.length}
          </span>{" "}
          <span className="text-ink-soft">checked in for {formatFullDay(week)}</span>
        </p>
        {waiting.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Not checked in yet">
            {waiting.map((m) => (
              <li key={m.userId} className="flex items-center gap-2 rounded-full bg-surface-2 py-1 pr-3 pl-1 text-sm text-ink-soft">
                <Avatar name={m.name} src={m.avatar} you={m.userId === ctx.user.id} size={24} />
                {m.userId === ctx.user.id ? "You" : m.name.split(" ")[0]} · not yet
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-6 flex flex-col gap-4">
          {feed.map((item) => (
            <FeedCard key={item.id} item={item} you={item.userId === ctx.user.id} />
          ))}
          {feed.length === 0 ? (
            <EmptyState icon={<Camera className="size-5" />} title="No check-ins for this week yet.">
              {!iHaveCheckedIn && week === weeks[0] ? (
                <ButtonLink href={`/checkin?squad=${scope.squadId}`} className="mt-2 h-12 w-auto px-6">
                  Be the first
                </ButtonLink>
              ) : null}
            </EmptyState>
          ) : null}
        </div>

        {members.length < 2 && !params.welcome ? (
          <div className="mt-6 rounded-[var(--radius-card)] bg-surface p-5">
            <p className="text-[15px] font-semibold">Bring the squad in</p>
            <p className="mt-1 text-sm text-ink-soft">
              Invite code <span className="font-semibold tracking-[0.15em] text-ink">{squad.inviteCode}</span>
            </p>
            <InviteButton squadName={squad.name} code={squad.inviteCode} className="mt-4 w-full" />
          </div>
        ) : (
          <p className="mt-8 text-center text-sm text-ink-soft">
            Manage members and the invite code in{" "}
            <Link href="/profile" className="font-medium text-brand-deep underline-offset-2 hover:underline">
              Profile
            </Link>
            .
          </p>
        )}
      </WeekSwipe>
    </AppFrame>
  );
}
