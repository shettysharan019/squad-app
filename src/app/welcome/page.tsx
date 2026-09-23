import { requireUser, mySquads } from "@/lib/squads/access";
import { AppFrame, ScreenTitle, TopBar } from "@/components/ui/layout";
import { SquadArt } from "@/components/ui/brand";
import { CreateSquadForm, JoinSquadForm } from "@/components/squads/squad-forms";
import { copy } from "@/lib/copy";
import { myPendingRequests } from "@/lib/squads/requests";
import { PendingRequests } from "@/components/squads/join-requests";

/** First stop after sign-in when you are in no squad yet; reachable later from Profile. */
export default async function Welcome() {
  const user = await requireUser();
  const [squads, pending] = await Promise.all([mySquads(user.id), myPendingRequests(user.id)]);

  return (
    <AppFrame className="pb-safe">
      {squads.length > 0 ? <TopBar backHref="/profile" /> : <div className="h-12" />}
      <SquadArt className="mx-auto mt-2 w-32" />
      <ScreenTitle title={squads.length > 0 ? "Add a squad" : copy.welcome.title} subtitle={copy.welcome.body} />
      <div className="flex flex-col gap-8">
        <PendingRequests requests={pending} />
        <CreateSquadForm />
        <div className="flex items-center gap-3 text-sm text-ink-soft">
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
        </div>
        <JoinSquadForm />
      </div>
    </AppFrame>
  );
}
