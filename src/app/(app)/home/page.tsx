import Link from "next/link";
import { eq } from "drizzle-orm";
import { ChevronRight, Target } from "lucide-react";
import { appContext } from "@/lib/squads/access";
import { listMembers, squadProgress, submittedUserIds } from "@/lib/checkins/queries";
import { goalFor } from "@/lib/goals/queries";
import { db, schema } from "@/lib/db";
import { comingSunday, daysBetween, formatFullDay, greetingFor, hourIST, todayIST, weekKeyFor } from "@/lib/dates";
import { copy } from "@/lib/copy";
import { cn } from "@/lib/cn";
import { AppFrame } from "@/components/ui/layout";
import { Wordmark } from "@/components/ui/brand";
import { Avatar } from "@/components/ui/avatar";
import { SectionHeader } from "@/components/ui/primitives";
import { SquadSwitcher } from "@/components/squads/squad-switcher";
import { InviteAvatar } from "@/components/squads/invite-button";
import { SquadProgress } from "@/components/progress/squad-progress";
import { JoinRequests } from "@/components/squads/join-requests";
import { requestsForOwner } from "@/lib/squads/requests";

export default async function Home() {
  const { user, squads, active, scope } = await appContext();
  const now = new Date();
  const today = todayIST(now);
  const week = weekKeyFor(today);

  const [members, submitted, squad, progress, requests, goal] = await Promise.all([
    listMembers(scope),
    submittedUserIds(scope, week),
    db().query.squads.findFirst({ where: eq(schema.squads.id, scope.squadId) }),
    squadProgress(scope),
    requestsForOwner(user.id),
    goalFor(scope, user.id),
  ]);
  const me = members.find((m) => m.userId === user.id);

  // The card counts down to the coming Sunday; it reads "Done" only on a Sunday you've checked in.
  const next = comingSunday(today);
  const daysLeft = daysBetween(today, next);
  const checkedIn = daysLeft === 0 && submitted.has(user.id);
  const others = members.filter((m) => m.userId !== user.id);

  return (
    <AppFrame>
      <header className="flex h-14 items-center justify-between">
        <Wordmark className="text-[30px]" />
        <SquadSwitcher squads={squads} activeId={active.id} />
      </header>

      <section className="mt-6">
        <h1 className="text-[28px] leading-[1.15] font-bold tracking-[-0.02em]">
          {greetingFor(hourIST(now))},
          <br />
          {user.name.split(" ")[0]}
        </h1>
        <p className="mt-2 text-[15px] text-ink-soft">{copy.home.subtitle}</p>
      </section>

      <Link href="/checkin" className="mt-6 block rounded-[var(--radius-card)] bg-mint p-5">
        <div className="flex items-center justify-between text-[15px]">
          <span>{checkedIn ? "This week" : "Next Check-in"}</span>
          <span className="font-semibold">{formatFullDay(next)}</span>
        </div>
        <div className="mt-2 flex items-end justify-between gap-4">
          <div>
            <p className="text-[34px] leading-tight font-bold tabular-nums">
              {checkedIn ? "Done ✓" : daysLeft === 0 ? "Today" : `${daysLeft} ${daysLeft === 1 ? "day" : "days"}`}
            </p>
            <p className="mt-1 text-[15px]">
              {checkedIn ? copy.home.checkedIn : daysLeft === 0 ? copy.home.today : copy.home.keepGoing}
            </p>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-hidden>
            <ChevronRight className="size-5" />
          </span>
        </div>
      </Link>

      <Link
        href="/progress"
        className={cn("mt-3 flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-2.5 pr-4", !goal && "border-dashed")}
      >
        {goal ? (
          // eslint-disable-next-line @next/next/no-img-element -- auth-gated photo URL
          <img src={goal.url} alt="" className="aspect-[3/4] w-11 shrink-0 rounded-lg bg-surface-2 object-cover" />
        ) : (
          <span className="flex aspect-[3/4] w-11 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-brand" aria-hidden>
            <Target size={18} strokeWidth={1.75} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-soft">{goal ? copy.goal.title : copy.goal.homeEmptyBody}</p>
          <p className="truncate text-[15px] font-medium">{goal ? (goal.caption ?? copy.goal.homeFallback) : copy.goal.homeEmpty}</p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-ink-soft" aria-hidden />
      </Link>

      <JoinRequests requests={requests} showSquad={squads.length > 1} />

      <section className="mt-8">
        <SectionHeader title={squads.length > 1 ? active.name : "Your Squad"} action={{ label: "See all", href: "/squad" }} />
        <ul className="no-scrollbar -mx-6 mt-4 flex gap-3 overflow-x-auto px-6">
          {me ? (
            <li className="flex w-[60px] shrink-0 flex-col items-center gap-1.5">
              <Avatar name={me.name} src={me.avatar} you checkedIn={submitted.has(me.userId)} />
              <span className="text-[13px] text-ink-soft">You</span>
            </li>
          ) : null}
          {others.map((m) => (
            <li key={m.userId}>
              <Link href={`/squad/member/${m.userId}`} className="flex w-[60px] shrink-0 flex-col items-center gap-1.5">
                <Avatar name={m.name} src={m.avatar} checkedIn={submitted.has(m.userId)} />
                <span className="w-full truncate text-center text-[13px] text-ink-soft">{m.name.split(" ")[0]}</span>
              </Link>
            </li>
          ))}
          {squad ? (
            <li>
              <InviteAvatar squadName={squad.name} code={squad.inviteCode} />
            </li>
          ) : null}
        </ul>
        {others.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">It&apos;s just you so far. Tap Add to send your friends the invite.</p>
        ) : (
          <p className="mt-3 text-sm text-ink-soft">
            {submitted.size} of {members.length} checked in for {formatFullDay(week)}
          </p>
        )}
      </section>

      {others.length > 0 ? (
        <section className="mt-8 mb-4">
          <h2 className="text-[17px] font-semibold">{active.name}</h2>
          <p className="mt-1 mb-3 text-sm text-ink-soft">Tap someone to see their progress.</p>
          <SquadProgress members={others} progress={progress} />
        </section>
      ) : null}
    </AppFrame>
  );
}
