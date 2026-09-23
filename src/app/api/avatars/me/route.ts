import { NextResponse } from "next/server";
import { currentUser } from "@/lib/squads/access";
import { sniffImageType } from "@/lib/storage/image";
import { MAX_AVATAR_BYTES, avatarUrl, removeAvatar, setAvatar } from "@/lib/avatars/queries";

/** Set your own profile picture. The phone shrinks it first (`compressAvatar`); the server re-checks. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Pick a photo." }, { status: 400 });
  if (file.size > MAX_AVATAR_BYTES) {
    return NextResponse.json({ error: "That photo is too large. Try a different one." }, { status: 413 });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) return NextResponse.json({ error: "That file isn't a photo we can read." }, { status: 415 });

  const updatedAt = await setAvatar(user.id, bytes, type);
  return NextResponse.json({ url: avatarUrl(user.id, updatedAt) });
}

export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  await removeAvatar(user.id);
  return NextResponse.json({ ok: true });
}
