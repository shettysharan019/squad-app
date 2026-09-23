import { NextResponse } from "next/server";
import { currentUser, isUuid } from "@/lib/squads/access";
import { avatarForViewer } from "@/lib/avatars/queries";

/**
 * A profile picture. 404 — never 403 — unless it is yours or you share a squad with its
 * owner. URLs carry `?v=<upload time>`, so a response can be cached for good.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/avatars/[userId]">) {
  const { userId } = await ctx.params;
  const user = await currentUser();
  if (!user) return new NextResponse(null, { status: 401 });
  if (!isUuid(userId)) return new NextResponse(null, { status: 404 });

  const avatar = await avatarForViewer(userId, user.id);
  if (!avatar) return new NextResponse(null, { status: 404 });

  return new NextResponse(new Uint8Array(avatar.bytes), {
    headers: {
      "Content-Type": avatar.contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
