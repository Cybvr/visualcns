import { NextResponse, type NextRequest } from "next/server"

import { changeGoogleAdsLimit, googleAdsAccount, openGoogleAds } from "@/lib/server/managed-ads"
import { authorizeSocial, socialFailure, SocialRefused, text } from "@/lib/server/social-api"
import { ensureProfile, zernioKey } from "@/lib/server/zernio"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * A company's Google Ads account, opened by Zernio.
 * - GET ?companyId=                                                            how it's doing
 * - POST { companyId, action: "open", legalName, website, timeZone, limit }    applies for one
 * - POST { companyId, action: "limit", limit }                                 changes the monthly limit, in dollars
 * The ads are paid from VisualCNS's balance, so only superadmins can POST.
 */

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const { db, org, superadmin } = await authorizeSocial(request, companyId)
    const configured = Boolean(await zernioKey())
    const result = configured ? await googleAdsAccount(db, companyId, text(org.zernioProfileId)) : { account: null, rejected: false }
    return NextResponse.json({ configured, canManage: superadmin, ...result })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}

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

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const companyId = text(body.companyId).trim()
    const { db, org, superadmin } = await authorizeSocial(request, companyId, { managerOnly: true })
    if (!superadmin) throw new SocialRefused("Only VisualCNS can change this.")

    const limitCents = Math.round(Number(body.limit) * 100)
    if (!(limitCents >= 100 && limitCents <= 100_000_000)) throw new SocialRefused("Enter a monthly limit from $1 to $1,000,000.", 400)

    if (body.action === "limit") {
      await changeGoogleAdsLimit(db, companyId, text(org.zernioProfileId), limitCents)
      return NextResponse.json({ ok: true })
    }

    if (body.action === "open") {
      const legalName = text(body.legalName).trim().slice(0, 200)
      const website = websiteFrom(text(body.website).trim())
      const timeZone = text(body.timeZone)
      if (!legalName) throw new SocialRefused("Enter the legal name.", 400)
      if (!website) throw new SocialRefused("Enter a full website address.", 400)
      if (!isTimeZone(timeZone)) throw new SocialRefused("Pick a time zone.", 400)
      const profileId = await ensureProfile(db, companyId, org)
      await openGoogleAds(db, companyId, profileId, { legalName, website, timeZone, limitCents, own: org.isOwner === true })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 })
  } catch (error) {
    const { body, status } = socialFailure(error)
    return NextResponse.json(body, { status })
  }
}
