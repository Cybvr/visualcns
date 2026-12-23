import { NextResponse, type NextRequest } from "next/server"

import { adminServices } from "@/lib/firebase-admin"
import { setPlatformSecret } from "@/lib/server/platform-secrets"
import { authorizeSocial, listOf, socialFailure, SocialRefused, text } from "@/lib/server/social-api"
import { zernio, zernioId, zernioKey } from "@/lib/server/zernio"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * A company's Meta Ads connection, through Zernio.
 * - GET ?companyId=                      whether it's set up, and the connected ad accounts
 * - POST { companyId, action: "connect", returnTo }   Meta's sign-in page (Facebook Login for Business)
 * - POST { companyId, action: "disconnect" }          removes the connection
 * - POST { action: "setup", apiKey }                  saves the Zernio key (superadmin only)
 */

type Org = Record<string, unknown>

async function isSuperadmin(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return false
  const { auth, db } = adminServices()
  const decoded = await auth.verifyIdToken(token).catch(() => null)
  if (!decoded) return false
  return (await db.collection("users").doc(decoded.uid).get()).get("role") === "superadmin"
}

/** The company's Meta Ads connection on its Zernio profile, if any. */
async function connection(org: Org) {
  const profileId = text(org.zernioProfileId)
  if (!profileId) return null
  const accounts = listOf(await zernio("/accounts", { query: { profileId, platform: "metaads" } }))
  const account = accounts.find((item) => text(item.platform) === "metaads" && item.isActive !== false) ?? null
  return account ? { id: zernioId(account), name: text(account.displayName) || text(account.username) || "Meta Ads" } : null
}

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
    const { org, role } = await authorizeSocial(request, companyId)
    const configured = Boolean(await zernioKey())
    const canSetUp = !configured && await isSuperadmin(request)
    if (!configured) return NextResponse.json({ configured, canSetUp, canManage: role === "manager", account: null, adAccounts: [] })
    const account = await connection(org)
    let adAccounts: string[] = []
    if (account) {
      const result = await zernio("/ads/accounts", { query: { accountId: account.id } }).catch(() => ({}))
      adAccounts = listOf(result).map((item) => text(item.name) || text(item.id)).filter(Boolean)
    }
    return NextResponse.json({ configured, canSetUp: false, canManage: role === "manager", account, adAccounts })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { companyId?: unknown; action?: unknown; returnTo?: unknown; apiKey?: unknown }
    const action = text(body.action)

    if (action === "setup") {
      if (!(await isSuperadmin(request))) throw new SocialRefused("Admin access required.")
      const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : ""
      if (!apiKey) return NextResponse.json({ error: "Paste your Zernio API key." }, { status: 400 })
      await setPlatformSecret("ZERNIO_API_KEY", apiKey)
      // A wrong key is caught now rather than at the first connect.
      try {
        await zernio("/profiles")
      } catch {
        await setPlatformSecret("ZERNIO_API_KEY", "")
        return NextResponse.json({ error: "Zernio didn't accept that key." }, { status: 400 })
      }
      return NextResponse.json({ ok: true })
    }

    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    const { db, org } = await authorizeSocial(request, companyId, { managerOnly: true })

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
      const account = await connection(org)
      if (account) await zernio(`/accounts/${encodeURIComponent(account.id)}`, { method: "DELETE" })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
