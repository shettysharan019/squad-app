import { appContext } from "@/lib/squads/access";
import { memberTimeline } from "@/lib/checkins/queries";
import { AppFrame, ScreenTitle } from "@/components/ui/layout";
import { ProgressView } from "@/components/progress/progress-view";

export default async function ProgressPage() {
  const { user, scope, squads, active } = await appContext();
  const checkIns = await memberTimeline(scope, user.id);
  return (
    <AppFrame>
      <ScreenTitle title="Progress" subtitle={squads.length > 1 ? `Your check-ins in ${active.name}` : "Every Sunday, side by side."} />
      <ProgressView checkIns={checkIns} own />
    </AppFrame>
  );
}
