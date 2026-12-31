"use client"

import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { addDays, addMonths, addYears, differenceInCalendarDays, format, parseISO, startOfDay, startOfMonth, startOfYear } from "date-fns"
import { useSearchParams } from "next/navigation"
import { AdminBreadcrumb } from "@/components/dashboard/admin-breadcrumb"

import { AnalyticsDatePicker, analyticsDateBounds, DEFAULT_ANALYTICS_DATE_RANGE, type AnalyticsDateRange } from "@/components/dashboard/analytics-date-picker"
import { useFilterBar } from "@/components/dashboard/filter-bar"
import { TableFilterBar } from "@/components/dashboard/table-filter-bar"
import { FinanceSummary, OutstandingInvoices } from "@/components/dashboard/home-overview"
import { TrafficAnalytics } from "@/components/dashboard/traffic-analytics"
import { SectionNav } from "@/components/company/section-nav"
import { ArrowRight } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts"

import { ChartContainer } from "@/components/ui/chart"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useIsMobile } from "@/hooks/use-mobile"
import { formatMoney, getInvoices, type Invoice } from "@/lib/billing"

function positiveAmount(value: number | undefined) {
  return Number.isFinite(value) ? Math.max(0, Math.round(value ?? 0)) : 0
}

/** Paid status is authoritative for older invoices with no amountPaid field. */
function collectedAmount(invoice: Invoice) {
  const total = positiveAmount(invoice.amount)
  return invoice.status === "paid" ? total : Math.min(total, positiveAmount(invoice.amountPaid))
}

function outstandingAmount(invoice: Invoice) {
  if (invoice.status !== "sent" && invoice.status !== "overdue") return 0
  return Math.max(0, positiveAmount(invoice.amount) - collectedAmount(invoice))
}

function issuedDate(invoice: Invoice): Date | null {
  const issued = invoice.issuedOn ? parseISO(invoice.issuedOn) : null
  if (issued && !Number.isNaN(issued.getTime())) return issued
  const created = invoice.createdAt?.toMillis?.()
  return created ? new Date(created) : null
}

function clientName(invoice: Invoice) {
  return invoice.client?.trim() || invoice.billTo?.name?.trim() || "Unknown client"
}

function compactMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(amount / 100)
  } catch {
    return formatMoney(amount, currency)
  }
}

function AnalyticsLoading() {
  return (
    <div role="status" aria-label="Loading platform analytics" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2"><Skeleton className="h-8 w-52" /><Skeleton className="h-4 w-72 max-w-full" /></div>
        <Skeleton className="h-9 w-40" />
      </div>
      <Skeleton className="h-36 w-full rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.9fr)]"><Skeleton className="h-80 rounded-2xl" /><Skeleton className="h-80 rounded-2xl" /></div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  )
}

const ANALYTICS_TABS = [
  { key: "finance", label: "Finance" },
  { key: "traffic", label: "Traffic" },
] as const

export default function PlatformAnalyticsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-4 sm:px-6">
      <div className="mb-5"><AdminBreadcrumb title="Analytics" /></div>
      <Suspense fallback={<AnalyticsLoading />}><AnalyticsTabs /></Suspense>
    </main>
  )
}

function AnalyticsTabs() {
  const tab = useSearchParams().get("tab") === "traffic" ? "traffic" : "finance"
  return (
    <>
      <SectionNav sections={ANALYTICS_TABS} active={tab} href={(key) => key === "traffic" ? "/admin/analytics?tab=traffic" : "/admin/analytics"} className="mb-6 border-b border-border px-0 md:px-0" />
      {tab === "traffic" ? <TrafficAnalytics /> : <FinanceAnalytics />}
    </>
  )
}

