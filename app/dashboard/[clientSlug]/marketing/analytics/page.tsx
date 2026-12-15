"use client"

import { useCallback, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { Button } from "@/components/ui/button"

type Connection = { connected: boolean; resourceId?: string; resourceLabel?: string }
type Option = { id: string; label: string }
type Report = { property: string; current: number[]; previous: number[]; daily: { label: string; value: number }[]; sources: { label: string; value: number }[]; pages: { label: string; value: number }[] }

export default function WebsiteAnalyticsPage() {
  const { company, isAdmin } = useCompanyPage()
  const { user } = useAuth()
  const pathname = usePathname()
  const [connection, setConnection] = useState<Connection | null>(null)
  const [options, setOptions] = useState<Option[]>([])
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
      setEmail(data.websiteAnalyticsEmail?.email || "")
      setEmailEnabled(data.websiteAnalyticsEmail?.enabled === true)
      if (ga?.connected && !ga.resourceId && isAdmin) {
        const list = await request(`${base}&service=ga4&list=1`)
        setOptions(list.options)
      }
      if (ga?.connected && ga.resourceId) setReport(await request(`/api/google/website-analytics?companyId=${encodeURIComponent(company.id)}&days=${days}`))
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't load analytics.") }
    finally { setLoading(false) }
  }, [user, request, base, company.id, days, isAdmin])
  useEffect(() => { void load() }, [load])
  async function connect() {
    setBusy(true); setError("")
    try {
      const data = await request("/api/google/connect", { method: "POST", body: JSON.stringify({ companyId: company.id, service: "ga4", returnTo: pathname }) })
      window.location.assign(data.url)
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't connect Google."); setBusy(false) }
  }
  async function pick(id: string) {
    const option = options.find((item) => item.id === id)
    if (!option) return
    setBusy(true); setError("")
    try {
      await request("/api/google/resources", { method: "POST", body: JSON.stringify({ companyId: company.id, service: "ga4", resourceId: option.id, resourceLabel: option.label }) })
      await load()
    } catch (err) { setError(err instanceof Error ? err.message : "Couldn't select property.") }
    finally { setBusy(false) }
  }
  async function changeProperty() {
    setBusy(true); setError("")
    try { const result = await request(`${base}&service=ga4&list=1`); setOptions(result.options); setReport(null); setConnection((current) => current ? { ...current, resourceId: undefined } : current) }
    catch (err) { setError(err instanceof Error ? err.message : "Couldn't list properties.") }
    finally { setBusy(false) }
  }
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
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">Website analytics</h1><p className="mt-1 text-sm text-muted-foreground">See how your website is performing with Google Analytics.</p></div>{report && <select aria-label="Reporting period" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-9 rounded-md border bg-background px-3 text-sm"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select>}</div>
    {error && <div role="alert" className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">{error} <button className="ml-2 underline" onClick={() => void load()}>Try again</button></div>}
    {loading ? <div aria-busy="true" className="h-48 animate-pulse rounded-xl bg-muted/50" /> : !connection?.connected ? <div className="rounded-xl border p-6"><h2 className="font-semibold">Connect Google Analytics</h2><p className="mt-2 text-sm text-muted-foreground">{isAdmin ? "Connect the Google account that has access to this company's GA4 property." : "Your VisualCNS team can connect your website analytics here."}</p>{isAdmin && <Button className="mt-4" disabled={busy} onClick={() => void connect()}>Connect Google Analytics</Button>}</div> : !connection.resourceId ? <div className="rounded-xl border p-6"><h2 className="font-semibold">Choose a Google Analytics property</h2><p className="mt-2 text-sm text-muted-foreground">{isAdmin ? "Select the property for this company's website." : "Your VisualCNS team will finish connecting your website."}</p>{isAdmin && <><select aria-label="Google Analytics property" defaultValue="" disabled={busy} onChange={(e) => void pick(e.target.value)} className="mt-4 max-w-full rounded-md border bg-background p-2 text-sm"><option value="" disabled>Select a property</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>{options.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No properties found. Check that this Google account has access.</p>}<Button variant="ghost" className="ml-2 mt-4" disabled={busy} onClick={() => void connect()}>Connect another account</Button></>}</div> : report && <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-4 py-3 text-sm"><div><span className="font-medium">{company.website || report.property}</span><span className="ml-3 text-muted-foreground">Connected to Google Analytics</span></div>{isAdmin && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void changeProperty()}>Change property</Button>}</div>
      <div className="grid gap-3 sm:grid-cols-3">{["Visitors", "Page views", "Key events"].map((label, i) => { const value = report.current[i] || 0; const before = report.previous[i] || 0; const delta = before ? ((value - before) / before * 100) : null; return <div key={label} className="rounded-xl border p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{number(value)}</p><p className="mt-1 text-xs text-muted-foreground">{delta === null ? "No previous data" : `${delta >= 0 ? "+" : ""}${delta.toFixed(1)}% vs previous period`}</p></div> })}</div>
      <section><h2 className="font-semibold">Visitors over time</h2><p className="mt-1 text-sm text-muted-foreground">Daily users; totals may include people who visited on multiple days.</p>{report.daily.length ? <div className="mt-4 h-56 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={report.daily}><CartesianGrid vertical={false} strokeDasharray="3 3" /><XAxis dataKey="label" tickFormatter={date} minTickGap={35} fontSize={12} /><YAxis allowDecimals={false} width={45} fontSize={12} /><Tooltip labelFormatter={(label) => date(String(label))} /><Line type="monotone" dataKey="value" name="Visitors" stroke="var(--chart-1)" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div> : <p className="py-12 text-sm text-muted-foreground">No visitor data for this period.</p>}</section>
      <div className="grid gap-8 md:grid-cols-2">{[{ title: "Where visitors come from", suffix: "sessions", rows: report.sources }, { title: "Most visited pages", suffix: "views", rows: report.pages }].map((section) => <section key={section.title}><h2 className="font-semibold">{section.title}</h2>{section.rows.length ? section.rows.map((row) => <div key={row.label} className="flex justify-between gap-4 border-b py-3 text-sm"><span className="truncate">{row.label}</span><span className="shrink-0 tabular-nums text-muted-foreground">{number(row.value)} {section.suffix}</span></div>) : <p className="py-4 text-sm text-muted-foreground">No data for this period.</p>}</section>)}</div>
      {isAdmin && <section className="space-y-3 rounded-xl border p-4"><div><h2 className="font-semibold">Monthly email report</h2><p className="mt-1 text-sm text-muted-foreground">Send the client a summary of the last 30 days on the first of each month.</p></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={emailEnabled} onChange={(e) => { setEmailEnabled(e.target.checked); setSaved(false) }} />Send monthly reports</label><div className="flex flex-wrap gap-2"><input aria-label="Report recipient email" type="email" placeholder="client@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setSaved(false) }} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm" /><Button size="sm" disabled={busy} onClick={() => void saveEmail()}>Save</Button></div>{saved && <p role="status" className="text-sm text-muted-foreground">Email settings saved.</p>}</section>}
      <p className="text-xs text-muted-foreground">Data through yesterday, in the Google Analytics property’s time zone. Key events require configuration in Google Analytics.</p>
    </>}
  </div>
}
