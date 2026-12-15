"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { Button } from "@/components/ui/button"

type Connection = { connected: boolean; resourceId?: string; resourceLabel?: string }
type Report = { property: string; current: number[]; previous: number[]; daily: { label: string; value: number }[]; sources: { label: string; value: number }[]; pages: { label: string; value: number }[] }

export default function WebsiteAnalyticsPage() {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const [connection, setConnection] = useState<Connection | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [report, setReport] = useState<Report | null>(null)
  const [days, setDays] = useState(30)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState("")
  const [emailEnabled, setEmailEnabled] = useState(false)
  const [saved, setSaved] = useState(false)
  const request = useCallback(async (url: string, init: RequestInit = {}) => {
    if (!user) throw new Error("Please sign in to view analytics.")
    const token = await user.getIdToken()
    const response = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || "Couldn't load analytics.")
    return data
  }, [user])
  const base = `/api/google/resources?companyId=${encodeURIComponent(company.id)}`
  const load = useCallback(async () => {
    if (!user) { setLoading(false); return }
    setLoading(true); setError(""); setReport(null)
    try {
      const data = await request(base)
      const ga = data.connections.find((item: { service: string }) => item.service === "ga4") as Connection
      setConnection(ga)
      setCanManage(data.canManage === true)
      setEmail(data.websiteAnalyticsEmail?.email || "")
      setEmailEnabled(data.websiteAnalyticsEmail?.enabled === true)
      if (ga?.connected && ga.resourceId) setReport(await request(`/api/google/website-analytics?companyId=${encodeURIComponent(company.id)}&days=${days}`))
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't load analytics.") }
    finally { setLoading(false) }
  }, [user, request, base, company.id, days])
  useEffect(() => { void load() }, [load])
  async function saveEmail() {
    setBusy(true); setError(""); setSaved(false)
    try {
      await request("/api/google/website-analytics", { method: "POST", body: JSON.stringify({ companyId: company.id, enabled: emailEnabled, email }) })
      setSaved(true)
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't save email settings.") }
    finally { setBusy(false) }
  }
  const number = (n?: number) => new Intl.NumberFormat("en-US").format(n || 0)
  const date = (value: string) => value.length === 8 ? `${value.slice(4, 6)}/${value.slice(6, 8)}` : value
  return <div className="mx-auto mt-5 w-full max-w-6xl space-y-6 pb-10">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">Website analytics</h1></div>{report && <select aria-label="Reporting period" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-9 rounded-md border bg-background px-3 text-sm"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select>}</div>
    {error && <div role="alert" className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">{error} <button className="ml-2 underline" onClick={() => void load()}>Try again</button></div>}
    {loading ? <div aria-busy="true" className="h-48 animate-pulse rounded-xl bg-muted/50" /> : !connection?.connected || !connection.resourceId ? <div className="rounded-xl border p-6"><p className="text-sm text-muted-foreground">{canManage ? (connection?.connected ? "Choose your website in Plugins to see your numbers." : "Connect Google Analytics in Plugins to see your numbers.") : "Analytics isn't connected yet. Ask a company admin to set it up."}</p>{canManage && <Button asChild className="mt-4"><Link href={sectionHref("plugins")}>Go to Plugins</Link></Button>}</div> : report && <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-4 py-3 text-sm"><div><span className="font-medium">{company.website || report.property}</span><span className="ml-3 text-muted-foreground">Connected to Google Analytics</span></div>{canManage && <Button asChild size="sm" variant="ghost"><Link href={sectionHref("plugins")}>Manage in Plugins</Link></Button>}</div>
      <div className="grid gap-3 sm:grid-cols-3">{["Visitors", "Page views", "Key events"].map((label, i) => { const value = report.current[i] || 0; const before = report.previous[i] || 0; const delta = before ? ((value - before) / before * 100) : null; return <div key={label} className="rounded-xl border p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{number(value)}</p><p className="mt-1 text-xs text-muted-foreground">{delta === null ? "No previous data" : `${delta >= 0 ? "+" : ""}${delta.toFixed(1)}% vs previous period`}</p></div> })}</div>
      <section><h2 className="font-semibold">Visitors over time</h2>{report.daily.length ? <div className="mt-4 h-56 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={report.daily}><CartesianGrid vertical={false} strokeDasharray="3 3" /><XAxis dataKey="label" tickFormatter={date} minTickGap={35} fontSize={12} /><YAxis allowDecimals={false} width={45} fontSize={12} /><Tooltip labelFormatter={(label) => date(String(label))} /><Line type="monotone" dataKey="value" name="Visitors" stroke="var(--chart-1)" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div> : <p className="py-12 text-sm text-muted-foreground">No visitor data for this period.</p>}</section>
      <div className="grid gap-8 md:grid-cols-2">{[{ title: "Where visitors come from", suffix: "sessions", rows: report.sources }, { title: "Most visited pages", suffix: "views", rows: report.pages }].map((section) => <section key={section.title}><h2 className="font-semibold">{section.title}</h2>{section.rows.length ? section.rows.map((row) => <div key={row.label} className="flex justify-between gap-4 border-b py-3 text-sm"><span className="truncate">{row.label}</span><span className="shrink-0 tabular-nums text-muted-foreground">{number(row.value)} {section.suffix}</span></div>) : <p className="py-4 text-sm text-muted-foreground">No data for this period.</p>}</section>)}</div>
      {canManage && <section className="space-y-3 rounded-xl border p-4"><div><h2 className="font-semibold">Monthly email report</h2><p className="mt-1 text-sm text-muted-foreground">Send a website performance summary on the first of each month.</p></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={emailEnabled} onChange={(e) => { setEmailEnabled(e.target.checked); setSaved(false) }} />Send monthly reports</label><div className="flex flex-wrap gap-2"><input aria-label="Report recipient email" type="email" placeholder="client@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setSaved(false) }} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm" /><Button size="sm" disabled={busy} onClick={() => void saveEmail()}>Save</Button></div>{saved && <p role="status" className="text-sm text-muted-foreground">Email settings saved.</p>}</section>}
      
    </>}
  </div>
}
