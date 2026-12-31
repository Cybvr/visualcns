import { NextResponse, type NextRequest } from "next/server"

import { isCountry } from "@/lib/countries"
import { managedGoogleAds, openGoogleAds } from "@/lib/server/managed-ads"
import { authorizeSocial, listOf, socialFailure, SocialRefused, text } from "@/lib/server/social-api"
import { ensureProfile, zernio, zernioId, zernioKey } from "@/lib/server/zernio"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * A company's Google Ads account, through Zernio: its own, or one opened for it when it has none.
 * - GET ?companyId=                                   whether it's connected, and to which ad accounts
 * - POST { companyId, action: "connect", returnTo }   starts Google's sign-in; anyone in the company can
 * - POST { companyId, action: "open", legalName, website, country, timeZone }   applies for an account
 * - POST { companyId, action: "disconnect" }          removes the connection; admins only
 */

function websiteFrom(value: string) {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
    return url.hostname.includes(".") ? url.href : ""
  } catch {
    return ""
  }
}

function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value })
    return Boolean(value)
  } catch {
    return false
  }
}

/** The company's own Google Ads connections, leaving out the account opened for it. One sign-in can bring more than one. */
async function connections(org: Record<string, unknown>, openedId: string) {
  const profileId = text(org.zernioProfileId)
  if (!profileId) return []
  return listOf(await zernio("/accounts", { query: { profileId, platform: "googleads" } }))
    .filter((item) => text(item.platform) === "googleads" && item.isActive !== false && zernioId(item) && zernioId(item) !== openedId)
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { org, role } = await authorizeSocial(request, companyId)
    const canManage = role === "manager"
    if (!(await zernioKey())) return NextResponse.json({ configured: false, canManage, connected: false, names: [], opened: null, rejected: false })
    const { account: opened, rejected } = await managedGoogleAds(text(org.zernioProfileId))
    const accounts = await connections(org, opened?.connectionId ?? "")
    const names = await Promise.all(accounts.map(async (account) => {
      const result = await zernio("/ads/accounts", { query: { accountId: zernioId(account) } }).catch(() => ({}))
      const adAccounts = listOf(result).filter((item) => item.selected !== false).map((item) => text(item.name) || text(item.id)).filter(Boolean)
      return adAccounts.length ? adAccounts : [text(account.displayName) || text(account.username)].filter(Boolean)
    }))
    return NextResponse.json({ configured: true, canManage, connected: accounts.length > 0, names: [...new Set(names.flat())], opened: opened && { open: opened.open, label: opened.label }, rejected })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const companyId = text(body.companyId).trim()
    const { db, org } = await authorizeSocial(request, companyId, { managerOnly: body.action === "disconnect" })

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

    if (body.action === "open") {
      const legalName = text(body.legalName).trim().slice(0, 200)
      const website = websiteFrom(text(body.website).trim())
      const country = text(body.country)
      const timeZone = text(body.timeZone)
      if (!legalName) throw new SocialRefused("Enter the business name.", 400)
      if (!website) throw new SocialRefused("Enter a full website address.", 400)
      if (!isCountry(country)) throw new SocialRefused("Choose a country.", 400)
      if (!isTimeZone(timeZone)) throw new SocialRefused("Choose a time zone.", 400)
      await openGoogleAds(await ensureProfile(db, companyId, org), { legalName, website, country, timeZone, own: org.isOwner === true })
      return NextResponse.json({ ok: true })
    }

    if (body.action === "disconnect") {
      const { account: opened } = await managedGoogleAds(text(org.zernioProfileId))
      for (const account of await connections(org, opened?.connectionId ?? "")) await zernio(`/accounts/${encodeURIComponent(zernioId(account))}`, { method: "DELETE" })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
