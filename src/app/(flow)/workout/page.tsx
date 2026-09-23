import { AppFrame, ScreenTitle, TopBar } from "@/components/ui/layout";
import { WorkoutPlan } from "@/components/workout/workout-plan";

/** Entirely on-device: the plan and sessions live in IndexedDB (`src/lib/local/db.ts`). */
export default function WorkoutPage() {
  return (
    <AppFrame className="pb-safe">
      <TopBar backHref="/home" />
      <ScreenTitle title="Workout Plan" />
      <WorkoutPlan />
    </AppFrame>
  );
}
