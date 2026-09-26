import { customAlphabet } from "nanoid";
import type { Pose } from "@/lib/db/schema";

/**
 * R2 object keys mirror squad isolation:
 *
 *   squads/<squadId>/<userId>/<weekOf>/<pose>-<random>.<ext>
 *
 * so deleting a squad is one prefix delete, and removing someone from a squad deletes only
 * `squads/<squadId>/<userId>/` — their photos in every other squad are untouched. A photo
 * shared to two squads is two objects under two prefixes, never one shared object.
 */
const random = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 12);

export const EXT_BY_TYPE: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

export function squadPrefix(squadId: string): string {
  return `squads/${squadId}/`;
}

export function memberPrefix(squadId: string, userId: string): string {
  return `${squadPrefix(squadId)}${userId}/`;
}

export function photoKey(squadId: string, userId: string, weekOf: string, pose: Pose, contentType: string): string {
  const ext = EXT_BY_TYPE[contentType];
  if (!ext) throw new Error(`Unsupported image type ${contentType}`);
  return `${memberPrefix(squadId, userId)}${weekOf}/${pose}-${random()}.${ext}`;
}

/** A goal photo: `squads/<squadId>/<userId>/goal/goal-<random>.<ext>`, so leaving the squad takes it too. */
export function goalKey(squadId: string, userId: string, contentType: string): string {
  const ext = EXT_BY_TYPE[contentType];
  if (!ext) throw new Error(`Unsupported image type ${contentType}`);
  return `${memberPrefix(squadId, userId)}goal/goal-${random()}.${ext}`;
}

/** Defence in depth: a key is only ever read or copied inside the prefix it belongs to. */
export function keyBelongsTo(key: string, squadId: string, userId: string): boolean {
  return key.startsWith(memberPrefix(squadId, userId)) && !key.includes("..");
}
