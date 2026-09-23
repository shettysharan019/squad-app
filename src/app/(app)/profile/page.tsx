import Link from "next/link";
import { asc, eq, inArray } from "drizzle-orm";
import { LogOut, Plus, RefreshCw } from "lucide-react";
import { signOutToStart, switchAccount } from "@/lib/auth/actions";
import { appContext } from "@/lib/squads/access";
import { db, schema } from "@/lib/db";
import { AppFrame, ScreenTitle } from "@/components/ui/layout";
import { AvatarEditor } from "@/components/profile/avatar-editor";
import { NameEditor } from "@/components/profile/name-editor";
import { avatarUrl, myAvatarUrl } from "@/lib/avatars/queries";
import { SquadManager } from "@/components/squads/squad-manager";
import { SquadSwitcher } from "@/components/squads/squad-switcher";
import { NotificationToggle } from "@/components/pwa/notification-toggle";
import { InstallHint } from "@/components/pwa/install-hint";

export default async function ProfilePage() {
  const { user, squads, active } = await appContext();
  const ids = squads.map((s) => s.id);

  // Only squads you belong to (`ids` comes from your own membership rows).
  const [squadRows, memberRows, myAvatar] = await Promise.all([
    db().select().from(schema.squads).where(inArray(schema.squads.id, ids)),
    db()
      .select({
        squadId: schema.squadMembers.squadId,
        userId: schema.squadMembers.userId,
        role: schema.squadMembers.role,
        name: schema.users.name,
        avatarAt: schema.userAvatars.updatedAt,
      })
      .from(schema.squadMembers)
      .innerJoin(schema.users, eq(schema.users.id, schema.squadMembers.userId))
      .leftJoin(schema.userAvatars, eq(schema.userAvatars.userId, schema.squadMembers.userId))
      .where(inArray(schema.squadMembers.squadId, ids))
      .orderBy(asc(schema.squadMembers.joinedAt)),
    myAvatarUrl(user.id),
  ]);
  const members = memberRows.map(({ avatarAt, ...m }) => ({ ...m, avatar: avatarUrl(m.userId, avatarAt) }));

  return (
    <AppFrame>
      <ScreenTitle title="Profile" action={<SquadSwitcher squads={squads} activeId={active.id} />} />
      <AvatarEditor name={user.name} src={myAvatar}>
        <NameEditor name={user.name} />
        <p className="truncate text-sm text-ink-soft">{user.email}</p>
      </AvatarEditor>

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
                members={members.filter((m) => m.squadId === s.id)}
                youId={user.id}
                active={s.id === active.id}
                canSwitch={squads.length > 1}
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

      <div className="mt-8 flex flex-col items-start gap-1">
        <form action={switchAccount}>
          <input type="hidden" name="redirectTo" value="/home" />
          <button className="flex items-center gap-2 py-2 text-[15px] font-medium">
            <RefreshCw className="size-5" aria-hidden /> Switch Google account
          </button>
        </form>
        <form action={signOutToStart}>
          <button className="flex items-center gap-2 py-2 text-[15px] font-medium text-danger">
            <LogOut className="size-5" aria-hidden /> Sign out
          </button>
        </form>
      </div>
    </AppFrame>
  );
}
