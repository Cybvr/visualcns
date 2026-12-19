"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ExternalLink } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { PluginSetupCard } from "@/components/company/plugin-setup-card"
import { usePluginConnection } from "@/components/company/use-plugin-connection"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { GoogleCalendarEvent } from "@/lib/google-workspace"

function eventTime({ start, end }: GoogleCalendarEvent) {
  if (start?.date) {
    const day = new Date(`${start.date}T00:00:00`)
    const date = day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
    return `${date} · All day`
  }
  if (!start?.dateTime) return ""
  const time = new Date(start.dateTime)
  const date = time.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
  const formatter = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })
  const endTime = end?.dateTime ? new Date(end.dateTime) : null
  const hours = endTime && time.toDateString() === endTime.toDateString()
    ? formatter.formatRange(time, endTime) : formatter.format(time)
  return `${date} · ${hours}`
}

function CalendarEvents({ companyId }: { companyId: string }) {
  const { user } = useAuth()
  const { connect, connecting } = usePluginConnection("calendar", companyId)
  const [events, setEvents] = useState<GoogleCalendarEvent[] | null>(null)
  const [needsConnection, setNeedsConnection] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    const { signal } = controller
    const params = new URLSearchParams({ companyId })
    async function load() {
      try {
        const response = await fetch(`/api/google/workspace/calendar?${params}`, {
          headers: { Authorization: `Bearer ${await user!.getIdToken()}` }, cache: "no-store", signal,
        })
        const data = await response.json()
        if (signal.aborted) return
        if (data.reconnect || (response.ok && !data.connected)) {
          setNeedsConnection(true)
          return
        }
        if (!response.ok) throw new Error(data.error || "Couldn’t load your events.")
        setEvents(data.events)
        setHasMore(data.hasMore)
      } catch (error) {
        if (!signal.aborted) setError(error instanceof Error ? error.message : "Couldn’t load your events.")
      }
    }
    void load()
    return () => controller.abort()
  }, [attempt, companyId, user])

  if (needsConnection) return <PluginSetupCard plugin="calendar" onClick={() => void connect()} busy={connecting} />
  if (error) return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-4">
      <p role="alert" className="text-sm text-muted-foreground">{error}</p>
      <Button variant="secondary" size="sm" onClick={() => { setError(""); setAttempt((value) => value + 1) }}>Try again</Button>
    </div>
  )
  if (!events) return <Skeleton className="h-24 rounded-2xl" aria-label="Loading events" />
  if (!events.length) return <p className="rounded-2xl border border-border p-4 text-sm text-muted-foreground">No events in the next 30 days.</p>

  return (
    <>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {events.map((event) => (
          <li key={event.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium">{event.summary || "Untitled event"}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{eventTime(event)}</p>
            </div>
            {event.htmlLink?.startsWith("https://calendar.google.com/") && (
              <Button asChild variant="ghost" size="icon" className="shrink-0">
                <a href={event.htmlLink} target="_blank" rel="noreferrer" aria-label={`Open ${event.summary || "event"} in Google Calendar`}>
                  <ExternalLink className="size-4" aria-hidden="true" />
                </a>
              </Button>
            )}
          </li>
        ))}
      </ul>
      {hasMore && <p className="text-sm text-muted-foreground">Showing the first 100 events.</p>}
    </>
  )
}

export default function GoogleCalendarPage() {
  const { user } = useAuth()
  const { company, canSeeVisitors, sectionHref } = useCompanyPage()

  return (
    <section className="flex flex-col gap-4 pb-8" aria-labelledby="calendar-heading">
      <Link href={sectionHref("plugins")} className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Plugins
      </Link>
      <h2 id="calendar-heading" className="text-xl">Google Calendar</h2>
      {user && canSeeVisitors && <CalendarEvents key={`${company.id}:${user.uid}`} companyId={company.id} />}
    </section>
  )
}
