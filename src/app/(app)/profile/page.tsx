import Link from "next/link";
import { asc, eq, inArray } from "drizzle-orm";
import { LogOut, Plus } from "lucide-react";
import { signOut } from "@/auth";
import { appContext } from "@/lib/squads/access";
import { db, schema } from "@/lib/db";
import { AppFrame, ScreenTitle } from "@/components/ui/layout";
import { Avatar } from "@/components/ui/avatar";
import { SquadManager } from "@/components/squads/squad-manager";
import { NotificationToggle } from "@/components/pwa/notification-toggle";
import { InstallHint } from "@/components/pwa/install-hint";

export default async function ProfilePage() {
  const { user, squads, active } = await appContext();
  const ids = squads.map((s) => s.id);

  // Only squads you belong to (`ids` comes from your own membership rows).
  const [squadRows, memberRows] = await Promise.all([
    db().select().from(schema.squads).where(inArray(schema.squads.id, ids)),
    db()
      .select({ squadId: schema.squadMembers.squadId, userId: schema.squadMembers.userId, role: schema.squadMembers.role, name: schema.users.name })
      .from(schema.squadMembers)
      .innerJoin(schema.users, eq(schema.users.id, schema.squadMembers.userId))
      .where(inArray(schema.squadMembers.squadId, ids))
      .orderBy(asc(schema.squadMembers.joinedAt)),
  ]);

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <AppFrame>
      <ScreenTitle title="Profile" />
      <div className="flex items-center gap-4">
        <Avatar name={user.name} you size={60} />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{user.name}</p>
          <p className="truncate text-sm text-ink-soft">{user.email}</p>
        </div>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-[17px] font-semibold">Your squads</h2>
        <div className="flex flex-col gap-3">
          {squads.map((s) => {
            const row = squadRows.find((r) => r.id === s.id);
            if (!row) return null;
            return (
              <SquadManager
                key={s.id}
                squad={{ id: s.id, name: row.name, inviteCode: row.inviteCode, role: s.role }}
                members={memberRows.filter((m) => m.squadId === s.id)}
                youId={user.id}
                active={s.id === active.id}
              />
            );
          })}
          <Link href="/welcome" className="flex items-center gap-2 px-1 py-2 text-[15px] font-medium">
            <Plus className="size-5" aria-hidden /> Start or join another squad
          </Link>
        </div>
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <h2 className="text-[17px] font-semibold">This device</h2>
        <NotificationToggle />
        <InstallHint />
      </section>

      <form action={logout} className="mt-8">
        <button className="flex items-center gap-2 py-2 text-[15px] font-medium text-danger">
          <LogOut className="size-5" aria-hidden /> Sign out
        </button>
      </form>
      <p className="mt-6 mb-4 text-xs text-ink-soft">
        Workouts, sleep and nutrition logs stay on this phone. Check-in photos, weight and notes are visible to the squad you post
        them to, and nobody else.
      </p>
    </AppFrame>
  );
}
