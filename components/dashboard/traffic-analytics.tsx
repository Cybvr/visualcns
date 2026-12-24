"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { addDays, addHours, addMonths, differenceInCalendarDays, format, startOfDay, startOfHour, startOfMonth } from "date-fns"
import { AnalyticsStats } from "@/components/dashboard/analytics-stats"
import { AnalyticsDatePicker, analyticsDateBounds, analyticsRangeLabel, DEFAULT_ANALYTICS_DATE_RANGE, type AnalyticsDateRange } from "@/components/dashboard/analytics-date-picker"
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts"

import { ChartContainer } from "@/components/ui/chart"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useIsMobile } from "@/hooks/use-mobile"
import { getRecentSiteVisits, type SiteVisit } from "@/lib/site-visits"
import { tsToMillis } from "@/lib/timestamps"

const OWN_HOST = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "visualcns.com").toLowerCase()
const nf = new Intl.NumberFormat("en")
const DEVICE_LABEL: Record<string, string> = { mobile: "Mobile", tablet: "Tablet", desktop: "Desktop" }

function hostOf(referrer: string) {
  return referrer.split("/")[0].toLowerCase()
}

/** A referrer from another site (not our own pages, not direct). */
function isExternal(referrer: string) {
  const host = hostOf(referrer)
  return host !== "" && host !== OWN_HOST && !host.endsWith(`.${OWN_HOST}`)
}

/** The two-letter code turned into a flag emoji, e.g. "NG" → 🇳🇬. */
function flag(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return ""
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
}

/** Count occurrences, biggest first. */
function tally(values: string[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])
}

function TrafficLoading() {
  return (
    <div role="status" aria-label="Loading site traffic" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-9 w-40" />
      </div>
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-72 w-full rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-72 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" /></div>
    </div>
  )
}

