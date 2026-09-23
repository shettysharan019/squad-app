import { count, eq } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { signIn } from "@/auth";
import { db, schema } from "@/lib/db";
import { currentUser } from "@/lib/squads/access";
import { AppFrame } from "@/components/ui/layout";
import { SquadArt, Wordmark } from "@/components/ui/brand";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { JoinSquadForm } from "@/components/squads/squad-forms";

/**
 * The invite link. Holding the code is what lets you see the squad's name and size — and
 * nothing more. Photos and check-ins stay behind membership.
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
          <div className="mt-auto pt-10">
            {user ? (
              <JoinSquadForm defaultCode={code} />
            ) : (
              <form action={signInToJoin}>
                <Button type="submit">
                  Sign in with Google to join
                  <ArrowRight className="size-5" aria-hidden />
                </Button>
              </form>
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