function FinanceAnalytics() {
  const isMobile = useIsMobile()
  // Phones fit the whole chart on screen, with fewer dates under it.
  const maxLabels = isMobile ? 4 : 12
  const [invoices, setInvoices] = useState<Invoice[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [currency, setCurrency] = useState("")
  const [range, setRange] = useState<AnalyticsDateRange>(DEFAULT_ANALYTICS_DATE_RANGE)
  // "" is every client; otherwise one client's companyId.
  const [clientId, setClientId] = useState("")
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    setError(null)
    try {
      const nextInvoices = await getInvoices()
      setInvoices(nextInvoices)
      setNow(Date.now())
    } catch (loadError) {
      console.error("Error loading platform analytics:", loadError)
      setError("Couldn't load invoice analytics. Try again.")
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const currencyOptions = useMemo(() => {
    const codes = new Set<string>()
    for (const invoice of invoices ?? []) {
      if (invoice.status === "void") continue
      codes.add((invoice.currency || "USD").toUpperCase())
    }
    return [...codes].sort((a, b) => a === "NGN" ? -1 : b === "NGN" ? 1 : a.localeCompare(b))
  }, [invoices])
  const selectedCurrency = currencyOptions.includes(currency) ? currency : currencyOptions[0] || "NGN"
  const { start, end } = analyticsDateBounds(range, now)

  // Every client with an issued invoice, by name.
  const clientOptions = useMemo(() => {
    const names = new Map<string, string>()
    for (const invoice of invoices ?? []) {
      if (invoice.status === "draft" || invoice.status === "void" || !invoice.companyId) continue
      if (!names.has(invoice.companyId)) names.set(invoice.companyId, clientName(invoice))
    }
    return [...names].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
  }, [invoices])
  const selectedClient = clientOptions.find((option) => option.id === clientId) ?? null

  const { results: matchingInvoices, bar } = useFilterBar({
    items: invoices ?? [],
    search: (invoice) => [invoice.title, invoice.invoiceNumber, clientName(invoice), invoice.billTo?.name],
  })

  // Apply the search, currency, date, and client filters.
  const scopedInvoices = useMemo(() => matchingInvoices.filter((invoice) => {
    if (invoice.status === "draft" || invoice.status === "void") return false
    if (selectedClient && invoice.companyId !== selectedClient.id) return false
    if ((invoice.currency || "USD").toUpperCase() !== selectedCurrency) return false
    if (start === null) return true
    const date = issuedDate(invoice)?.getTime()
    return date !== undefined && date >= start && date <= end
  }), [matchingInvoices, selectedClient, selectedCurrency, start, end])

  const summary = useMemo(() => scopedInvoices.reduce((totals, invoice) => {
    totals.invoiced += positiveAmount(invoice.amount)
    totals.collected += collectedAmount(invoice)
    return totals
  }, { invoiced: 0, collected: 0 }), [scopedInvoices])

  const chartData = useMemo(() => {
    if (!scopedInvoices.length) return []
    const dates = scopedInvoices.map(issuedDate).filter((date): date is Date => date !== null)
    if (!dates.length) return []
    const earliest = dates.reduce((first, date) => date < first ? date : first, dates[0])
    const latest = dates.reduce((last, date) => date > last ? date : last, dates[0])
    const first = start === null ? earliest : new Date(start)
    const last = new Date(start === null ? Math.max(end, latest.getTime()) : end)
    const span = differenceInCalendarDays(last, first)
    const floor = span <= 31 ? startOfDay : span <= 730 ? startOfMonth : startOfYear
    const advance = span <= 31 ? addDays : span <= 730 ? addMonths : addYears
    const labelFormat = span <= 31 ? "MMM d" : span <= 730 ? "MMM yy" : "yyyy"
    const buckets = new Map<number, { label: string; collected: number; outstanding: number }>()
    for (let date = floor(first); date <= last; date = advance(date, 1)) {
      buckets.set(date.getTime(), { label: format(date, labelFormat), collected: 0, outstanding: 0 })
    }
    for (const invoice of scopedInvoices) {
      const date = issuedDate(invoice)
      if (!date) continue
      const bucket = buckets.get(floor(date).getTime())
      if (!bucket) continue
      bucket.collected += collectedAmount(invoice)
      bucket.outstanding += outstandingAmount(invoice)
    }
    return [...buckets.values()]
  }, [scopedInvoices, start, end])

  return (
    <section aria-label="Finance analytics">
      <TableFilterBar {...bar} placeholder="Search invoices">
          <Select value={selectedClient ? selectedClient.id : "all"} onValueChange={(value) => setClientId(value === "all" ? "" : value)}>
            <SelectTrigger aria-label="Client" className="min-w-40 max-w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All clients</SelectItem>
              {clientOptions.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={selectedCurrency} onValueChange={setCurrency}>
            <SelectTrigger aria-label="Currency" className="min-w-24"><SelectValue /></SelectTrigger>
            <SelectContent>{(currencyOptions.length ? currencyOptions : [selectedCurrency]).map((code) => <SelectItem key={code} value={code}>{code}</SelectItem>)}</SelectContent>
          </Select>
          <AnalyticsDatePicker value={range} onChange={setRange} />
      </TableFilterBar>
      {invoices === null ? (error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 text-destructive"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div>
      ) : <AnalyticsLoading />) : (
        <div className="mt-4 space-y-6">
          <FinanceSummary invoiced={summary.invoiced} collected={summary.collected} currency={selectedCurrency} />
          {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 text-destructive"><span>{error}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Retry</Button></div>}

          {invoices && invoices.length === 0 ? (
            <section className="py-4">
              <h2 className="surface-section-label">No invoices yet</h2>
              <p className="mt-2 surface-body">Create an invoice to start tracking what VisualCNS has billed and collected.</p>
              <Button asChild className="mt-5"><Link href="/admin/invoices/new">Create invoice <ArrowRight className="size-4" /></Link></Button>
            </section>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.9fr)]">
              <section aria-labelledby="invoice-trend-heading" className="min-w-0">
                <h2 id="invoice-trend-heading" className="surface-section-label">Invoices by issue date</h2>
                {chartData.length ? (
                  <>
                    <div className="mt-6 overflow-x-auto">
                      <ChartContainer config={{ collected: { label: "Collected", color: "var(--chart-1)" }, outstanding: { label: "Outstanding", color: "var(--chart-3)" } }} className="surface-caption h-64 aspect-auto w-full" style={{ minWidth: isMobile ? 0 : Math.max(520, chartData.length * 54) }}>
                        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
                          <CartesianGrid vertical={false} strokeDasharray="3 3" />
                          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} interval={chartData.length > maxLabels ? Math.ceil(chartData.length / maxLabels) - 1 : 0} />
                          <YAxis tickLine={false} axisLine={false} width={64} tickFormatter={(value: number) => compactMoney(value, selectedCurrency)} />
                          <Tooltip cursor={{ fill: "var(--muted)" }} content={({ active, payload, label }) => active && payload?.length ? <div className="rounded-lg border border-border bg-card surface-caption px-3 py-2 shadow-sm"><p className="surface-title mb-1">{label}</p>{payload.map((item) => <p key={String(item.dataKey)} className="flex justify-between gap-4"><span>{item.dataKey === "collected" ? "Collected" : "Outstanding"}</span><strong className="tabular-nums">{formatMoney(Number(item.value) || 0, selectedCurrency)}</strong></p>)}</div> : null} />
                          <Bar dataKey="collected" stackId="invoice" fill="var(--chart-1)" maxBarSize={36} />
                          <Bar dataKey="outstanding" stackId="invoice" fill="var(--chart-3)" maxBarSize={36} />
                        </BarChart>
                      </ChartContainer>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 surface-caption"><span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-[var(--chart-1)]" />Collected</span><span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-[var(--chart-3)]" />Outstanding</span></div>
                  </>
                ) : <div className="mt-3 surface-body">No issued invoices in this selection.</div>}
              </section>

              <OutstandingInvoices invoices={scopedInvoices} onRefresh={load} />
            </div>
          )}
        </div>
      )}
    </section>
  )
}
