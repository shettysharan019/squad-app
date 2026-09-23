import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { appContext, scopeFor } from "@/lib/squads/access";
import { myCheckIn, otherSquadsWithStatus } from "@/lib/checkins/queries";
import { db, schema } from "@/lib/db";
import { EDITABLE_WEEKS, formatDayMonth, formatWeekday, isEditableWeek, recentWeekKeys, todayIST } from "@/lib/dates";
import { copy } from "@/lib/copy";
import { AppFrame, ScreenTitle } from "@/components/ui/layout";
import { CheckInForm } from "@/components/checkin/checkin-form";

export default async function CheckInPage({ searchParams }: PageProps<"/checkin">) {
  const params = await searchParams;
  const ctx = await appContext();
  const today = todayIST();

  // A reminder can deep-link to a specific squad; it only applies if you are in it.
  const requested = typeof params.squad === "string" ? await scopeFor(ctx.user.id, params.squad) : null;
  const scope = requested ?? ctx.scope;
  const squadName = ctx.squads.find((s) => s.id === scope.squadId)?.name ?? ctx.active.name;

  const weeks = recentWeekKeys(today, EDITABLE_WEEKS);
  const week = typeof params.week === "string" && isEditableWeek(params.week, today) ? params.week : weeks[0];

  const [mine, done, others] = await Promise.all([
    myCheckIn(scope, week),
    db()
      .select({ weekOf: schema.checkIns.weekOf })
      .from(schema.checkIns)
      .where(
        and(
          eq(schema.checkIns.squadId, scope.squadId),
          eq(schema.checkIns.userId, ctx.user.id),
          inArray(schema.checkIns.weekOf, weeks),
          isNotNull(schema.checkIns.submittedAt),
        ),
      ),
    otherSquadsWithStatus(ctx.user.id, scope.squadId, week),
  ]);

  return (
    <AppFrame className="pb-safe">
      <CheckInForm
        key={`${scope.squadId}-${week}`}
        squadId={scope.squadId}
        squadName={ctx.squads.length > 1 ? squadName : null}
        weekOf={week}
        weeks={weeks.map((k) => ({ key: k, top: formatWeekday(k), bottom: formatDayMonth(k) }))}
        submittedWeeks={done.map((d) => d.weekOf)}
        existing={mine}
        otherSquads={others}
        header={<ScreenTitle title={copy.checkin.title} subtitle={copy.checkin.subtitle} />}
      />
    </AppFrame>
  );
}
