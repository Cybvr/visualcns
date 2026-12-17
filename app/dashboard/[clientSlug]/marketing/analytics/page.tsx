"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { CalendarDays, ChevronDown, ChevronRight, CircleX, Download, EllipsisVertical, Link2, RefreshCw, Share } from "lucide-react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { DisconnectDialog } from "@/components/company/plugin-row"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { BottomSheet, SheetAction, SheetActionGroup } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Connection = { connected: boolean; resourceId?: string; resourceLabel?: string }
type Row = { label: string; value: number }
type Report = { property: string; startDate: string; endDate: string; current: number[]; previous: number[]; daily: Row[]; sources: Row[]; pages: Row[] }
type Preset = "today" | "yesterday" | "7" | "30" | "90" | "month" | "lastMonth" | "custom"
type Range = { preset: Preset; start: string; end: string }

const BLUE = "#3f51f5"
const PRESETS: { id: Exclude<Preset, "custom">; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
  { id: "month", label: "This month" },
  { id: "lastMonth", label: "Last month" },
]

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const addDays = (d: Date, n: number) => { const c = new Date(d); c.setDate(c.getDate() + n); return c }
const parse = (v: string) => { const [y, m, d] = v.split("-").map(Number); return new Date(y, m - 1, d) }
const dayCount = (start: string, end: string) => Math.round((parse(end).getTime() - parse(start).getTime()) / 86_400_000) + 1

function presetRange(preset: Exclude<Preset, "custom">): Range {
  const today = new Date()
  const yesterday = addDays(today, -1)
  switch (preset) {
    case "today": return { preset, start: iso(today), end: iso(today) }
    case "yesterday": return { preset, start: iso(yesterday), end: iso(yesterday) }
    case "month": return { preset, start: iso(new Date(today.getFullYear(), today.getMonth(), 1)), end: iso(today) }
    case "lastMonth": return { preset, start: iso(new Date(today.getFullYear(), today.getMonth() - 1, 1)), end: iso(new Date(today.getFullYear(), today.getMonth(), 0)) }
    default: { const n = Number(preset); return { preset, start: iso(addDays(today, -n)), end: iso(yesterday) } }
  }
}

function rangeText(start: string, end: string) {
  const a = parse(start), b = parse(end)
  const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  if (start === end) return `${day(b)} ${b.getFullYear()}`
  return a.getFullYear() === b.getFullYear() ? `${day(a)} – ${day(b)} ${b.getFullYear()}` : `${day(a)} ${a.getFullYear()} – ${day(b)} ${b.getFullYear()}`
}

const gaDate = (v: string) => v.length === 8 ? new Date(Number(v.slice(0, 4)), Number(v.slice(4, 6)) - 1, Number(v.slice(6, 8))) : null
const shortDate = (v: string) => gaDate(v)?.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) ?? v
const number = (n?: number) => new Intl.NumberFormat("en-US").format(n || 0)

