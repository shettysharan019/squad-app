import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/auth.config";

// Built from the database-free config: this runs on every matched request and only needs
// to know whether the JWT cookie is valid. Real authorisation happens in each page, action
// and route through `src/lib/squads/access.ts`.
const { auth } = NextAuth(authConfig);

/** Reachable signed out: the onboarding screen, invite links, sign-out and the cron endpoints. */
const PUBLIC_PREFIXES = ["/join/", "/api/auth", "/api/session/", "/api/cron/"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  if (pathname === "/" || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return;
  if (req.auth) return;

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  const url = new URL("/", req.nextUrl.origin);
  url.searchParams.set("callbackUrl", pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
});

export const config = {
  // Everything except static assets, the service worker, the manifest and image files — the
  // logo and icons must load on the signed-out onboarding screen.
  matcher: ["/((?!_next/static|_next/image|sw.js|manifest.webmanifest|icons/|.*\\.(?:svg|png|ico)$).*)"],
};
