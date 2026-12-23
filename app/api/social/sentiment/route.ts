import { NextResponse, type NextRequest } from "next/server"

import { buildSentimentReport, correctSentiment } from "@/lib/server/sentiment"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"
import { SENTIMENT_DAYS, SENTIMENTS, type Sentiment, type SentimentDays } from "@/lib/sentiment"
import type { InboxItem } from "@/lib/social"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 120

/**
 * How people feel about a company.
 * - GET ?companyId=&days=7|30|90              the overall reading and the numbers, sorting anything new first
 * - PATCH { companyId, item, sentiment }      corrects one label
 */

function failure(error: unknown) {
  const { body, status } = socialFailure(error)
  return NextResponse.json(body, { status })
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim() || ""
    const days = Number(request.nextUrl.searchParams.get("days") || 30)
    const { db, org, role } = await authorizeSocial(request, companyId)
    if (!SENTIMENT_DAYS.includes(days as SentimentDays)) return NextResponse.json({ error: "Pick 7, 30 or 90 days." }, { status: 400 })
    return NextResponse.json(await buildSentimentReport(db, companyId, org, role, days as SentimentDays))
  } catch (error) {
    return failure(error)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { companyId?: unknown; item?: Partial<InboxItem>; sentiment?: unknown }
    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : ""
    const { db } = await authorizeSocial(request, companyId)
    const item = body.item
    if (typeof item?.id !== "string" || typeof item.kind !== "string" || !SENTIMENTS.includes(body.sentiment as Sentiment)) return NextResponse.json({ error: "Nothing to change." }, { status: 400 })
    const changed = await correctSentiment(db, companyId, item as InboxItem, body.sentiment as Sentiment)
    return changed ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "We couldn't find that one." }, { status: 404 })
  } catch (error) {
    return failure(error)
  }
}
