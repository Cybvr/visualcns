import { NextResponse, type NextRequest } from "next/server"

/** Must match the cookie set in app/api/auth/session/route.ts. */
const SESSION_COOKIE = "vcns_session"

/** Private areas: a signed-out visitor is sent to sign in before any page renders. */
function isPrivatePath(pathname: string) {
  if (pathname.startsWith("/dashboard")) return true
  if (pathname.startsWith("/admin")) {
    // Task detail pages stay open to signed-out viewers (they get a sign-in gate inline).
    if (/^\/admin\/tasks\/[^/]+$/.test(pathname)) return false
    return true
  }
  return false
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Gate private routes on the server so the login screen never flashes:
  // no session cookie means redirect to sign in before the page is sent.
  if (isPrivatePath(pathname) && !request.cookies.get(SESSION_COOKIE)) {
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("next", pathname + request.nextUrl.search)
    return NextResponse.redirect(loginUrl)
  }

  const forwarded = new Headers(request.headers)
  const host = (request.headers.get("host") || "").split(":")[0].toLowerCase()
  const root = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "visualcns.com").toLowerCase()
  const subdomain = host.endsWith(`.${root}`) ? host.slice(0, -(root.length + 1)) : ""
  if (subdomain && subdomain !== "www") forwarded.set("x-agency-subdomain", subdomain)
  // Server layouts use these stable request headers to build route-specific
  // Open Graph metadata for crawlers that never execute client-side code.
  forwarded.set("x-visualcns-pathname", request.nextUrl.pathname)
  forwarded.set("x-visualcns-search", request.nextUrl.searchParams.toString())
  return NextResponse.next({ request: { headers: forwarded } })
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] }
