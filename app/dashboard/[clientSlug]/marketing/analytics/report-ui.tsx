"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { PluginSetupCard } from "@/components/company/plugin-setup-card"
import { usePluginConnection } from "@/components/company/use-plugin-connection"
import { Button } from "@/components/ui/button"
import { BottomSheet } from "@/components/ui/bottom-sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PLUGINS, type GoogleWebsitePluginKey } from "@/lib/plugins"
import { cn } from "@/lib/utils"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

type Row = { label: string; value: number }
export type Report = { name?: string; property: string; startDate: string; endDate: string; current: number[]; previous: number[]; daily: Row[]; sources: Row[]; pages: Row[] }
type Preset = "today" | "yesterday" | "7" | "30" | "90" | "month" | "lastMonth" | "custom"
export type Range = { preset: Preset; start: string; end: string }

const BLUE = "#3f51f5"
export const PRESETS: { id: Exclude<Preset, "custom">; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
  { id: "month", label: "This month" },
  { id: "lastMonth", label: "Last month" },
]

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const addDays = (d: Date, n: number) => { const c = new Date(d); c.setDate(c.getDate() + n); return c }
const parse = (v: string) => { const [y, m, d] = v.split("-").map(Number); return new Date(y, m - 1, d) }
const dayCount = (start: string, end: string) => Math.round((parse(end).getTime() - parse(start).getTime()) / 86_400_000) + 1

export function presetRange(preset: Exclude<Preset, "custom">): Range {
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

export function rangeText(start: string, end: string) {
  const a = parse(start), b = parse(end)
  const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  if (start === end) return `${day(b)} ${b.getFullYear()}`
  return a.getFullYear() === b.getFullYear() ? `${day(a)} – ${day(b)} ${b.getFullYear()}` : `${day(a)} ${a.getFullYear()} – ${day(b)} ${b.getFullYear()}`
}

export const gaDate = (v: string) => v.length === 8 ? new Date(Number(v.slice(0, 4)), Number(v.slice(4, 6)) - 1, Number(v.slice(6, 8))) : null
const shortDate = (v: string) => gaDate(v)?.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) ?? v
export const number = (n?: number) => new Intl.NumberFormat("en-US").format(n || 0)

export type AnalyticsConnection = { connected: boolean; ready: boolean; canManage: boolean; website?: string }

export function AnalyticsSetupCard({ connection, request, onReady, service = "ga4" }: { connection: AnalyticsConnection; request: ReturnType<typeof useAnalytics>["request"]; onReady: () => void; service?: GoogleWebsitePluginKey }) {
  const { company } = useCompanyPage()
  const { connect, connecting, justConnected } = usePluginConnection(service, company.id)
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<{ id: string; label: string }[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (justConnected && connection.canManage && connection.connected) setOpen(true)
  }, [justConnected, connection.canManage, connection.connected])

  useEffect(() => {
    if (!open) return
    let active = true
    setOptions(null)
    setError("")
    request(`/api/google/resources?companyId=${encodeURIComponent(company.id)}&service=${service}&list=1`)
      .then((data) => { if (active) setOptions(data.options) })
      .catch((error) => { if (active) setError(error instanceof Error ? error.message : "Couldn’t load your websites. Try again.") })
    return () => { active = false }
  }, [open, request, company.id, service])

  async function saveWebsite(id: string) {
    const website = options?.find((option) => option.id === id)
    if (!website) return
    setSaving(true)
    setError("")
    try {
      await request("/api/google/resources", {
        method: "POST",
        body: JSON.stringify({ companyId: company.id, service, resourceId: website.id, resourceLabel: website.label }),
      })
      setOpen(false)
      onReady()
    } catch (error) {
      setError(error instanceof Error ? error.message : "Couldn’t save the website.")
    } finally {
      setSaving(false)
    }
  }

  return <>
    <PluginSetupCard
      plugin={service}
      title={connection.connected ? "Choose a website to track" : undefined}
      description={connection.canManage ? undefined : `Ask a company admin to finish setting up ${PLUGINS[service].name}.`}
      onClick={connection.canManage ? (connection.connected ? () => setOpen(true) : connect) : undefined}
      busy={connecting}
    />
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Choose a website</DialogTitle>
          <DialogDescription>Pick the website you want to track with {PLUGINS[service].name}.</DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {options?.length ? (
          <Select value="" disabled={saving || connecting} onValueChange={(id) => void saveWebsite(id)}>
            <SelectTrigger aria-label="Website" className="w-full"><SelectValue placeholder="Select a website" /></SelectTrigger>
            <SelectContent>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}</SelectContent>
          </Select>
        ) : !error && <p role="status" className="text-sm text-muted-foreground">{options ? "No websites found in this Google account." : "Loading websites…"}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving || connecting} onClick={connect}>Switch Google account</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>
}