function ListCard({ title, note, rows, empty, format }: { title: string; note: string; rows: [string, number][]; empty: string; format?: (key: string) => string }) {
  const max = rows.length ? rows[0][1] : 0
  return (
    <section className="min-w-0 rounded-2xl border border-border p-5 sm:p-6">
      <h2 className="surface-section-label">{title}</h2>
      <p className="mt-1 surface-body">{note}</p>
      {rows.length ? (
        <ul className="mt-5 space-y-3">
          {rows.slice(0, 8).map(([key, count]) => (
            <li key={key}>
              <div className="flex items-baseline justify-between gap-3 surface-body">
                <span className="min-w-0 truncate" title={key}>{format ? format(key) : key}</span>
                <span className="surface-body tabular-nums">{nf.format(count)}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${max ? Math.max(3, (count / max) * 100) : 0}%` }} /></div>
            </li>
          ))}
        </ul>
      ) : <p className="mt-5 border-t border-border pt-5 surface-body">{empty}</p>}
    </section>
  )
}

/** Every public page view the site has logged, with the busy pages, referrers and countries behind them. */
export function TrafficAnalytics() {
  const isMobile = useIsMobile()
  // Phones fit the whole chart on screen, with fewer dates under it.
  const maxLabels = isMobile ? 5 : 16
  const [visits, setVisits] = useState<SiteVisit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [range, setRange] = useState<AnalyticsDateRange>(DEFAULT_ANALYTICS_DATE_RANGE)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    setError(null)
    try {
      const next = await getRecentSiteVisits()
      setVisits(next)
      setNow(Date.now())
    } catch (loadError) {
      console.error("Error loading traffic:", loadError)
      const code = (loadError as { code?: string })?.code
      const detail = code || (loadError instanceof Error ? loadError.message : String(loadError))
      setError(`Couldn't load site traffic. Try again. (${detail})`)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const { start, end } = analyticsDateBounds(range, now)

  // The visits inside the chosen window, each with its event time to hand.
  const scoped = useMemo(() => {
    const all = (visits ?? []).map((visit) => ({ visit, at: tsToMillis(visit.createdAt) })).filter((row) => row.at > 0)
    return all.filter(({ at }) => (start === null || at >= start) && at <= end)
  }, [visits, start, end])

  const series = useMemo(() => {
    const first = new Date(start ?? scoped.reduce((earliest, row) => Math.min(earliest, row.at), end))
    const last = new Date(end)
    const byHour = range.preset === "24h"
    const byMonth = differenceInCalendarDays(last, first) > 90
    const floor = byHour ? startOfHour : byMonth ? startOfMonth : startOfDay
    const advance = byHour ? addHours : byMonth ? addMonths : addDays
    const labelFormat = byHour ? "h a" : byMonth ? "MMM yy" : "MMM d"
    const buckets = new Map<number, number>()
    for (let date = floor(first); date <= last; date = advance(date, 1)) buckets.set(date.getTime(), 0)
    for (const row of scoped) {
      const bucket = floor(row.at).getTime()
      buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1)
    }
    return [...buckets].map(([time, count]) => ({ label: format(time, labelFormat), count }))
  }, [scoped, range.preset, start, end])

  const topPages = useMemo(() => tally(scoped.map((row) => row.visit.path)), [scoped])
  const referrers = useMemo(() => tally(scoped.filter((row) => isExternal(row.visit.referrer ?? "")).map((row) => hostOf(row.visit.referrer ?? ""))), [scoped])
  const countries = useMemo(() => tally(scoped.map((row) => (row.visit.country ?? "").toUpperCase()).filter((code) => /^[A-Z]{2}$/.test(code))), [scoped])
  const devices = useMemo(() => tally(scoped.map((row) => row.visit.device ?? "")), [scoped])

  const total = scoped.length
  const uniquePages = topPages.length
  const topCountry = countries[0]
  const directShare = total ? Math.round((scoped.filter((row) => !isExternal(row.visit.referrer ?? "")).length / total) * 100) : 0

  const recent = useMemo(() => scoped.slice(0, 12).map(({ visit }) => visit), [scoped])
  const timeFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

  const stats = [
    { label: "Page views", value: nf.format(total), detail: analyticsRangeLabel(range).toLowerCase() },
    { label: "Pages seen", value: nf.format(uniquePages), detail: "distinct URLs" },
    {
      label: "Top country",
      value: topCountry ? `${flag(topCountry[0])} ${topCountry[0]}` : "—",
      detail: topCountry ? `${nf.format(topCountry[1])} views` : "no country data",
    },
    { label: "Direct / internal", value: `${directShare}%`, detail: "no external referrer" },
  ]

  return (
    <section aria-label="Site traffic">
      {visits === null ? (error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 px-4 py-3 text-destructive"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div>
      ) : <TrafficLoading />) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="surface-body">Every public page view, with the busiest pages, referrers and countries.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AnalyticsDatePicker value={range} onChange={setRange} />
            </div>
          </div>

          {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 px-4 py-3 text-destructive"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div>}

          {visits.length === 0 ? (
            <section className="rounded-2xl border border-border px-6 py-14 text-center">
              <h2 className="surface-section-label">No visits logged yet</h2>
              <p className="mx-auto mt-2 max-w-md surface-body">Page views start appearing here as people browse the public site. Open the site in another tab and come back to see the first one.</p>
            </section>
          ) : (
            <>
              <AnalyticsStats label="Traffic summary" stats={stats} />

              <section aria-labelledby="views-heading" className="rounded-2xl border border-border p-5 sm:p-6">
                <h2 id="views-heading" className="surface-section-label">Views over time</h2>
                <div className="mt-6 overflow-x-auto">
                  <ChartContainer config={{ count: { label: "Views", color: "var(--chart-1)" } }} className="surface-caption h-64 aspect-auto w-full" style={{ minWidth: isMobile ? 0 : Math.max(520, series.length * 36) }}>
                    <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} interval={series.length > maxLabels ? Math.ceil(series.length / maxLabels) - 1 : 0} />
                      <YAxis tickLine={false} axisLine={false} width={44} allowDecimals={false} />
                      <Tooltip cursor={{ fill: "var(--muted)" }} content={({ active, payload, label }) => active && payload?.length ? <div className="rounded-lg border border-border bg-card surface-caption px-3 py-2 shadow-sm"><p className="surface-title mb-1">{label}</p><p className="tabular-nums">{nf.format(Number(payload[0].value) || 0)} views</p></div> : null} />
                      <Bar dataKey="count" fill="var(--chart-1)" maxBarSize={36} radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ChartContainer>
                </div>
              </section>

              <div className="grid gap-4 lg:grid-cols-2">
                <ListCard title="Top pages" note="The most-viewed URLs in this window." rows={topPages} empty="No page views in this window." />
                <ListCard title="Referrers" note="Where visitors came from, off-site only." rows={referrers} empty="No external referrers in this window." />
                <ListCard title="Countries" note="Where visitors are, by their country." rows={countries} empty="No country data in this window." format={(code) => `${flag(code)} ${code}`} />
                <ListCard title="Devices" note="What visitors browsed on." rows={devices} empty="No device data in this window." format={(key) => DEVICE_LABEL[key] ?? key} />
              </div>

              <section aria-labelledby="recent-heading" className="rounded-2xl border border-border p-5 sm:p-6">
                <h2 id="recent-heading" className="surface-section-label">Recent visits</h2>
                <p className="mt-1 surface-body">The last dozen page views, newest first.</p>
                <div className="mt-5 divide-y divide-border border-t border-border">
                  {recent.map((visit) => (
                    <div key={visit.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                      <span className="min-w-0">
                        <span className="surface-title block truncate" title={visit.path}>{visit.path}</span>
                        <span className="block truncate surface-caption">{[visit.country ? `${flag(visit.country)} ${visit.country}` : null, visit.device ? DEVICE_LABEL[visit.device] ?? visit.device : null, isExternal(visit.referrer ?? "") ? hostOf(visit.referrer ?? "") : "direct"].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="shrink-0 text-right surface-caption tabular-nums">{tsToMillis(visit.createdAt) ? timeFmt.format(new Date(tsToMillis(visit.createdAt))) : "—"}</span>
                    </div>
                  ))}
                </div>
              </section>

              <p className="surface-caption">No IP addresses or personal data are stored. Known bots are skipped, and private admin pages are never logged. Up to the 5,000 most recent views are shown.</p>
            </>
          )}
        </div>
      )}
    </section>
  )
}
