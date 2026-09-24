import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/lib/db";

/**
 * The single gate between a request and squad data.
 *
 * `SquadScope` is branded: the only way to hold one is to come through `scopeFor`, which has
 * just confirmed the membership row exists. Every query and action that touches squad-owned
 * data takes a `SquadScope` rather than a bare squad id, so "forgot to check membership" is a
 * type error, not a leak.
 */
declare const verified: unique symbol;

export type SquadScope = {
  readonly squadId: string;
  readonly userId: string;
  readonly role: "owner" | "member";
  readonly [verified]: true;
};

export type AppUser = { id: string; name: string; email: string; image: string | null };

export class AccessError extends Error {
  constructor(message = "You're not part of that squad.") {
    super(message);
  }
}

export const ACTIVE_SQUAD_COOKIE = "squad_active";

/**
 * The signed-in user, or null. A valid cookie is not enough: the account must still exist
 * (it may have been deleted) and the session must be from the current epoch ("Sign out
 * everywhere" bumps it). Sessions from before epochs existed count as epoch 0.
 */
export const currentUser = cache(async (): Promise<AppUser | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const row = await db().query.users.findFirst({ where: eq(schema.users.id, id) });
  if (!row || row.sessionEpoch !== (session.user.epoch ?? 0)) return null;
  return { id: row.id, name: row.name, email: row.email, image: row.image };
});

export async function requireUser(): Promise<AppUser> {
  const user = await currentUser();
  if (!user) redirect("/");
  return user;
}

export async function scopeFor(userId: string, squadId: string): Promise<SquadScope | null> {
  if (!isUuid(squadId)) return null;
  const row = await db().query.squadMembers.findFirst({
    where: and(eq(schema.squadMembers.squadId, squadId), eq(schema.squadMembers.userId, userId)),
  });
  return row ? ({ squadId, userId, role: row.role } as SquadScope) : null;
}

/** For actions and route handlers: throws, so the caller answers with an error. */
export async function requireScope(userId: string, squadId: string): Promise<SquadScope> {
  const scope = await scopeFor(userId, squadId);
  if (!scope) throw new AccessError();
  return scope;
}

/** For pages: a squad you are not in does not exist. */
export async function scopeOrNotFound(userId: string, squadId: string): Promise<SquadScope> {
  const scope = await scopeFor(userId, squadId);
  if (!scope) notFound();
  return scope;
}

export type SquadSummary = { id: string; name: string; role: "owner" | "member" };

export const mySquads = cache(async (userId: string): Promise<SquadSummary[]> => {
  return db()
    .select({ id: schema.squads.id, name: schema.squads.name, role: schema.squadMembers.role })
    .from(schema.squadMembers)
    .innerJoin(schema.squads, eq(schema.squads.id, schema.squadMembers.squadId))
    .where(eq(schema.squadMembers.userId, userId))
    .orderBy(asc(schema.squadMembers.joinedAt));
});

export type AppContext = {
  user: AppUser;
  squads: SquadSummary[];
  active: SquadSummary;
  scope: SquadScope;
};

/**
 * The signed-in user, their squads, and the active one. The active squad is a cookie, but it
 * is only a preference: it is re-checked against membership on every request, and a stale or
 * forged value falls back to the first squad you are actually in.
 */
export const appContext = cache(async (): Promise<AppContext> => {
  const user = await requireUser();
  const squads = await mySquads(user.id);
  if (squads.length === 0) redirect("/welcome");

  const wanted = (await cookies()).get(ACTIVE_SQUAD_COOKIE)?.value;
  const active = squads.find((s) => s.id === wanted) ?? squads[0];
  return {
    user,
    squads,
    active,
    scope: { squadId: active.id, userId: user.id, role: active.role } as SquadScope,
  };
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}
