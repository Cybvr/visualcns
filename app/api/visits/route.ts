import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { getSiteAgencyId } from "@/lib/require-agency-id"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const BOT = /bot|crawl|spider|slurp|bing|baidu|yandex|duckduck|facebookexternalhit|embedly|preview|scan|monitor|lighthouse|headless|curl|wget|python-requests|axios|node-fetch/i

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

/** A coarse device bucket from the user agent — the raw UA is never stored. */
function deviceOf(ua: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet/i.test(ua)) return "tablet"
  if (/mobi|android|iphone|ipod/i.test(ua)) return "mobile"
  return "desktop"
}

function browserOf(ua: string): string {
  if (/edg\//i.test(ua)) return "Edge"
  if (/opr\/|opera/i.test(ua)) return "Opera"
  if (/chrome|crios/i.test(ua)) return "Chrome"
  if (/firefox|fxios/i.test(ua)) return "Firefox"
  if (/safari/i.test(ua)) return "Safari"
  return "Other"
}

/** A referrer kept to host and path only, never its query string. */
function cleanReferrer(value: string): string {
  const raw = text(value, 500)
  if (!raw) return ""
  try {
    const url = new URL(raw)
    return (`${url.host}${url.pathname}`.replace(/\/$/, "")) || url.host
  } catch {
    return ""
  }
}

/**
 * Records one public page view. Called by the site's visit beacon on the public
 * marketing pages. Stores the path, a cleaned referrer, country (from the host's
 * geo header) and coarse device — no IP address and no personal data.
 */
export async function POST(request: NextRequest) {
  const ua = request.headers.get("user-agent") || ""
  if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 })

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return new NextResponse(null, { status: 204 })
  }

  let path = text(body.path, 500)
  if (!path.startsWith("/")) return new NextResponse(null, { status: 204 })
  path = path.split("?")[0].split("#")[0] || "/"
  // Never log the private areas, even if the beacon somehow fires there.
  if (/^\/(admin|dashboard|api)(\/|$)/.test(path)) return new NextResponse(null, { status: 204 })

  const country = (request.headers.get("x-vercel-ip-country") || request.headers.get("cf-ipcountry") || "").toUpperCase()
  const visit = {
    agencyId: getSiteAgencyId(),
    path,
    referrer: cleanReferrer(text(body.referrer, 500)),
    title: text(body.title, 200),
    country: /^[A-Z]{2}$/.test(country) ? country : "",
    device: deviceOf(ua),
    browser: browserOf(ua),
    createdAt: FieldValue.serverTimestamp(),
  }

  try {
    const { db } = adminServices()
    await db.collection("siteVisits").add(visit)
  } catch (error) {
    // A page view must never break the page; a lost visit is acceptable.
    console.error("Visit log failed:", error)
  }
  return new NextResponse(null, { status: 204 })
}
