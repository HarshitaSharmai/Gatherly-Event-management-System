// Convenience redirect layer: sends signed-out visitors to /login before the page renders.
// NOT the security boundary — every route handler and server page re-checks the session
// and ownership via lib/auth.ts (requireOrg / requireAdmin / getOwnedEvent).
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/lib/jwt";

export async function middleware(req: NextRequest) {
  const session = await verifyToken(req.cookies.get(SESSION_COOKIE)?.value);
  const { pathname } = req.nextUrl;

  if (!session) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (pathname.startsWith("/admin") && session.role !== "ADMIN") return NextResponse.redirect(new URL("/dashboard", req.url));
  if (pathname.startsWith("/dashboard") && session.role === "ADMIN") return NextResponse.redirect(new URL("/admin", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/admin/:path*"] };
