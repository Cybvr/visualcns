import { NextResponse, type NextRequest } from "next/server"

import { worksAt } from "@/lib/company-membership"
import { adminServices } from "@/lib/firebase-admin"
import { readWorkspaceState, saveWorkspaceConnection, WORKSPACE_STATE_COOKIE } from "@/lib/server/google-workspace"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams
  const state = readWorkspaceState(query.get("state") || "", request.cookies.get(WORKSPACE_STATE_COOKIE)?.value)
  const back = (result: string) => {
    const url = new URL(state?.returnTo || "/dashboard", request.nextUrl.origin)
    if (state) {
      url.searchParams.set("google", result)
      url.searchParams.set("service", state.service)
    }
    const response = NextResponse.redirect(url)
    response.cookies.set(WORKSPACE_STATE_COOKIE, "", { maxAge: 0, path: "/api/google/workspace" })
    return response
  }
  if (!state) return back("expired")
  const code = query.get("code")
  if (query.has("error") || !code) return back("cancelled")
  try {
    const { db } = adminServices()
    const [account, company] = await Promise.all([
      db.collection("users").doc(state.uid).get(),
      db.collection("organizations").doc(state.companyId).get(),
    ])
    const user = account.data()
    if (!company.exists || !user?.role || (user.role !== "superadmin" && !worksAt(user, state.companyId))) return back("error")
    await saveWorkspaceConnection(state, code, request.nextUrl.origin)
    return back("connected")
  } catch (error) {
    console.error("Google Workspace connection failed", error)
    return back("error")
  }
}
