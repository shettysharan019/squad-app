import { notFound } from "next/navigation";
import { appContext, isUuid } from "@/lib/squads/access";
import { isMember, listMembers, memberTimeline } from "@/lib/checkins/queries";
import { AppFrame, ScreenTitle, TopBar } from "@/components/ui/layout";
import { ProgressView } from "@/components/progress/progress-view";

/**
 * A squad-mate's history — only inside the squad you are both viewing. The same person's
 * check-ins in a squad you are not in never appear here, even if you share another squad.
 */
export default async function MemberPage({ params, searchParams }: PageProps<"/squad/member/[userId]">) {
  const { userId } = await params;
  const { from } = await searchParams;
  const { user, scope } = await appContext();
  if (!isUuid(userId) || !(await isMember(scope, userId))) notFound();

  const [members, checkIns] = await Promise.all([listMembers(scope), memberTimeline(scope, userId)]);
  const member = members.find((m) => m.userId === userId);
  if (!member) notFound();

  return (
    <AppFrame>
      <TopBar backHref={from === "home" ? "/home" : "/squad"} />
      <ScreenTitle title={userId === user.id ? "You" : member.name} subtitle={`${checkIns.length} check-in${checkIns.length === 1 ? "" : "s"}`} />
      <ProgressView checkIns={checkIns} own={userId === user.id} name={member.name} />
    </AppFrame>
  );
}