export default function WebsiteAnalyticsPage() {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const [connection, setConnection] = useState<Connection | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [report, setReport] = useState<Report | null>(null)
  const [range, setRange] = useState<Range>(() => presetRange("30"))
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState("")
  const [emailEnabled, setEmailEnabled] = useState(false)
  const [saved, setSaved] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [rangeOpen, setRangeOpen] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)

  const request = useCallback(async (url: string, init: RequestInit = {}) => {
    if (!user) throw new Error("Please sign in to view analytics.")
    const token = await user.getIdToken()
    const response = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || "Couldn't load analytics.")
    return data
  }, [user])

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return }
    setLoading(true); setError("")
    try {
      const data = await request(`/api/google/resources?companyId=${encodeURIComponent(company.id)}`)
      const ga = data.connections.find((item: { service: string }) => item.service === "ga4") as Connection
      setConnection(ga)
      setCanManage(data.canManage === true)
      setEmail(data.websiteAnalyticsEmail?.email || "")
      setEmailEnabled(data.websiteAnalyticsEmail?.enabled === true)
      if (ga?.connected && ga.resourceId) setReport(await request(`/api/google/website-analytics?companyId=${encodeURIComponent(company.id)}&start=${range.start}&end=${range.end}`))
      else setReport(null)
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't load analytics.") }
    finally { setLoading(false) }
  }, [user, request, company.id, range.start, range.end])
  useEffect(() => { void load() }, [load])

  async function saveEmail() {
    setBusy(true); setError(""); setSaved(false)
    try {
      await request("/api/google/website-analytics", { method: "POST", body: JSON.stringify({ companyId: company.id, enabled: emailEnabled, email }) })
      setSaved(true)
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't save email settings.") }
    finally { setBusy(false) }
  }

  async function disconnect() {
    setBusy(true)
    try {
      await request("/api/google/resources", { method: "DELETE", body: JSON.stringify({ companyId: company.id, service: "ga4" }) })
      setConfirmDisconnect(false)
      toast.success("Site disconnected.")
      await load()
    } catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't disconnect the site.") }
    finally { setBusy(false) }
  }

  const site = (company.website || report?.property || "").replace(/^https?:\/\//, "").replace(/\/$/, "")
  const rangeLabel = range.preset === "custom" ? "Custom range" : PRESETS.find((p) => p.id === range.preset)!.label

  function summaryRows(): string[][] {
    if (!report) return []
    const [visitors, views, events] = report.current
    return [
      ["Website", site], ["Period", rangeText(range.start, range.end)], [],
      ["Visitors", String(visitors || 0)], ["Page views", String(views || 0)], ["Key events", String(events || 0)], [],
      ["Date", "Visitors"], ...report.daily.map((r) => [gaDate(r.label) ? iso(gaDate(r.label)!) : r.label, String(r.value)]), [],
      ["Source", "Sessions"], ...report.sources.map((r) => [r.label, String(r.value)]), [],
      ["Page", "Views"], ...report.pages.map((r) => [r.label, String(r.value)]),
    ]
  }

  function downloadReport() {
    const csv = summaryRows().map((row) => row.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    const a = Object.assign(document.createElement("a"), { href: url, download: `${site || "website"}-analytics-${range.start}-to-${range.end}.csv` })
    a.click(); URL.revokeObjectURL(url)
    setMenuOpen(false)
  }

  async function shareReport() {
    if (!report) return
    const [visitors, views] = report.current
    const text = `${site} · ${rangeText(range.start, range.end)}\nVisitors: ${number(visitors)}\nPage views: ${number(views)}`
    setMenuOpen(false)
    try {
      if (navigator.share) await navigator.share({ title: `${site} analytics`, text, url: window.location.href })
      else { await navigator.clipboard.writeText(`${text}\n${window.location.href}`); toast.success("Report copied.") }
    } catch { /* closed by the user */ }
  }

  return <div className="mx-auto mt-4 w-full max-w-3xl space-y-4 pb-10">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Website analytics</h1>
        {site && <p className="mt-1 truncate text-base! text-muted-foreground">{site}</p>}
      </div>
      {report && <button type="button" aria-label="Report options" onClick={() => setMenuOpen(true)} className="grid size-12 shrink-0 place-items-center rounded-full bg-card shadow-sm ring-1 ring-border/60 transition-colors hover:bg-muted max-md:hidden">
        <EllipsisVertical className="size-5" />
      </button>}
      {/* Phones: the same actions go in the shared ⋮ sheet at the top of the page. */}
      {report && <PageActions heading={<PageActionsHeading title={site || "Website"} description={`Google Analytics · ${rangeLabel}`} />}>
        <Button variant="ghost" className="md:hidden" onClick={downloadReport}><Download aria-hidden />Download report</Button>
        <Button variant="ghost" className="md:hidden" onClick={() => void shareReport()}><Share aria-hidden />Share report</Button>
        <Button variant="ghost" className="md:hidden" onClick={() => void load()}><RefreshCw aria-hidden />Refresh data</Button>
        {canManage && <Button asChild variant="ghost" className="md:hidden"><Link href={sectionHref("plugins")}><Link2 aria-hidden /><span className="flex-1 text-left">Manage connection</span><ChevronRight aria-hidden /></Link></Button>}
        {canManage && <Button variant="ghost" data-destructive className="md:hidden" onClick={() => setConfirmDisconnect(true)}><CircleX aria-hidden />Disconnect site</Button>}
      </PageActions>}
    </div>

    {error && <div role="alert" className="rounded-2xl border border-destructive/30 bg-card p-4 text-sm text-destructive">{error} <button className="ml-2 underline" onClick={() => void load()}>Try again</button></div>}

    {(report || connection?.resourceId) && <button type="button" onClick={() => setRangeOpen(true)} className="flex w-full items-center gap-4 rounded-2xl border bg-card px-5 py-3.5 text-left transition-colors hover:bg-muted/50">
      <CalendarDays className="size-6 shrink-0 text-foreground/70" />
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-foreground">{rangeLabel}</span>
        <span className="block truncate text-sm text-muted-foreground">{rangeText(range.start, range.end)}</span>
      </span>
      <ChevronDown className="size-5 shrink-0 text-foreground/60" />
    </button>}

    {loading && !report ? <div aria-busy="true" className="h-72 animate-pulse rounded-3xl bg-muted/60" />
      : !connection?.connected || !connection.resourceId ? <div className="rounded-3xl bg-card p-6 shadow-sm">
        <p className="text-sm text-muted-foreground">{canManage ? (connection?.connected ? "Choose your website in Plugins to see your numbers." : "Connect Google Analytics in Plugins to see your numbers.") : "Analytics isn't connected yet. Ask a company admin to set it up."}</p>
        {canManage && <Button asChild className="mt-4"><Link href={sectionHref("plugins")}>Go to Plugins</Link></Button>}
      </div>
      : report && <div className={cn("space-y-4 transition-opacity", loading && "pointer-events-none opacity-60")} aria-busy={loading}>
        <VisitorsCard report={report} />
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl bg-card p-5 shadow-sm">
            <p className="text-base! text-muted-foreground">Page views</p>
            <div className="mt-2 text-4xl leading-none font-bold text-foreground tabular-nums">{number(report.current[1])}</div>
            <p className="mt-2 text-sm! text-muted-foreground">{report.current[0] ? `${(report.current[1] / report.current[0]).toFixed(1)} per visitor` : "No visitors yet"}</p>
          </div>
          <div className="rounded-3xl bg-card p-5 shadow-sm">
            <p className="text-base! text-muted-foreground">Key events</p>
            <div className="mt-2 text-4xl leading-none font-bold text-foreground tabular-nums">{number(report.current[2])}</div>
            {report.current[2] ? <p className="mt-2 text-sm! text-muted-foreground"><Change now={report.current[2]} before={report.previous[2]} /></p>
              : <a href="https://support.google.com/analytics/answer/13128484" target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm! font-medium" style={{ color: BLUE }}>Set one up</a>}
          </div>
        </div>
        <ListCard title="Where visitors come from" unit="Sessions" rows={report.sources} bars />
        <ListCard title="Most visited pages" unit="Views" rows={report.pages} mono />
        {canManage && <section className="space-y-3 rounded-3xl bg-card p-5 shadow-sm">
          <div><h2 className="text-lg font-semibold">Monthly email report</h2><p className="mt-1 text-sm text-muted-foreground">Send a website summary on the first of each month.</p></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={emailEnabled} onChange={(e) => { setEmailEnabled(e.target.checked); setSaved(false) }} />Send monthly reports</label>
          <div className="flex flex-wrap gap-2"><input aria-label="Report recipient email" type="email" placeholder="client@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setSaved(false) }} className="h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm" /><Button disabled={busy} onClick={() => void saveEmail()} className="h-10 rounded-xl">Save</Button></div>
          {saved && <p role="status" className="text-sm text-muted-foreground">Email settings saved.</p>}
        </section>}
      </div>}

    <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title={site || "Website"} description={`Google Analytics · ${rangeLabel}`}>
      <SheetActionGroup>
        <SheetAction icon={<Download />} onClick={downloadReport}>Download report</SheetAction>
        <SheetAction icon={<Share />} onClick={() => void shareReport()}>Share report</SheetAction>
        <SheetAction icon={<RefreshCw />} onClick={() => { setMenuOpen(false); void load() }}>Refresh data</SheetAction>
      </SheetActionGroup>
      {canManage && <SheetActionGroup className="mt-3">
        <Link href={sectionHref("plugins")} className="flex min-h-14 w-full items-center gap-4 px-4 text-base transition-colors hover:bg-muted [&_svg]:size-5">
          <Link2 className="text-foreground/70" /><span className="flex-1">Manage connection</span><ChevronRight className="text-foreground/50" />
        </Link>
        <SheetAction destructive icon={<CircleX />} onClick={() => { setMenuOpen(false); setConfirmDisconnect(true) }}>Disconnect site</SheetAction>
      </SheetActionGroup>}
    </BottomSheet>

    <RangeSheet open={rangeOpen} onOpenChange={setRangeOpen} value={range} onApply={(r) => { setRange(r); setRangeOpen(false) }} />

    <DisconnectDialog name="Google Analytics" open={confirmDisconnect} busy={busy} onOpenChange={setConfirmDisconnect} onConfirm={() => void disconnect()}>
      Your numbers will stop showing here until you connect a site again.
    </DisconnectDialog>
  </div>
}

function Change({ now, before }: { now: number; before?: number }) {
  if (!before) return <>No earlier data</>
  const pct = (now - before) / before * 100
  return <>{pct >= 0 ? "+" : ""}{pct.toFixed(0)}% vs before</>
}

function VisitorsCard({ report }: { report: Report }) {
  const data = report.daily
  const last = data.length - 1
  const before = report.previous[0]
  return <section className="rounded-3xl bg-card p-5 shadow-sm sm:p-6">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-base! text-muted-foreground">Visitors</p>
        <div className="mt-1 text-5xl leading-none font-bold tracking-tight text-foreground tabular-nums">{number(report.current[0])}</div>
      </div>
      <span className="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground"><Change now={report.current[0]} before={before} /></span>
    </div>
    {data.length ? <div className="mt-6 h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 24, right: 16, bottom: 0, left: 16 }}>
          <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--border)" />
          <XAxis dataKey="label" ticks={last > 0 ? [data[0].label, data[last].label] : [data[0].label]} interval={0} tickLine={false} axisLine={{ stroke: "var(--border)" }} padding={{ left: 0, right: 0 }}
            tick={({ x, y, payload }: { x: number; y: number; payload: { value: string } }) => {
              const end = last > 0 && payload.value === data[last].label
              return <text x={x} y={y + 22} textAnchor={end ? "end" : "start"} fontSize={13} fill="var(--muted-foreground)">{shortDate(payload.value)}</text>
            }} />
          <YAxis hide allowDecimals={false} domain={[0, (max: number) => Math.max(4, Math.ceil(max * 1.15))]} />
          <Tooltip labelFormatter={(l) => shortDate(String(l))} formatter={(v) => [number(Number(v)), "Visitors"]} contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)" }} />
          <Area type="linear" dataKey="value" name="Visitors" stroke={BLUE} strokeWidth={2.5} fill={BLUE} fillOpacity={0.08} isAnimationActive={false}
            activeDot={{ r: 5, fill: BLUE, stroke: "var(--card)", strokeWidth: 2 }}
            dot={(props: { cx?: number; cy?: number; index?: number; payload?: Row }) => {
              const { cx = 0, cy = 0, index = 0 } = props
              const value = props.payload?.value ?? 0
              if (index !== 0 && index !== last) return <g key={index} />
              const first = index === 0 && last > 0
              return <g key={index}>
                <circle cx={cx} cy={cy} r={6} fill={first ? "var(--card)" : BLUE} stroke={BLUE} strokeWidth={2.5} />
                <text x={first ? cx + 12 : cx - 6} y={first ? cy + 24 : cy - 14} textAnchor={first ? "start" : "end"} fontSize={14} fontWeight={600} fill="var(--foreground)">{number(value)}</text>
              </g>
            }} />
        </AreaChart>
      </ResponsiveContainer>
    </div> : <p className="py-12 text-center text-sm text-muted-foreground">No visitor data for this period.</p>}
  </section>
}

function ListCard({ title, unit, rows, bars, mono }: { title: string; unit: string; rows: Row[]; bars?: boolean; mono?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return <section className="rounded-3xl bg-card p-5 shadow-sm sm:p-6">
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
      <span className="text-sm text-muted-foreground">{unit}</span>
    </div>
    {!rows.length ? <p className="py-4 text-sm text-muted-foreground">No data for this period.</p>
      : bars ? <ul className="mt-4 space-y-4">{rows.map((row) => <li key={row.label}>
        <div className="flex justify-between gap-4"><span className="truncate text-base text-foreground">{row.label}</span><span className="shrink-0 text-base font-semibold text-foreground tabular-nums">{number(row.value)}</span></div>
        <div className="mt-2 h-2 rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `max(0.5rem, ${row.value / max * 100}%)`, background: BLUE }} /></div>
      </li>)}</ul>
      : <ul className="mt-2 divide-y">{rows.map((row) => <li key={row.label} className="flex justify-between gap-4 py-4">
        <span className={cn("truncate text-foreground", mono ? "font-mono text-sm" : "text-base")}>{row.label}</span><span className="shrink-0 text-base font-semibold text-foreground tabular-nums">{number(row.value)}</span>
      </li>)}</ul>}
  </section>
}

function RangeSheet({ open, onOpenChange, value, onApply }: { open: boolean; onOpenChange: (open: boolean) => void; value: Range; onApply: (r: Range) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => { if (open) setDraft(value) }, [open, value])
  const today = iso(new Date())
  const problem = useMemo(() => {
    if (draft.preset !== "custom") return ""
    if (!draft.start || !draft.end) return "Pick a start and end date."
    if (draft.start > draft.end) return "The start date must be before the end date."
    if (draft.end > today) return "The end date can't be in the future."
    if (dayCount(draft.start, draft.end) > 366) return "Pick a range of one year or less."
    return ""
  }, [draft, today])
  const options: { id: Preset; label: string }[] = [...PRESETS, { id: "custom", label: "Custom range" }]

  return <BottomSheet open={open} onOpenChange={onOpenChange} title="Date range">
    <div role="radiogroup" aria-label="Date range" className="divide-y">
      {options.map((o) => {
        const checked = draft.preset === o.id
        return <button key={o.id} type="button" role="radio" aria-checked={checked} onClick={() => setDraft(o.id === "custom" ? { ...draft, preset: "custom" } : presetRange(o.id))} className="flex min-h-13 w-full items-center justify-between gap-3 px-1 py-3 text-left text-base!">
          <span className={cn("text-foreground", checked && "font-semibold")}>{o.label}</span>
          <span className={cn("grid size-6 place-items-center rounded-full border-2", checked ? "border-[#3f51f5]" : "border-muted-foreground/40")}>{checked && <span className="size-3 rounded-full" style={{ background: BLUE }} />}</span>
        </button>
      })}
    </div>
    {draft.preset === "custom" && <div className="mt-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm text-muted-foreground">Start date
          <input type="date" value={draft.start} max={today} onChange={(e) => setDraft({ ...draft, start: e.target.value })} className="mt-1.5 h-13 w-full rounded-2xl border bg-background px-3 text-base text-foreground focus:border-[#3f51f5] focus:outline-none focus:ring-1 focus:ring-[#3f51f5]" />
        </label>
        <label className="text-sm text-muted-foreground">End date
          <input type="date" value={draft.end} max={today} onChange={(e) => setDraft({ ...draft, end: e.target.value })} className="mt-1.5 h-13 w-full rounded-2xl border bg-background px-3 text-base text-foreground focus:border-[#3f51f5] focus:outline-none focus:ring-1 focus:ring-[#3f51f5]" />
        </label>
      </div>
      <p className={cn("mt-2 text-sm", problem ? "text-destructive" : "text-muted-foreground")}>{problem || `${dayCount(draft.start, draft.end)} ${dayCount(draft.start, draft.end) === 1 ? "day" : "days"}`}</p>
    </div>}
    <div className="mt-5 grid grid-cols-2 gap-3">
      <Button variant="outline" className="h-13 rounded-2xl text-base" onClick={() => onOpenChange(false)}>Cancel</Button>
      <Button className="h-13 rounded-2xl text-base" disabled={!!problem} onClick={() => onApply(draft)}>Apply</Button>
    </div>
  </BottomSheet>
}
