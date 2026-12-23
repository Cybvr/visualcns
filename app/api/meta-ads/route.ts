import { NextResponse, type NextRequest } from "next/server"

import { authorizeSocial, listOf, socialFailure, text } from "@/lib/server/social-api"
import { zernio, zernioId, zernioKey } from "@/lib/server/zernio"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * A company's Meta Ads connection, through Zernio.
 * - GET ?companyId=                      whether it's set up, and the connected ad accounts
 * - GET ?companyId=&numbers=1             also the last 30 days of results: spend, impressions, clicks, conversions
 * - POST { companyId, action: "connect", returnTo }   Meta's sign-in page (Facebook Login for Business)
 * - POST { companyId, action: "disconnect" }          removes the connection
 */

type Org = Record<string, unknown>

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

/** Zernio lists come back under one key or another; the first array found is the list. */
function rowsOf(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value as Record<string, unknown>[]
  if (value && typeof value === "object") for (const item of Object.values(value)) if (Array.isArray(item)) return item as Record<string, unknown>[]
  return []
}

const count = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0

/**
 * The last 30 days from Zernio's synced daily rows, added up in the account's main currency.
 * Reach isn't added, since it only de-duplicates within a day.
 */
async function last30Days(accountId: string) {
  const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10)
  const result = await zernio("/ads/timeline", { query: { accountId, fromDate: day(29), toDate: day(0) } }).catch(() => null)
  const rows = rowsOf(result)
  if (!rows.length) return { currency: "", spend: 0, impressions: 0, clicks: 0, conversions: 0, days: 0 }
  // A day can have one row per currency; keep the one most rows use.
  const currencies = rows.map((row) => text(row.currency)).filter(Boolean)
  const currency = currencies.sort((a, b) => currencies.filter((c) => c === b).length - currencies.filter((c) => c === a).length)[0] || ""
  const kept = currency ? rows.filter((row) => text(row.currency) === currency) : rows
  const total = (key: string) => kept.reduce((sum, row) => sum + count(row[key] ?? (row.metrics as Record<string, unknown> | undefined)?.[key]), 0)
  return { currency, spend: total("spend"), impressions: total("impressions"), clicks: total("clicks"), conversions: total("conversions"), days: kept.length }
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { org, role } = await authorizeSocial(request, companyId)
    const configured = Boolean(await zernioKey())
    if (!configured) return NextResponse.json({ configured, canManage: role === "manager", account: null, adAccounts: [] })
    const account = await connection(org)
    let adAccounts: string[] = []
    if (account) {
      const result = await zernio("/ads/accounts", { query: { accountId: account.id } }).catch(() => ({}))
      adAccounts = listOf(result).map((item) => text(item.name) || text(item.id)).filter(Boolean)
    }
    const numbers = account && request.nextUrl.searchParams.get("numbers") === "1" ? await last30Days(account.id) : null
    return NextResponse.json({ configured, canManage: role === "manager", account, adAccounts, numbers })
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
