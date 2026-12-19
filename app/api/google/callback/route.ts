import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { SITE_ORIGIN } from "@/lib/server/email-branding"
import { exchangeCode, googleUserEmail, readGoogleState, saveGoogleConnection } from "@/lib/server/google-marketing"
import { readWorkspaceState, saveWorkspaceConnection, workspaceCookieDomain, WORKSPACE_COOKIE_PATH, WORKSPACE_STATE_COOKIE } from "@/lib/server/google-workspace"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Where Google sends someone after they approve (or refuse). Saves the refresh
 * token for the company and service, then returns them to where they started.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const rawState = params.get("state") || ""
  const workspaceState = readWorkspaceState(rawState, request.cookies.get(WORKSPACE_STATE_COOKIE)?.value)
  if (workspaceState) {
    const back = (result: string) => {
      const url = new URL(workspaceState.returnTo)
      url.searchParams.set("google", result)
      url.searchParams.set("service", workspaceState.service)
      const response = NextResponse.redirect(url)
      response.cookies.set(WORKSPACE_STATE_COOKIE, "", {
        maxAge: 0, path: WORKSPACE_COOKIE_PATH, domain: workspaceCookieDomain(request.nextUrl.hostname),
      })
      return response
    }
    const code = params.get("code")
    if (params.has("error") || !code) return back("cancelled")
    try {
      await saveWorkspaceConnection(workspaceState, code)
      return back("connected")
    } catch (error) {
      console.error("Google Workspace connection failed", error)
      return back("error")
    }
  }
  const state = readGoogleState(rawState)
  const back = (result: string) => {
    const url = new URL(state?.returnTo || SITE_ORIGIN)
    url.searchParams.set("google", result)
    if (state) url.searchParams.set("service", state.service)
    return NextResponse.redirect(url)
  }
  if (!state) return back("expired")
  if (params.get("error") || !params.get("code")) return back("cancelled")

  try {
    // The connection belongs to the company that started it; the signed state carries that.
    const org = (await adminServices().db.collection("organizations").doc(state.companyId).get()).data()
    if (!org) return back("error")

    const { accessToken, refreshToken, scope } = await exchangeCode(params.get("code") as string)
    const email = accessToken ? await googleUserEmail(accessToken).catch(() => "") : ""
    await saveGoogleConnection(state.companyId, state.service, { email, refreshToken, scope, connectedBy: state.uid })
    return back("connected")
  } catch (error) {
    console.error("Google marketing callback failed", error)
    return back("error")
  }
}
