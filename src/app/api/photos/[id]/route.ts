import { NextResponse } from "next/server";
import { currentUser, isUuid } from "@/lib/squads/access";
import { photoForViewer } from "@/lib/checkins/queries";
import { goalPhotoForViewer } from "@/lib/goals/queries";
import { PHOTO_REDIRECT_MAX_AGE, signedGetUrl } from "@/lib/storage/r2";

/**
 * The only door to a photo — check-in photos and goal photos alike. It answers 404 — never
 * 403 — unless the viewer is a member of the photo's squad and, for a check-in, it is
 * submitted (or the viewer took the photo), so a photo id from another squad is
 * indistinguishable from one that does not exist.
 *
 * Then it redirects to a signed R2 URL rather than passing the bytes through, so photos never
 * count against Vercel's bandwidth (R2 egress is free). The URL dies within 10 minutes, so a
 * copied link is useless soon after — see `signedGetUrl`.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/photos/[id]">) {
  const { id } = await ctx.params;
  const user = await currentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  if (!isUuid(id)) return new NextResponse(null, { status: 404 });

  const photo = (await photoForViewer(id, user.id)) ?? (await goalPhotoForViewer(id, user.id));
  if (!photo) return new NextResponse(null, { status: 404 });

  const url = await signedGetUrl(photo.key);
  return NextResponse.redirect(url, {
    status: 302,
    headers: { "Cache-Control": `private, max-age=${PHOTO_REDIRECT_MAX_AGE}` },
  });
}
