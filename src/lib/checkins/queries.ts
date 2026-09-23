import { and, asc, desc, eq, inArray, isNotNull, or } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Pose } from "@/lib/db/schema";
import type { SquadScope } from "@/lib/squads/access";
import { addDays } from "@/lib/dates";
import { avatarUrl } from "@/lib/avatars/queries";

/**
 * Read models for check-ins. Every function takes a `SquadScope` and filters by
 * `scope.squadId` — there is no query here that can return a row from another squad.
 */

export type PhotoView = { id: string; pose: Pose; url: string };

export type CheckInView = {
  id: string;
  userId: string;
  weekOf: string;
  weightKg: number | null;
  notes: string | null;
  submitted: boolean;
  photos: PhotoView[];
};

export type Member = {
  userId: string;
  name: string;
  avatar: string | null;
  role: "owner" | "member";
  joinedAt: Date;
};

const POSE_ORDER: Record<Pose, number> = { front: 0, side: 1, back: 2 };

export const photoUrl = (id: string) => `/api/photos/${id}`;

async function photosFor(scope: SquadScope, checkInIds: string[]): Promise<Map<string, PhotoView[]>> {
  const map = new Map<string, PhotoView[]>();
  if (checkInIds.length === 0) return map;
  const rows = await db()
    .select({ id: schema.checkInPhotos.id, checkInId: schema.checkInPhotos.checkInId, pose: schema.checkInPhotos.pose })
    .from(schema.checkInPhotos)
    .where(and(eq(schema.checkInPhotos.squadId, scope.squadId), inArray(schema.checkInPhotos.checkInId, checkInIds)));
  for (const r of rows) {
    const list = map.get(r.checkInId) ?? [];
    list.push({ id: r.id, pose: r.pose, url: photoUrl(r.id) });
    map.set(r.checkInId, list);
  }
  for (const list of map.values()) list.sort((a, b) => POSE_ORDER[a.pose] - POSE_ORDER[b.pose]);
  return map;
}

export async function listMembers(scope: SquadScope): Promise<Member[]> {
  const rows = await db()
    .select({
      userId: schema.squadMembers.userId,
      name: schema.users.name,
      avatarAt: schema.userAvatars.updatedAt,
      role: schema.squadMembers.role,
      joinedAt: schema.squadMembers.joinedAt,
    })
    .from(schema.squadMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.squadMembers.userId))
    .leftJoin(schema.userAvatars, eq(schema.userAvatars.userId, schema.squadMembers.userId))
    .where(eq(schema.squadMembers.squadId, scope.squadId))
    .orderBy(asc(schema.squadMembers.joinedAt));
  return rows.map(({ avatarAt, ...m }) => ({ ...m, avatar: avatarUrl(m.userId, avatarAt) }));
}

export async function isMember(scope: SquadScope, userId: string): Promise<boolean> {
  const row = await db().query.squadMembers.findFirst({
    where: and(eq(schema.squadMembers.squadId, scope.squadId), eq(schema.squadMembers.userId, userId)),
  });
  return Boolean(row);
}

/** Your own check-in for a week, submitted or still a draft. */
export async function myCheckIn(scope: SquadScope, weekOf: string): Promise<CheckInView | null> {
  const row = await db().query.checkIns.findFirst({
    where: and(
      eq(schema.checkIns.squadId, scope.squadId),
      eq(schema.checkIns.userId, scope.userId),
      eq(schema.checkIns.weekOf, weekOf),
    ),
  });
  if (!row) return null;
  const photos = await photosFor(scope, [row.id]);
  return toView(row, photos.get(row.id) ?? []);
}

/**
 * A member's history in this squad, oldest first. Other people's drafts are never returned:
 * a check-in reaches the squad only once its owner submits it.
 */
export async function memberTimeline(scope: SquadScope, memberId: string): Promise<CheckInView[]> {
  const rows = await db()
    .select()
    .from(schema.checkIns)
    .where(
      and(
        eq(schema.checkIns.squadId, scope.squadId),
        eq(schema.checkIns.userId, memberId),
        memberId === scope.userId ? undefined : isNotNull(schema.checkIns.submittedAt),
      ),
    )
    .orderBy(asc(schema.checkIns.weekOf));
  const photos = await photosFor(scope, rows.map((r) => r.id));
  return rows.map((r) => toView(r, photos.get(r.id) ?? []));
}

export type FeedItem = CheckInView & {
  name: string;
  avatar: string | null;
  reactions: { emoji: string; count: number; mine: boolean }[];
  previousWeightKg: number | null;
};

