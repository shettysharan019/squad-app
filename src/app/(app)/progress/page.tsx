import { appContext } from "@/lib/squads/access";
import { memberTimeline } from "@/lib/checkins/queries";
import { goalFor } from "@/lib/goals/queries";
import { AppFrame, ScreenTitle } from "@/components/ui/layout";
import { ProgressView } from "@/components/progress/progress-view";
import { SquadSwitcher } from "@/components/squads/squad-switcher";
import { GoalCard } from "@/components/goals/goal-card";

export default async function ProgressPage() {
  const { user, scope, squads, active } = await appContext();
  const [checkIns, goal] = await Promise.all([memberTimeline(scope, user.id), goalFor(scope, user.id)]);
  return (
    <AppFrame>
      <ScreenTitle
        title="Progress"
        subtitle={squads.length > 1 ? `Your check-ins in ${active.name}` : "Every Sunday, side by side."}
        action={<SquadSwitcher squads={squads} activeId={active.id} />}
      />
      <GoalCard goal={goal} own squadId={active.id} squadName={squads.length > 1 ? active.name : undefined} name="You" />
      <ProgressView checkIns={checkIns} goal={goal} own />
    </AppFrame>
  );
}
