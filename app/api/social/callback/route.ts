import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { readState } from "@/lib/server/social-api"
import { SITE_ORIGIN } from "@/lib/server/email-branding"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Where SocialAPI sends someone after they approve (or refuse) a connection.
 * Links the new account to the company, then returns them to where they started.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const state = readState(params.get("state") || "")
  const back = (result: string, reason = "") => {
    const url = new URL(state?.returnTo || SITE_ORIGIN)
    url.searchParams.set("social", result)
    if (reason) url.searchParams.set("social_reason", reason.slice(0, 300))
    return NextResponse.redirect(url)
  }
  if (!state) return back("expired")

  const accountId = params.get("account_id") || (params.get("account_ids") || "").split(",")[0] || ""
  const connectionId = params.get("connection_id") || ""
  const status = params.get("status")
  if (status === "selection_required" && connectionId) {
    // The Google sign-in manages more than one Business Profile. Remember who
    // started it, then let them pick one on the page they came from.
    const { db } = adminServices()
    await db.collection("socialPending").doc(connectionId).set({
      companyId: state.companyId,
      agencyId: state.agencyId,
      uid: state.uid,
      platform: params.get("platform") || "",
      createdAt: FieldValue.serverTimestamp(),
    })
    const url = new URL(state.returnTo || SITE_ORIGIN)
    url.searchParams.set("social", "choose")
    url.searchParams.set("connection", connectionId)
    return NextResponse.redirect(url)
  }
  if (status === "error") {
    // Say why: SocialAPI sends Google's or its own reason, and a sentence when it has one.
    const code = params.get("error") || ""
    console.warn("[social/callback] connect failed", { platform: params.get("platform"), code, description: params.get("error_description") })
    if (code === "access_denied") return back("cancelled")
    return back("error", params.get("error_description") || code)
  }
  if (status !== "success" || !accountId) return back("cancelled")

  const { db } = adminServices()
  const org = (await db.collection("organizations").doc(state.companyId).get()).data()
  if (!org || String(org.agencyId || "") !== state.agencyId) return back("error")
  await db.collection("socialAccounts").doc(accountId).set({
    companyId: state.companyId,
    agencyId: state.agencyId,
    platform: params.get("platform") || "",
    connectedBy: state.uid,
    connectedAt: FieldValue.serverTimestamp(),
  })
  return back("connected")
}
