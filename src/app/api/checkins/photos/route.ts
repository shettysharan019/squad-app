import { NextResponse } from "next/server";
import { currentUser, scopeFor } from "@/lib/squads/access";
import { POSES, type Pose } from "@/lib/db/schema";
import { isEditableWeek, todayIST } from "@/lib/dates";
import { MAX_PHOTO_BYTES, sniffImageType } from "@/lib/storage/image";
import { photoKey } from "@/lib/storage/keys";
import { putObject } from "@/lib/storage/r2";
import { setPhoto, upsertDraft } from "@/lib/checkins/write";
import { photoUrl } from "@/lib/checkins/queries";

/**
 * Upload one pose of your own check-in. Photos go through the server rather than a presigned
 * PUT so the bucket needs no CORS rule and the key is always chosen here, inside your own
 * `squads/<squad>/<you>/` prefix.
 */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const squadId = String(form?.get("squadId") ?? "");
  const weekOf = String(form?.get("weekOf") ?? "");
  const pose = String(form?.get("pose") ?? "") as Pose;
  const file = form?.get("file");

  if (!POSES.includes(pose) || !(file instanceof File)) {
    return NextResponse.json({ error: "Pick a photo for front, side or back." }, { status: 400 });
  }
  if (!isEditableWeek(weekOf, todayIST())) {
    return NextResponse.json({ error: "That week can't be edited any more." }, { status: 400 });
  }
  const scope = await scopeFor(user.id, squadId);
  if (!scope) return NextResponse.json({ error: "You're not part of that squad." }, { status: 404 });

  if (file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: "That photo is too large. Try a different one." }, { status: 413 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) return NextResponse.json({ error: "That file isn't a photo we can read." }, { status: 415 });

  const checkInId = await upsertDraft(scope, weekOf);
  const key = photoKey(scope.squadId, scope.userId, weekOf, pose, type);
  await putObject(key, bytes, type);
  const photoId = await setPhoto(scope, checkInId, pose, key, type, bytes.length);

  return NextResponse.json({ photoId, url: photoUrl(photoId) });
}