/** Submitted check-ins for one week in this squad, with reactions. */
export async function weekFeed(scope: SquadScope, weekOf: string): Promise<FeedItem[]> {
  const rows = await db()
    .select({ checkIn: schema.checkIns, name: schema.users.name, avatarAt: schema.userAvatars.updatedAt })
    .from(schema.checkIns)
    .innerJoin(schema.users, eq(schema.users.id, schema.checkIns.userId))
    .leftJoin(schema.userAvatars, eq(schema.userAvatars.userId, schema.checkIns.userId))
    .where(
      and(
        eq(schema.checkIns.squadId, scope.squadId),
        eq(schema.checkIns.weekOf, weekOf),
        isNotNull(schema.checkIns.submittedAt),
      ),
    )
    .orderBy(desc(schema.checkIns.submittedAt));
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.checkIn.id);
  const [photos, reactionRows, previous] = await Promise.all([
    photosFor(scope, ids),
    db()
      .select()
      .from(schema.reactions)
      .where(and(eq(schema.reactions.squadId, scope.squadId), inArray(schema.reactions.checkInId, ids))),
    db()
      .select({ userId: schema.checkIns.userId, weightKg: schema.checkIns.weightKg })
      .from(schema.checkIns)
      .where(
        and(
          eq(schema.checkIns.squadId, scope.squadId),
          eq(schema.checkIns.weekOf, addDays(weekOf, -7)),
          isNotNull(schema.checkIns.submittedAt),
        ),
      ),
  ]);

  const prevWeight = new Map(previous.map((p) => [p.userId, p.weightKg]));
  return rows.map(({ checkIn, name, avatarAt }) => {
    const mine = reactionRows.filter((r) => r.checkInId === checkIn.id);
    const reactions = REACTIONS.map((emoji) => ({
      emoji,
      count: mine.filter((r) => r.emoji === emoji).length,
      mine: mine.some((r) => r.emoji === emoji && r.userId === scope.userId),
    }));
    return {
      ...toView(checkIn, photos.get(checkIn.id) ?? []),
      name,
      avatar: avatarUrl(checkIn.userId, avatarAt),
      reactions,
      previousWeightKg: prevWeight.get(checkIn.userId) ?? null,
    };
  });
}

export const REACTIONS = ["🔥", "💪", "👏"] as const;

/** Which members have submitted for a week — drives the tick badges on avatars. */
export async function submittedUserIds(scope: SquadScope, weekOf: string): Promise<Set<string>> {
  const rows = await db()
    .select({ userId: schema.checkIns.userId })
    .from(schema.checkIns)
    .where(
      and(
        eq(schema.checkIns.squadId, scope.squadId),
        eq(schema.checkIns.weekOf, weekOf),
        isNotNull(schema.checkIns.submittedAt),
      ),
    );
  return new Set(rows.map((r) => r.userId));
}

export type MemberProgress = {
  count: number;
  lastWeekOf: string | null;
  latestKg: number | null;
  firstKg: number | null;
};

/**
 * One line per member for Home: how many weeks they have checked in here, the
 * latest one, and their first and latest logged weight. Submitted check-ins only.
 */
export async function squadProgress(scope: SquadScope): Promise<Map<string, MemberProgress>> {
  const rows = await db()
    .select({ userId: schema.checkIns.userId, weekOf: schema.checkIns.weekOf, weightKg: schema.checkIns.weightKg })
    .from(schema.checkIns)
    .where(and(eq(schema.checkIns.squadId, scope.squadId), isNotNull(schema.checkIns.submittedAt)))
    .orderBy(asc(schema.checkIns.weekOf));
  const map = new Map<string, MemberProgress>();
  for (const r of rows) {
    const p = map.get(r.userId) ?? { count: 0, lastWeekOf: null, latestKg: null, firstKg: null };
    p.count++;
    p.lastWeekOf = r.weekOf;
    if (r.weightKg != null) {
      p.firstKg ??= r.weightKg;
      p.latestKg = r.weightKg;
    }
    map.set(r.userId, p);
  }
  return map;
}

/** Squads the user can also share this week's check-in to (every squad except this one). */
export async function otherSquadsWithStatus(
  userId: string,
  excludeSquadId: string,
  weekOf: string,
): Promise<{ id: string; name: string; alreadyShared: boolean }[]> {
  const rows = await db()
    .select({ id: schema.squads.id, name: schema.squads.name, checkInId: schema.checkIns.id })
    .from(schema.squadMembers)
    .innerJoin(schema.squads, eq(schema.squads.id, schema.squadMembers.squadId))
    .leftJoin(
      schema.checkIns,
      and(
        eq(schema.checkIns.squadId, schema.squadMembers.squadId),
        eq(schema.checkIns.userId, userId),
        eq(schema.checkIns.weekOf, weekOf),
        isNotNull(schema.checkIns.submittedAt),
      ),
    )
    .where(eq(schema.squadMembers.userId, userId))
    .orderBy(asc(schema.squadMembers.joinedAt));
  return rows
    .filter((r) => r.id !== excludeSquadId)
    .map((r) => ({ id: r.id, name: r.name, alreadyShared: Boolean(r.checkInId) }));
}

function toView(row: typeof schema.checkIns.$inferSelect, photos: PhotoView[]): CheckInView {
  return {
    id: row.id,
    userId: row.userId,
    weekOf: row.weekOf,
    weightKg: row.weightKg,
    notes: row.notes,
    submitted: Boolean(row.submittedAt),
    photos,
  };
}

/**
 * For the photo route, which only has an id. The inner join on the viewer's own membership
 * row is the access check: no membership in the photo's squad, no row.
 */
export async function photoForViewer(photoId: string, viewerId: string): Promise<{ key: string } | null> {
  const [row] = await db()
    .select({ key: schema.checkInPhotos.r2Key })
    .from(schema.checkInPhotos)
    .innerJoin(schema.checkIns, eq(schema.checkIns.id, schema.checkInPhotos.checkInId))
    .innerJoin(
      schema.squadMembers,
      and(eq(schema.squadMembers.squadId, schema.checkInPhotos.squadId), eq(schema.squadMembers.userId, viewerId)),
    )
    .where(
      and(
        eq(schema.checkInPhotos.id, photoId),
        or(isNotNull(schema.checkIns.submittedAt), eq(schema.checkInPhotos.userId, viewerId)),
      ),
    )
    .limit(1);
  return row ?? null;
}
