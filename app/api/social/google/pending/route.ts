import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { authorizeSocial, socialApi, socialFailure, text } from "@/lib/server/social-api"
import type { GoogleLocationChoice } from "@/lib/social"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * When a Google sign-in manages more than one Business Profile, the person picks one.
 * - GET ?companyId=&connection=                  the profiles to choose from
 * - POST { companyId, connection, locationId }   connects the chosen one to the company
 * A pending connection lasts 30 minutes on SocialAPI's side.
 */

function failure(error: unknown) {
  const { body, status } = socialFailure(error)
  return NextResponse.json(body, { status })
}

/** The pending connection, only when this company started it. */
async function pending(db: FirebaseFirestore.Firestore, connectionId: string, companyId: string) {
  if (!connectionId) return null
  const ref = db.collection("socialPending").doc(connectionId)
  const saved = (await ref.get()).data()
  return saved && saved.companyId === companyId ? { ref, saved } : null
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams
    const companyId = params.get("companyId")?.trim() || ""
    const connectionId = params.get("connection")?.trim() || ""
    const { db, agencyId } = await authorizeSocial(request, companyId)
    if (!(await pending(db, connectionId, companyId))) return NextResponse.json({ error: "That link expired. Please connect again." }, { status: 404 })
    const result = await socialApi(agencyId, `/accounts/pending/${encodeURIComponent(connectionId)}`)
    const profiles = Array.isArray(result.profiles) ? result.profiles : []
    const choices: GoogleLocationChoice[] = profiles.map((item) => {
      const profile = (item ?? {}) as Record<string, unknown>
      return { id: text(profile.platform_account_id), name: text(profile.display_name), description: text(profile.bio) }
    }).filter((choice) => choice.id)
    return NextResponse.json({ choices })
  } catch (error) {
    return failure(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { companyId?: unknown; connection?: unknown; locationId?: unknown }
    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    const connectionId = typeof body.connection === "string" ? body.connection.trim() : ""
    const locationId = typeof body.locationId === "string" ? body.locationId.trim() : ""
    const { db, agencyId, uid } = await authorizeSocial(request, companyId)
    const found = await pending(db, connectionId, companyId)
    if (!found) return NextResponse.json({ error: "That link expired. Please connect again." }, { status: 404 })
    if (!locationId) return NextResponse.json({ error: "Pick a business." }, { status: 400 })

    const result = await socialApi(agencyId, `/accounts/pending/${encodeURIComponent(connectionId)}/select`, { method: "POST", body: { platform_account_id: locationId } })
    const accountId = text(result.account_id)
    if (!accountId) return NextResponse.json({ error: "SocialAPI didn't connect that business." }, { status: 502 })
    await db.collection("socialAccounts").doc(accountId).set({
      companyId,
      agencyId,
      platform: text(result.platform) || "google",
      connectedBy: uid,
      connectedAt: FieldValue.serverTimestamp(),
    })
    await found.ref.delete()
    return NextResponse.json({ ok: true })
  } catch (error) {
    return failure(error)
  }
}
