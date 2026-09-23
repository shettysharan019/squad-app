import { requireUser, mySquads } from "@/lib/squads/access";
import { AppFrame, ScreenTitle, TopBar } from "@/components/ui/layout";
import { SquadArt } from "@/components/ui/brand";
import { CreateSquadForm, JoinSquadForm } from "@/components/squads/squad-forms";
import { copy } from "@/lib/copy";
import { myPendingRequests } from "@/lib/squads/requests";
import { PendingRequests } from "@/components/squads/join-requests";
import { AccountCard } from "@/components/profile/account-card";
import { myAvatarUrl } from "@/lib/avatars/queries";

/** First stop after sign-in when you are in no squad yet; reachable later from Profile. */
export default async function Welcome() {
  const user = await requireUser();
  const [squads, pending, avatar] = await Promise.all([mySquads(user.id), myPendingRequests(user.id), myAvatarUrl(user.id)]);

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
        {/* Profile is out of reach until you're in a squad, so the account lives here too. */}
        {squads.length === 0 ? (
          <div className="mb-6 border-t border-line pt-8">
            <AccountCard name={user.name} email={user.email} avatar={avatar} redirectTo="/welcome" />
          </div>
        ) : null}
      </div>
    </AppFrame>
  );
}
