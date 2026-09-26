import {
  customType,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  date,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Squad isolation is enforced by the schema, not only by the queries.
 *
 * Every squad-owned row carries `squad_id`, and the composite foreign keys below make it
 * impossible for a row to point across squads:
 *
 *   check_ins (squad_id, user_id)      → squad_members  (a check-in exists only for a member)
 *   check_in_photos (check_in_id, squad_id) → check_ins (a photo is in its check-in's squad)
 *   reactions (check_in_id, squad_id)  → check_ins      (a reaction is in its check-in's squad)
 *   reactions (squad_id, user_id)      → squad_members  (only members react)
 *   goals (squad_id, user_id)          → squad_members  (a goal exists only for a member)
 *
 * Removing a membership therefore cascades away that person's check-ins, photos, reactions
 * and goal in that squad and nowhere else. R2 objects are deleted by the app before the
 * membership row goes — see `src/lib/squads/actions.ts`.
 */

export const memberRole = pgEnum("member_role", ["owner", "member"]);
export const photoPose = pgEnum("photo_pose", ["front", "side", "back"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  googleSub: text("google_sub").notNull().unique(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  image: text("image"),
  /**
   * Stamped into the session at sign-in. "Sign out everywhere" bumps it, and every request
   * compares the two (`currentUser`), so every existing session stops working at once.
   */
  sessionEpoch: integer("session_epoch").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/**
 * A profile picture, stored in Postgres rather than R2: it belongs to the person, not to a
 * squad, so it has no `squads/<squadId>/…` home, and at ~20 KB it is cheaper to keep here than
 * to copy into every squad. Served only through `/api/avatars/<userId>`.
 */
export const userAvatars = pgTable("user_avatars", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  bytes: bytea("bytes").notNull(),
  contentType: text("content_type").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const squads = pgTable("squads", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const squadMembers = pgTable(
  "squad_members",
  {
    squadId: uuid("squad_id")
      .notNull()
      .references(() => squads.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: memberRole("role").notNull().default("member"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.squadId, t.userId] }), index("squad_members_user_idx").on(t.userId)],
);

/**
 * Someone holding the invite code who has asked to join. It grants nothing: no membership row,
 * so no `SquadScope` and no squad data. Only the squad's owner can turn it into a membership.
 * Deliberately not tied to `squad_members` — the person asking is not a member yet.
 */
export const joinRequests = pgTable(
  "join_requests",
  {
    squadId: uuid("squad_id")
      .notNull()
      .references(() => squads.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.squadId, t.userId] }), index("join_requests_user_idx").on(t.userId)],
);

export const checkIns = pgTable(
  "check_ins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    squadId: uuid("squad_id").notNull(),
    userId: uuid("user_id").notNull(),
    /** The Sunday that ends the week — see `src/lib/dates.ts`. */
    weekOf: date("week_of", { mode: "string" }).notNull(),
    weightKg: real("weight_kg"),
    notes: text("notes"),
    /** Null while photos are still being added. Only submitted check-ins reach the squad. */
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("check_ins_member_week_uq").on(t.squadId, t.userId, t.weekOf),
    unique("check_ins_id_squad_uq").on(t.id, t.squadId),
    index("check_ins_squad_week_idx").on(t.squadId, t.weekOf),
    foreignKey({
      name: "check_ins_member_fk",
      columns: [t.squadId, t.userId],
      foreignColumns: [squadMembers.squadId, squadMembers.userId],
    }).onDelete("cascade"),
  ],
);

export const checkInPhotos = pgTable(
  "check_in_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    checkInId: uuid("check_in_id").notNull(),
    squadId: uuid("squad_id").notNull(),
    userId: uuid("user_id").notNull(),
    pose: photoPose("pose").notNull(),
    r2Key: text("r2_key").notNull().unique(),
    contentType: text("content_type").notNull(),
    bytes: integer("bytes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("check_in_photos_pose_uq").on(t.checkInId, t.pose),
    foreignKey({
      name: "check_in_photos_check_in_fk",
      columns: [t.checkInId, t.squadId],
      foreignColumns: [checkIns.id, checkIns.squadId],
    }).onDelete("cascade"),
  ],
);

export const reactions = pgTable(
  "reactions",
  {
    checkInId: uuid("check_in_id").notNull(),
    squadId: uuid("squad_id").notNull(),
    userId: uuid("user_id").notNull(),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.checkInId, t.userId, t.emoji] }),
    foreignKey({
      name: "reactions_check_in_fk",
      columns: [t.checkInId, t.squadId],
      foreignColumns: [checkIns.id, checkIns.squadId],
    }).onDelete("cascade"),
    foreignKey({
      name: "reactions_member_fk",
      columns: [t.squadId, t.userId],
      foreignColumns: [squadMembers.squadId, squadMembers.userId],
    }).onDelete("cascade"),
  ],
);

/**
 * The picture a member is working toward — a physique they want, or an old photo of
 * themselves — with an optional caption. One per member per squad, visible to that squad
 * only, like a check-in. The id changes whenever the photo does, so a cached
 * `/api/photos/<id>` redirect never shows the old picture.
 */
export const goals = pgTable(
  "goals",
  {
    id: uuid("id").notNull().unique().defaultRandom(),
    squadId: uuid("squad_id").notNull(),
    userId: uuid("user_id").notNull(),
    r2Key: text("r2_key").notNull().unique(),
    contentType: text("content_type").notNull(),
    bytes: integer("bytes").notNull(),
    caption: text("caption"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.squadId, t.userId] }),
    foreignKey({
      name: "goals_member_fk",
      columns: [t.squadId, t.userId],
      foreignColumns: [squadMembers.squadId, squadMembers.userId],
    }).onDelete("cascade"),
  ],
);

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("push_subscriptions_user_idx").on(t.userId)],
);

export type User = typeof users.$inferSelect;
export type Squad = typeof squads.$inferSelect;
export type CheckIn = typeof checkIns.$inferSelect;
export type CheckInPhoto = typeof checkInPhotos.$inferSelect;
export type Pose = (typeof photoPose.enumValues)[number];
export const POSES = photoPose.enumValues;
