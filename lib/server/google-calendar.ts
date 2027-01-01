import { randomUUID } from "node:crypto"

import { getCompanySecret, getPlatformSecret } from "@/lib/server/platform-secrets"
import { googleAccessToken } from "@/lib/server/google-gmail"
import type { CalendarBooking } from "@/lib/calendar-bookings"

const CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars/primary/events"

type GoogleCalendarEvent = {
  id?: string
  hangoutLink?: string
  conferenceData?: {
    entryPoints?: Array<{ entryPointType?: string; uri?: string }>
    createRequest?: { status?: { statusCode?: string } }
  }
}

/** Pass companyId for a company's own Google connection; leave it out for the VisualCNS (admin) calendar. */
export async function hasGoogleCalendarConnection(companyId?: string) {
  const flag = companyId ? await getCompanySecret(companyId, "GOOGLE_CALENDAR_CONNECTED", "") : await getPlatformSecret("GOOGLE_CALENDAR_CONNECTED", "")
  if (flag !== "true") return false
  try {
    return Boolean(await googleAccessToken(companyId))
  } catch {
    return false
  }
}

function meetUrl(event: GoogleCalendarEvent) {
  return event.hangoutLink || event.conferenceData?.entryPoints?.find((entry) => entry.entryPointType === "video")?.uri || ""
}

async function calendarRequest<T>(path: string, init: RequestInit, companyId?: string): Promise<T> {
  const token = await googleAccessToken(companyId)
  if (!token) throw new Error("Google is not connected.")
  const response = await fetch(`${CALENDAR_API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
    cache: "no-store",
  })
  const result = await response.json().catch(() => ({})) as T & { error?: { message?: string } }
  if (!response.ok) throw new Error(result.error?.message || `Google Calendar request failed (${response.status}).`)
  return result
}

/** Bookings belong to a company, so their events go on that company's own Google Calendar. */
export async function saveGoogleBookingEvent(booking: CalendarBooking, eventId?: string) {
  const companyId = booking.companyId
  if (!companyId || !await hasGoogleCalendarConnection(companyId)) return null

  const start = new Date(booking.startsAt)
  const end = new Date(start.getTime() + booking.durationMinutes * 60_000)
  const body: Record<string, unknown> = {
    summary: `${booking.title} · ${booking.companyName}`,
    description: [
      `Company: ${booking.companyName}`,
      booking.customerName ? `Customer: ${booking.customerName}` : "",
      booking.projectName ? `Project: ${booking.projectName}` : "",
      "Scheduled in VisualCNS.",
    ].filter(Boolean).join("\n"),
    start: { dateTime: start.toISOString(), timeZone: booking.timeZone },
    end: { dateTime: end.toISOString(), timeZone: booking.timeZone },
    ...(booking.location ? { location: booking.location } : {}),
  }

  if (!eventId && !booking.meetingUrl) {
    body.conferenceData = {
      createRequest: {
        requestId: randomUUID(),
        conferenceSolutionKey: { type: "hangoutsMeet" },
      },
    }
  }

  const path = eventId
    ? `/${encodeURIComponent(eventId)}?conferenceDataVersion=1`
    : "?conferenceDataVersion=1"
  let event = await calendarRequest<GoogleCalendarEvent>(path, {
    method: eventId ? "PATCH" : "POST",
    body: JSON.stringify(body),
  }, companyId)
  const createdEventId = event.id
  if (!eventId && body.conferenceData && createdEventId && !meetUrl(event)) {
    for (let attempt = 0; attempt < 4 && !meetUrl(event); attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 750))
      event = await calendarRequest<GoogleCalendarEvent>(`/${encodeURIComponent(createdEventId)}?conferenceDataVersion=1`, { method: "GET" }, companyId)
    }
  }
  return { eventId: event.id || createdEventId || eventId || "", meetingUrl: meetUrl(event) }
}

export async function deleteGoogleBookingEvent(eventId: string, companyId: string) {
  if (!eventId || !companyId) return
  if (!await hasGoogleCalendarConnection(companyId)) throw new Error("Reconnect Google Calendar to remove this booking from the calendar.")
  await calendarRequest<Record<string, never>>(`/${encodeURIComponent(eventId)}`, { method: "DELETE" }, companyId)
}

