import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs before every page request (Next 16 calls this "proxy"; it used to be "middleware").
 *
 * 1. Gives each browser a stable device id (dw_device, 1 year) and a visit id (dw_sid,
 *    30 minutes, renewed while browsing). The Java API uses them for "devices registered"
 *    and to group clicks into visits for the AI.
 * 2. An OPTIMISTIC check: no login cookie on a private page → straight to the login page.
 *    The real check (is the token valid? is this an admin?) happens on the server in each page.
 */

const PRIVATE = ["/account", "/bag", "/checkout", "/orders", "/wishlist"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (PRIVATE.some((p) => pathname === p || pathname.startsWith(`${p}/`)) && !request.cookies.has("dw_token")) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  if (pathname.startsWith("/admin") && pathname !== "/admin/login" && !request.cookies.has("dw_admin")) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  // Make the ids visible to this request's server code too, then send them to the browser.
  const device = request.cookies.get("dw_device")?.value ?? randomId(16);
  const sid = request.cookies.get("dw_sid")?.value ?? `web-${randomId(10)}`;
  request.cookies.set("dw_device", device);
  request.cookies.set("dw_sid", sid);

  const response = NextResponse.next({ request });
  const base = { httpOnly: true, sameSite: "lax" as const, path: "/", secure: request.nextUrl.protocol === "https:" };
  response.cookies.set("dw_device", device, { ...base, maxAge: 60 * 60 * 24 * 365 });
  response.cookies.set("dw_sid", sid, { ...base, maxAge: 60 * 30 });
  return response;
}

function randomId(bytes: number) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export const config = {
  // Every page, but not Next's own files, images or the favicon
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
