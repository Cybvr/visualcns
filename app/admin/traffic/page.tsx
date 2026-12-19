"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts"
import { RefreshCw } from "lucide-react"

import { ChartContainer } from "@/components/ui/chart"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { usePageTitle } from "@/components/dashboard/page-title-context"
import { getRecentSiteVisits, type SiteVisit } from "@/lib/site-visits"
import { tsToMillis } from "@/lib/timestamps"

type Range = "24h" | "7d" | "30d" | "all"

const HOUR = 3_600_000
const DAY = 86_400_000

const RANGE_OPTIONS: { value: Range; label: string; ms: number | null }[] = [
  { value: "24h", label: "Last 24 hours", ms: 24 * HOUR },
  { value: "7d", label: "Last 7 days", ms: 7 * DAY },
  { value: "30d", label: "Last 30 days", ms: 30 * DAY },
  { value: "all", label: "All time", ms: null },
]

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

function floorTo(ms: number, step: number) {
  return Math.floor(ms / step) * step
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
    <section className="rounded-2xl border border-border p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      {rows.length ? (
        <ul className="mt-5 space-y-3">
          {rows.slice(0, 8).map(([key, count]) => (
            <li key={key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate" title={key}>{format ? format(key) : key}</span>
                <span className="font-medium tabular-nums text-muted-foreground">{nf.format(count)}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${max ? Math.max(3, (count / max) * 100) : 0}%` }} /></div>
            </li>
          ))}
        </ul>
      ) : <p className="mt-5 border-t border-border pt-5 text-sm text-muted-foreground">{empty}</p>}
    </section>
  )
}

/** Every public page view the site has logged, with the busy pages, referrers and countries behind them. */
export default function TrafficPage() {
  usePageTitle("Traffic")
  const [visits, setVisits] = useState<SiteVisit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [range, setRange] = useState<Range>("7d")
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    setRefreshing(true)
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
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const option = RANGE_OPTIONS.find((o) => o.value === range) ?? RANGE_OPTIONS[1]

  // The visits inside the chosen window, each with its event time to hand.
  const scoped = useMemo(() => {
    const all = (visits ?? []).map((visit) => ({ visit, at: tsToMillis(visit.createdAt) })).filter((row) => row.at > 0)
    if (option.ms === null) return all
    const cutoff = now - option.ms
    return all.filter((row) => row.at >= cutoff)
  }, [visits, option.ms, now])

  const series = useMemo(() => {
    const byHour = range === "24h"
    const step = byHour ? HOUR : DAY
    const start = option.ms === null
      ? floorTo(scoped.length ? Math.min(...scoped.map((row) => row.at)) : now, step)
      : floorTo(now - option.ms, step)
    const buckets = new Map<number, number>()
    for (let t = start; t <= now; t += step) buckets.set(t, 0)
    for (const row of scoped) {
      const t = floorTo(row.at, step)
      if (buckets.has(t)) buckets.set(t, (buckets.get(t) ?? 0) + 1)
    }
    const fmt = new Intl.DateTimeFormat("en", byHour ? { hour: "numeric" } : { month: "short", day: "numeric" })
    return [...buckets.entries()].map(([t, count]) => ({ label: fmt.format(new Date(t)), count }))
  }, [scoped, range, option.ms, now])

  const topPages = useMemo(() => tally(scoped.map((row) => row.visit.path)), [scoped])
  const referrers = useMemo(() => tally(scoped.filter((row) => isExternal(row.visit.referrer ?? "")).map((row) => hostOf(row.visit.referrer ?? ""))), [scoped])
  const countries = useMemo(() => tally(scoped.map((row) => (row.visit.country ?? "").toUpperCase()).filter((code) => /^[A-Z]{2}$/.test(code))), [scoped])
  const devices = useMemo(() => tally(scoped.map((row) => row.visit.device ?? "")), [scoped])

  const total = scoped.length
  const uniquePages = topPages.length
  const topCountry = countries[0]
  const directShare = total ? Math.round((scoped.filter((row) => !isExternal(row.visit.referrer ?? "")).length / total) * 100) : 0

  const recent = useMemo(() => (visits ?? []).slice(0, 12), [visits])
  const timeFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

  const stats: [string, string, string][] = [
    ["Page views", nf.format(total), option.label.toLowerCase()],
    ["Pages seen", nf.format(uniquePages), "distinct URLs"],
    ["Top country", topCountry ? `${flag(topCountry[0])} ${topCountry[0]}` : "—", topCountry ? `${nf.format(topCountry[1])} views` : "no country data"],
    ["Direct / internal", `${directShare}%`, "no external referrer"],
  ]

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-5 sm:px-6 sm:pt-7">
      {visits === null ? (error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div>
      ) : <TrafficLoading />) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Site traffic</h1>
              <p className="mt-1 text-sm text-muted-foreground">Every public page view, with the busiest pages, referrers and countries.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={range} onValueChange={(value) => setRange(value as Range)}>
                <SelectTrigger aria-label="Date range" className="min-w-36"><SelectValue /></SelectTrigger>
                <SelectContent>{RANGE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
              <Button type="button" variant="outline" size="icon" aria-label="Refresh traffic" title="Refresh traffic" onClick={() => void load()} disabled={refreshing}><RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} /></Button>
            </div>
          </div>

          {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div>}

          {visits.length === 0 ? (
            <section className="rounded-2xl border border-border px-6 py-14 text-center">
              <h2 className="text-lg font-semibold">No visits logged yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Page views start appearing here as people browse the public site. Open the site in another tab and come back to see the first one.</p>
            </section>
          ) : (
            <>
              <section aria-label="Traffic summary" className="grid overflow-hidden rounded-2xl border border-border bg-border gap-px sm:grid-cols-2 xl:grid-cols-4">
                {stats.map(([label, value, detail]) => (
                  <div key={label} className="min-w-0 bg-card px-5 py-5 sm:px-6">
                    <p className="text-sm text-muted-foreground">{label}</p>
                    <p className="mt-3 truncate text-2xl font-semibold tabular-nums tracking-tight text-foreground" title={value}>{value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
                  </div>
                ))}
              </section>

              <section aria-labelledby="views-heading" className="rounded-2xl border border-border p-5 sm:p-6">
                <h2 id="views-heading" className="text-lg font-semibold">Views over time</h2>
                <p className="mt-1 text-sm text-muted-foreground">{range === "24h" ? "Page views by hour." : "Page views by day."}</p>
                <div className="mt-6 overflow-x-auto">
                  <ChartContainer config={{ count: { label: "Views", color: "var(--chart-1)" } }} className="h-64 aspect-auto w-full" style={{ minWidth: Math.max(520, series.length * 36) }}>
                    <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} interval={series.length > 16 ? Math.ceil(series.length / 16) - 1 : 0} />
                      <YAxis tickLine={false} axisLine={false} width={44} allowDecimals={false} />
                      <Tooltip cursor={{ fill: "var(--muted)" }} content={({ active, payload, label }) => active && payload?.length ? <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-sm"><p className="mb-1 font-medium">{label}</p><p className="tabular-nums">{nf.format(Number(payload[0].value) || 0)} views</p></div> : null} />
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
                <h2 id="recent-heading" className="text-lg font-semibold">Recent visits</h2>
                <p className="mt-1 text-sm text-muted-foreground">The last dozen page views, newest first.</p>
                <div className="mt-5 divide-y divide-border border-t border-border">
                  {recent.map((visit) => (
                    <div key={visit.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground" title={visit.path}>{visit.path}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[visit.country ? `${flag(visit.country)} ${visit.country}` : null, visit.device ? DEVICE_LABEL[visit.device] ?? visit.device : null, isExternal(visit.referrer ?? "") ? hostOf(visit.referrer ?? "") : "direct"].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">{tsToMillis(visit.createdAt) ? timeFmt.format(new Date(tsToMillis(visit.createdAt))) : "—"}</span>
                    </div>
                  ))}
                </div>
              </section>

              <p className="text-xs text-muted-foreground">No IP addresses or personal data are stored. Known bots are skipped, and private admin pages are never logged. Up to the 5,000 most recent views are shown.</p>
            </>
          )}
        </div>
      )}
    </main>
  )
}