export function useAnalytics() {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  const analytics = sectionHref("analytics")
  const [path, query] = analytics.split("?")
  const reportsHref = (id?: string) => path + "/reports" + (id ? "/" + id : "") + (query ? "?" + query : "")
  const api = `/api/google/website-analytics/reports?companyId=${encodeURIComponent(company.id)}`

  const request = useCallback(async (url: string, init: RequestInit = {}) => {
    if (!user) throw new Error("Please sign in to view analytics.")
    const token = await user.getIdToken()
    const response = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || "Couldn't load analytics.")
    return data
  }, [user])

  const loadConnection = useCallback(async (service: GoogleWebsitePluginKey = "ga4"): Promise<AnalyticsConnection> => {
    const data = await request(`/api/google/resources?companyId=${encodeURIComponent(company.id)}`) as {
      canManage: boolean
      connections: { service: string; connected: boolean; resourceId?: string; resourceLabel?: string }[]
    }
    const connection = data.connections.find((item) => item.service === service)
    return {
      connected: connection?.connected === true,
      ready: Boolean(connection?.connected && connection.resourceId),
      canManage: data.canManage === true,
      website: connection?.resourceLabel || connection?.resourceId,
    }
  }, [company.id, request])

  async function createReport(range: Range) {
    setCreating(true)
    try {
      const { id } = await request(`${api}&start=${range.start}&end=${range.end}`, { method: "POST" })
      router.push(reportsHref(id))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create report.")
    } finally {
      setCreating(false)
    }
  }

  async function updateReport(id: string, name?: string) {
    try {
      return await request(`${api}&id=${encodeURIComponent(id)}`, name === undefined
        ? { method: "DELETE" }
        : { method: "PATCH", body: JSON.stringify({ name }) })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update report.")
      throw error
    }
  }

  return { request, api, reportsHref, createReport, creating, updateReport, loadConnection }
}

/** `exported` leaves out what the company has no numbers for, since a report is read by others. */
export function ReportMetrics({ report, sectionId, exported = false }: { report: Report; exported?: boolean; sectionId?: (section: "metrics" | "traffic" | "sources" | "pages") => string }) {
  return <>
    <VisitorsCard report={report} id={sectionId?.("traffic")} exported={exported} />
    <div id={sectionId?.("metrics")} className={cn("grid gap-3", (!exported || report.current[2] > 0) && "grid-cols-2")}>
      <div className="rounded-xl bg-card p-5 shadow-sm">
        <p className="text-base! text-muted-foreground">Page views</p>
        <div className="mt-2 text-4xl leading-none font-bold text-foreground tabular-nums">{number(report.current[1])}</div>
        <p className="mt-2 text-sm! text-muted-foreground">{report.current[0] ? `${(report.current[1] / report.current[0]).toFixed(1)} per visitor` : "No visitors"}</p>
      </div>
      {(!exported || report.current[2] > 0) && <div className="rounded-xl bg-card p-5 shadow-sm">
        <p className="text-base! text-muted-foreground">Key events</p>
        <div className="mt-2 text-4xl leading-none font-bold text-foreground tabular-nums">{number(report.current[2])}</div>
        {report.current[2] ? <p className="mt-2 text-sm! text-muted-foreground"><Change now={report.current[2]} before={report.previous[2]} /></p>
          : <a href="https://support.google.com/analytics/answer/13128484" target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm! font-medium" style={{ color: BLUE }}>Configure key events</a>}
      </div>}
    </div>
    {(!exported || report.sources.length > 0) && <ListCard id={sectionId?.("sources")} title="Sources" unit="Sessions" rows={report.sources} bars />}
    {(!exported || report.pages.length > 0) && <ListCard id={sectionId?.("pages")} title="Pages" unit="Views" rows={report.pages} mono />}
  </>
}

function Change({ now, before }: { now: number; before?: number }) {
  if (!before) return <>No earlier data</>
  const pct = (now - before) / before * 100
  return <>{pct >= 0 ? "+" : ""}{pct.toFixed(0)}% vs previous period</>
}

function VisitorsCard({ report, id, exported }: { report: Report; id?: string; exported: boolean }) {
  const data = report.daily
  const last = data.length - 1
  const before = report.previous[0]
  return <section id={id} className="rounded-xl bg-card p-5 shadow-sm sm:p-6">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-base! text-muted-foreground">Visitors</p>
        <div className="mt-1 text-5xl leading-none font-bold tracking-tight text-foreground tabular-nums">{number(report.current[0])}</div>
      </div>
      {(!exported || before > 0) && <span className="rounded-md bg-muted px-3 py-1.5 text-sm text-muted-foreground"><Change now={report.current[0]} before={before} /></span>}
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

function ListCard({ id, title, unit, rows, bars, mono }: { id?: string; title: string; unit: string; rows: Row[]; bars?: boolean; mono?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return <section id={id} className="rounded-xl bg-card p-5 shadow-sm sm:p-6">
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

export function RangeSheet({ open, onOpenChange, value, onApply, submitLabel = "Apply" }: { submitLabel?: string; open: boolean; onOpenChange: (open: boolean) => void; value: Range; onApply: (r: Range) => void }) {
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
          <input type="date" value={draft.start} max={today} onChange={(e) => setDraft({ ...draft, start: e.target.value })} className="mt-1.5 h-13 w-full rounded-lg border bg-background px-3 text-base text-foreground focus:border-[#3f51f5] focus:outline-none focus:ring-1 focus:ring-[#3f51f5]" />
        </label>
        <label className="text-sm text-muted-foreground">End date
          <input type="date" value={draft.end} max={today} onChange={(e) => setDraft({ ...draft, end: e.target.value })} className="mt-1.5 h-13 w-full rounded-lg border bg-background px-3 text-base text-foreground focus:border-[#3f51f5] focus:outline-none focus:ring-1 focus:ring-[#3f51f5]" />
        </label>
      </div>
      <p className={cn("mt-2 text-sm", problem ? "text-destructive" : "text-muted-foreground")}>{problem || `${dayCount(draft.start, draft.end)} ${dayCount(draft.start, draft.end) === 1 ? "day" : "days"}`}</p>
    </div>}
    <div className="mt-5 grid grid-cols-2 gap-3">
      <Button variant="outline" className="h-13 rounded-lg text-base" onClick={() => onOpenChange(false)}>Cancel</Button>
      <Button className="h-13 rounded-lg text-base" disabled={!!problem} onClick={() => onApply(draft)}>{submitLabel}</Button>
    </div>
  </BottomSheet>
}
