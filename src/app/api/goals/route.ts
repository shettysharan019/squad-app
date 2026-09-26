import { NextResponse } from "next/server";
import { currentUser, scopeFor } from "@/lib/squads/access";
import { MAX_PHOTO_BYTES, sniffImageType } from "@/lib/storage/image";
import { goalKey } from "@/lib/storage/keys";
import { putObject } from "@/lib/storage/r2";
import { MAX_CAPTION } from "@/lib/goals/queries";
import { removeGoal, setGoalCaption, setGoalPhoto } from "@/lib/goals/write";

/**
 * Set your goal in one squad: a new photo (optional once you have one) and a caption. Like a
 * check-in photo it goes through the server, so the key is always chosen here, inside your own
 * `squads/<squad>/<you>/` prefix.
 */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const squadId = String(form?.get("squadId") ?? "");
  const caption = String(form?.get("caption") ?? "").trim() || null;
  const file = form?.get("file");

  if (caption && caption.length > MAX_CAPTION) {
    return NextResponse.json({ error: `Keep the caption under ${MAX_CAPTION} characters.` }, { status: 400 });
  }
  const scope = await scopeFor(user.id, squadId);
  if (!scope) return NextResponse.json({ error: "You're not part of that squad." }, { status: 404 });

  if (!(file instanceof File)) {
    if (await setGoalCaption(scope, caption)) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: "Pick a photo for your goal first." }, { status: 400 });
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: "That photo is too large. Try a different one." }, { status: 413 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) return NextResponse.json({ error: "That file isn't a photo we can read." }, { status: 415 });

  const key = goalKey(scope.squadId, scope.userId, type);
  await putObject(key, bytes, type);
  await setGoalPhoto(scope, key, type, bytes.length, caption);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const scope = await scopeFor(user.id, new URL(req.url).searchParams.get("squadId") ?? "");
  if (!scope) return NextResponse.json({ error: "You're not part of that squad." }, { status: 404 });
  await removeGoal(scope);
  return NextResponse.json({ ok: true });
}
