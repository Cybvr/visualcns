"use client"

import { useEffect, useState } from "react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AnalyticsSetupCard, number, useAnalytics, type AnalyticsConnection } from "./report-ui"

type SearchResult = { label: string; clicks: number; impressions: number }
type SearchPerformance = { summary: { label: string; value: string }[]; queries: SearchResult[]; pages: SearchResult[] }

export function SeoAnalytics() {
  const { company } = useCompanyPage()
  const { loadConnection, request } = useAnalytics()
  const [connection, setConnection] = useState<AnalyticsConnection | null>(null)
  const [performance, setPerformance] = useState<SearchPerformance | null>(null)
  const [error, setError] = useState("")
  const [revision, setRevision] = useState(0)
  const reload = () => setRevision((current) => current + 1)

  useEffect(() => {
    let active = true
    setError("")
    setConnection(null)
    setPerformance(null)
    void (async () => {
      try {
        const status = await loadConnection("searchConsole")
        if (!active) return
        setConnection(status)
        if (!status.ready) return
        const data: SearchPerformance = await request(`/api/google/resources?companyId=${encodeURIComponent(company.id)}&service=searchConsole&summary=1`)
        if (active && data.queries && data.pages) setPerformance(data)
        else if (active) setConnection({ ...status, ready: false })
      } catch (error) {
        if (active) setError(error instanceof Error ? error.message : "Couldn’t load search performance.")
      }
    })()
    return () => { active = false }
  }, [company.id, loadConnection, request, revision])

  if (error) return <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
    <span className="flex-1 text-sm text-destructive">{error}</span>
    <Button type="button" variant="outline" onClick={reload}>Try again</Button>
  </div>
  if (connection && !connection.ready) return <AnalyticsSetupCard service="searchConsole" connection={connection} request={request} onReady={reload} />
  if (!performance) return <div role="status" aria-label="Loading search performance" className="h-48 animate-pulse rounded-xl bg-muted/60" />

  return <div className="space-y-4">
    <header>
      <h2 className="text-2xl tracking-tight">Google Search performance</h2>
      <p className="text-sm text-muted-foreground">{connection?.website && `${connection.website} · `}Last 28 days</p>
    </header>
    <dl className="grid gap-3 sm:grid-cols-3">
      {performance.summary.map((metric) => (
        <div key={metric.label} className="rounded-xl border border-border bg-card p-4">
          <dt className="text-sm text-muted-foreground">{metric.label}</dt>
          <dd className="mt-1 text-2xl font-medium tabular-nums">{metric.value}</dd>
        </div>
      ))}
    </dl>
    <SearchResults title="Top search queries" column="Search query" rows={performance.queries} />
    <SearchResults title="Top pages" column="Page" rows={performance.pages} />
  </div>
}

function SearchResults({ title, column, rows }: { title: string; column: string; rows: SearchResult[] }) {
  return <section className="overflow-hidden rounded-xl border border-border bg-card">
    <h3 className="px-4 pt-4 pb-2">{title}</h3>
    {rows.length ? <Table aria-label={title}>
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="px-4">{column}</TableHead>
          <TableHead scope="col" className="text-right">Clicks</TableHead>
          <TableHead scope="col" className="pr-4 text-right">Impressions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => <TableRow key={row.label}>
          <TableCell className="px-4 whitespace-normal break-all">{row.label}</TableCell>
          <TableCell className="text-right tabular-nums">{number(row.clicks)}</TableCell>
          <TableCell className="pr-4 text-right tabular-nums">{number(row.impressions)}</TableCell>
        </TableRow>)}
      </TableBody>
    </Table> : <p className="px-4 pb-4 text-sm text-muted-foreground">No data for this period.</p>}
  </section>
}
