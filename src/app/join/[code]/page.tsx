import { and, count, eq } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { signIn } from "@/auth";
import { db, schema } from "@/lib/db";
import { currentUser, scopeFor } from "@/lib/squads/access";
import { copy } from "@/lib/copy";
import { AppFrame } from "@/components/ui/layout";
import { SquadArt, Wordmark } from "@/components/ui/brand";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { JoinSquadForm } from "@/components/squads/squad-forms";
import { PendingRequests } from "@/components/squads/join-requests";
import { switchAccount } from "@/lib/auth/actions";

/**
 * The invite link. Holding the code lets you see the squad's name and size and ask to join —
 * nothing more. The owner decides who gets in; photos and check-ins stay behind membership.
 */
export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const code = (await params).code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const [squad] = await db()
    .select({ id: schema.squads.id, name: schema.squads.name, members: count(schema.squadMembers.userId) })
    .from(schema.squads)
    .leftJoin(schema.squadMembers, eq(schema.squadMembers.squadId, schema.squads.id))
    .where(eq(schema.squads.inviteCode, code))
    .groupBy(schema.squads.id);
  const user = await currentUser();
  const [member, request] = squad && user
    ? await Promise.all([
        scopeFor(user.id, squad.id),
        db().query.joinRequests.findFirst({
          where: and(eq(schema.joinRequests.squadId, squad.id), eq(schema.joinRequests.userId, user.id)),
        }),
      ])
    : [null, null];

  async function signInToJoin() {
    "use server";
    await signIn("google", { redirectTo: `/join/${code}` });
  }

  return (
    <AppFrame className="pb-safe">
      <div className="flex h-12 items-center">
        <Wordmark className="text-[26px]" />
      </div>
      <SquadArt className="mx-auto mt-10 w-44" />
      {squad ? (
        <>
          <div className="mt-8 text-center">
            <p className="text-[15px] text-ink-soft">You&apos;re invited to</p>
            <h1 className="mt-1 text-[28px] font-bold">{squad.name}</h1>
            <p className="mt-1 text-[15px] text-ink-soft">
              {squad.members} {squad.members === 1 ? "member" : "members"} · weekly check-ins every Sunday
            </p>
          </div>
          <div className="mt-auto flex flex-col gap-4 pt-10">
            {member ? (
              <>
                <p className="text-center text-[15px] text-ink-soft">You&apos;re already in this squad.</p>
                <ButtonLink href="/home">Go to squad.</ButtonLink>
              </>
            ) : request ? (
              <>
                <div role="status" className="text-center">
                  <p className="text-[17px] font-semibold">{copy.requests.sent}</p>
                  <p className="mt-1 text-[15px] text-ink-soft">{copy.requests.sentBody}</p>
                </div>
                <PendingRequests requests={[{ squadId: squad.id, squadName: squad.name }]} />
              </>
            ) : (
              <>
                <p className="text-center text-sm text-ink-soft">{copy.requests.gate}</p>
                {user ? (
                  <>
                    <JoinSquadForm defaultCode={code} />
                    <form action={switchAccount} className="text-center text-sm text-ink-soft">
                      <input type="hidden" name="redirectTo" value={`/join/${code}`} />
                      Asking as <span className="font-medium text-ink">{user.email}</span>.{" "}
                      <button className="font-medium text-ink underline underline-offset-2">Not you?</button>
                    </form>
                  </>
                ) : (
                  <form action={signInToJoin}>
                    <Button type="submit">
                      Sign in with Google to ask to join
                      <ArrowRight className="size-5" aria-hidden />
                    </Button>
                  </form>
                )}
              </>
            )}
          </div>
        </>
      ) : (
        <div className="mt-8 flex flex-1 flex-col text-center">
          <h1 className="text-[28px] font-bold">That invite has expired</h1>
          <p className="mt-2 text-[15px] text-ink-soft">
            The squad may have changed its code. Ask whoever sent it for a fresh link.
          </p>
          <ButtonLink href={user ? "/home" : "/"} className="mt-auto">
            Go to squad.
          </ButtonLink>
        </div>
      )}
    </AppFrame>
  );
}
