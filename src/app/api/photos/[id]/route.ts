import { NextResponse } from "next/server";
import { currentUser, isUuid } from "@/lib/squads/access";
import { photoForViewer } from "@/lib/checkins/queries";
import { signedGetUrl } from "@/lib/storage/r2";

/**
 * The only door to a photo. It answers 404 — never 403 — unless the viewer is a member of
 * the photo's squad and the check-in is submitted (or the viewer took the photo), so a photo
 * id from another squad is indistinguishable from one that does not exist.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/photos/[id]">) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  if (!isUuid(id)) return new NextResponse(null, { status: 404 });

  const photo = await photoForViewer(id, user.id);
  if (!photo) return new NextResponse(null, { status: 404 });

  const url = await signedGetUrl(photo.key);
  return NextResponse.redirect(url, {
    status: 302,
    headers: { "Cache-Control": "private, max-age=1800" },
  });
}
