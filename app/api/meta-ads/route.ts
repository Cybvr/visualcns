import { NextResponse, type NextRequest } from "next/server"

import { forgetResult, readSavedResult, saveResult } from "@/lib/server/saved-results"
import { authorizeSocial, listOf, socialFailure, text } from "@/lib/server/social-api"
import { companyAdAccount, metaAdsConnection, recentMetaAdsNumbers } from "@/lib/server/meta-ads"
import { zernio, zernioId, zernioKey } from "@/lib/server/zernio"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * A company's Meta Ads connection, through Zernio.
 * - GET ?companyId=                      whether it's set up, and the connected ad accounts
 * - GET ?companyId=&numbers=1             also recent results (30 days, or 90 when no ads ran in those); null when they couldn't be read
 *   They come from the last saved read; &refresh=1 reads them again.
 * - POST { companyId, action: "connect", returnTo }   Meta's sign-in page (Facebook Login for Business)
 * - POST { companyId, action: "disconnect" }          removes the connection
 */

type Org = Record<string, unknown>

const SAVED = "meta-ads"

/** Makes the company's Zernio profile once, keyed by the company id, and remembers it. */
async function ensureProfile(db: FirebaseFirestore.Firestore, companyId: string, org: Org) {
  const saved = text(org.zernioProfileId)
  if (saved) return saved
  let profileId = ""
  try {
    const created = await zernio<{ profile?: Record<string, unknown> }>("/profiles", { method: "POST", body: { name: `${text(org.name) || "Company"} (${companyId.slice(0, 6)})`, externalId: companyId } })
    profileId = zernioId(created.profile)
  } catch (error) {
    const details = (error as { details?: Record<string, unknown> }).details
    profileId = text(details?.existingProfileId)
    if (!profileId) {
      const found = listOf(await zernio("/profiles", { query: { externalId: companyId } }))
      profileId = zernioId(found[0])
    }
    if (!profileId) throw error
  }
  await db.collection("organizations").doc(companyId).set({ zernioProfileId: profileId }, { merge: true })
  return profileId
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { db, org, role } = await authorizeSocial(request, companyId)
    const canManage = role === "manager"
    const wantsNumbers = request.nextUrl.searchParams.get("numbers") === "1"
    if (wantsNumbers && request.nextUrl.searchParams.get("refresh") !== "1") {
      const saved = await readSavedResult<Record<string, unknown>>(db, companyId, SAVED, text(org.zernioProfileId))
      // Results saved before `brand` could be another ad account's, so they are read again.
      if (saved && typeof saved.result.brand === "string") return NextResponse.json({ ...saved.result, canManage, updatedAt: saved.updatedAt })
    }
    const configured = Boolean(await zernioKey())
    if (!configured) return NextResponse.json({ configured, canManage, account: null, adAccounts: [] })
    const account = await metaAdsConnection(org)
    let adAccounts: string[] = []
    if (account) {
      const result = await zernio("/ads/accounts", { query: { accountId: account.id } }).catch(() => ({}))
      adAccounts = listOf(result).map((item) => text(item.name) || text(item.id)).filter(Boolean)
    }
    let brand = ""
    const readNumbers = async () => {
      const adAccount = await companyAdAccount(account!.id, text(org.name))
      if (!adAccount) throw new Error("No ad account on this connection.")
      brand = adAccount.brand
      return recentMetaAdsNumbers(account!.id, adAccount.id)
    }
    const numbers = account && wantsNumbers
      ? await readNumbers().catch((error) => { console.error("Meta Ads results could not be read", error); return null })
      : null
    const result = { configured, account, adAccounts, brand, numbers }
    const updatedAt = numbers ? await saveResult(db, companyId, SAVED, text(org.zernioProfileId), result) : Date.now()
    return NextResponse.json({ ...result, canManage, updatedAt })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { companyId?: unknown; action?: unknown; returnTo?: unknown }
    const action = text(body.action)

    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    const { db, org } = await authorizeSocial(request, companyId, { managerOnly: true })

    // The ad accounts may be about to change, so the saved results no longer count.
    if (action === "connect" || action === "disconnect") await forgetResult(db, companyId, SAVED)

    if (action === "connect") {
      const profileId = await ensureProfile(db, companyId, org)
      const path = typeof body.returnTo === "string" && body.returnTo.startsWith("/") && !body.returnTo.startsWith("//") ? body.returnTo.split(/[?#]/)[0].slice(0, 200) : "/"
      const result = await zernio("/connect/facebook/ads", {
        query: { profileId, loginMode: "business", redirect_url: `${request.nextUrl.origin}${path}?metaads=1` },
      })
      if (result.alreadyConnected) return NextResponse.json({ alreadyConnected: true })
      const url = text(result.authUrl)
      if (!url) return NextResponse.json({ error: "Zernio didn't return a sign-in link." }, { status: 502 })
      return NextResponse.json({ url })
    }

    if (action === "disconnect") {
      const account = await metaAdsConnection(org)
      if (account) await zernio(`/accounts/${encodeURIComponent(account.id)}`, { method: "DELETE" })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
