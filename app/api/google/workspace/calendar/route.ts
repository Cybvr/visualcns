import { NextResponse, type NextRequest } from "next/server"

import type { GoogleCalendarEvent } from "@/lib/google-workspace"
import { googleFailure } from "@/lib/server/google-marketing"
import { workspaceAccessToken } from "@/lib/server/google-workspace"
import { authorizeSocial, socialFailure } from "@/lib/server/social-api"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId") || ""
    const { uid } = await authorizeSocial(request, companyId)
    const token = await workspaceAccessToken(companyId, uid, "calendar")
    if (!token) return NextResponse.json({ connected: false, events: [] })
    const now = new Date()
    const end = new Date(now.getTime() + 30 * 86_400_000)
    const params = new URLSearchParams({
      timeMin: now.toISOString(), timeMax: end.toISOString(), singleEvents: "true", orderBy: "startTime",
      maxResults: "100", fields: "items(id,summary,start,end,htmlLink),nextPageToken",
    })
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
    })
    if (!response.ok) return NextResponse.json({ error: "Google Calendar couldn’t load your events. Check the connection in Plugins." }, { status: 502 })
    const result = await response.json() as { items?: GoogleCalendarEvent[]; nextPageToken?: string }
    return NextResponse.json({ connected: true, events: result.items ?? [], hasMore: Boolean(result.nextPageToken) }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const social = socialFailure(error)
    const failure = social.status === 500 ? googleFailure(error) : social
    return NextResponse.json(failure.body, { status: failure.status })
  }
}
