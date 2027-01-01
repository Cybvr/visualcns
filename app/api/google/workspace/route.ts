import { NextResponse, type NextRequest } from "next/server"

import { isGoogleWorkspaceService } from "@/lib/google-workspace"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"
import { disconnectWorkspace, workspaceAuthorization, workspaceConfigured, workspaceCookieDomain, workspaceStatus, WORKSPACE_COOKIE_PATH, WORKSPACE_STATE_COOKIE, WORKSPACE_STATE_SECONDS } from "@/lib/server/google-workspace"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

async function route(request: NextRequest) {
  try {
    const input = request.method === "GET" ? Object.fromEntries(request.nextUrl.searchParams) : await request.json()
    const companyId = typeof input.companyId === "string" ? input.companyId : ""
    const service: unknown = input.service
    if (!isGoogleWorkspaceService(service)) return NextResponse.json({ error: "Choose Google Drive or Google Calendar." }, { status: 400 })
    const { uid, org } = await authorizeSocial(request, companyId)
    if (request.method === "GET") return NextResponse.json(await workspaceStatus(companyId, uid, service))
    if (request.method === "DELETE") {
      await disconnectWorkspace(companyId, uid, service)
      return NextResponse.json({ ok: true })
    }
    if (!workspaceConfigured()) {
      return NextResponse.json({ error: "Google Workspace setup is incomplete on our side." }, { status: 503 })
    }
    const companyPath = `/dashboard/${encodeURIComponent(typeof org.slug === "string" && org.slug ? org.slug : companyId)}`
    const initialPath = typeof input.returnTo === "string" ? input.returnTo : ""
    const returnPath = service === "drive" && initialPath.endsWith("/marketing/library") ? "/marketing/library"
      : service === "calendar" && initialPath.endsWith("/plugins/calendar") ? "/settings/plugins/calendar" : "/settings/plugins"
    const returnTo = `${request.nextUrl.origin}${companyPath}${returnPath}`
    const { url, state } = workspaceAuthorization({ uid, companyId, service, returnTo })
    const response = NextResponse.json({ url })
    response.cookies.set(WORKSPACE_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      maxAge: WORKSPACE_STATE_SECONDS,
      path: WORKSPACE_COOKIE_PATH,
      domain: workspaceCookieDomain(request.nextUrl.hostname),
    })
    return response
  } catch (error) {
    const failure = socialFailure(error)
    return NextResponse.json(failure.status === 500 ? { error: "Couldn’t update the Google connection. Try again." } : failure.body, { status: failure.status })
  }
}

export { route as GET, route as POST, route as DELETE }
