import { NextResponse, type NextRequest } from "next/server"

import { authorizeSocial, listOf, socialFailure, text } from "@/lib/server/social-api"
import { ensureProfile, zernio, zernioId, zernioKey } from "@/lib/server/zernio"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * A company's own Google Ads account, connected through Zernio.
 * - GET ?companyId=                                   whether it's connected, and to which ad accounts
 * - POST { companyId, action: "connect", returnTo }   starts Google's sign-in; anyone in the company can
 * - POST { companyId, action: "disconnect" }          removes the connection; admins only
 */

/** The company's Google Ads connections. One sign-in can bring more than one. */
async function connections(org: Record<string, unknown>) {
  const profileId = text(org.zernioProfileId)
  if (!profileId) return []
  return listOf(await zernio("/accounts", { query: { profileId, platform: "googleads" } }))
    .filter((item) => text(item.platform) === "googleads" && item.isActive !== false && zernioId(item))
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { org, role } = await authorizeSocial(request, companyId)
    const canManage = role === "manager"
    if (!(await zernioKey())) return NextResponse.json({ configured: false, canManage, connected: false, names: [] })
    const accounts = await connections(org)
    const names = await Promise.all(accounts.map(async (account) => {
      const result = await zernio("/ads/accounts", { query: { accountId: zernioId(account) } }).catch(() => ({}))
      const adAccounts = listOf(result).filter((item) => item.selected !== false).map((item) => text(item.name) || text(item.id)).filter(Boolean)
      return adAccounts.length ? adAccounts : [text(account.displayName) || text(account.username)].filter(Boolean)
    }))
    return NextResponse.json({ configured: true, canManage, connected: accounts.length > 0, names: [...new Set(names.flat())] })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const companyId = text(body.companyId).trim()
    const { db, org } = await authorizeSocial(request, companyId, { managerOnly: body.action !== "connect" })

    if (body.action === "connect") {
      const profileId = await ensureProfile(db, companyId, org)
      const returnTo = text(body.returnTo)
      const path = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo.split(/[?#]/)[0].slice(0, 200) : "/"
      // Forced, so signing in again with another Google account always works.
      const result = await zernio("/connect/googleads/ads", {
        query: { profileId, force: "true", redirect_url: `${request.nextUrl.origin}${path}?googleads=1` },
      })
      const url = text(result.authUrl)
      if (!url) return NextResponse.json({ error: "Couldn't start the Google sign-in. Please try again." }, { status: 502 })
      return NextResponse.json({ url })
    }

    if (body.action === "disconnect") {
      for (const account of await connections(org)) await zernio(`/accounts/${encodeURIComponent(zernioId(account))}`, { method: "DELETE" })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
