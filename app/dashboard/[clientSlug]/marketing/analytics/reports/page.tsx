"use client"

import { useEffect, useState } from "react"
import { useSectionCount } from "@/components/company/company-page-context"
import { useRouter } from "next/navigation"
import { FileText, Plus } from "lucide-react"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Button } from "@/components/ui/button"
import { AnalyticsSetupCard, number, presetRange, rangeText, RangeSheet, useAnalytics, type AnalyticsConnection, type Report } from "../report-ui"

type Summary = Pick<Report, "name" | "startDate" | "endDate" | "current"> & { id: string; site: string; createdAt: number }
const period = (item: Summary) => rangeText(item.startDate, item.endDate)
const created = (item: Summary) => new Date(item.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })

export default function ReportsPage() {
  const { api, request, reportsHref, createReport, creating, updateReport, loadConnection } = useAnalytics()
  const router = useRouter()
  const [items, setItems] = useState<Summary[]>([])
  const [canManage, setCanManage] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [connection, setConnection] = useState<AnalyticsConnection | null>(null)
  const [connectionError, setConnectionError] = useState(false)
  const [open, setOpen] = useState(false)
  const [range, setRange] = useState(() => presetRange("30"))

  useSectionCount(loading || error ? null : items.length)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    request(api).then(data => {
      if (!active) return
      setItems(data.reports)
      setCanManage(data.canManage)
    }).catch(err => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [api, request])

  useEffect(() => {
    let active = true
    setConnection(null)
    setConnectionError(false)
    loadConnection().then(status => { if (active) setConnection(status) })
      .catch(() => { if (active) setConnectionError(true) })
    return () => { active = false }
  }, [loadConnection])

  return <div className="space-y-4">
    {connection && !connection.ready && <AnalyticsSetupCard connection={connection} request={request} onReady={() => setConnection({ ...connection, ready: true })} />}
    {connectionError && !error && <p role="status" className="text-sm text-muted-foreground">Couldn’t check the Google Analytics connection.</p>}
    {error ? <p role="alert">{error}</p> : <CollectionView
      items={items}
      loading={loading}
      getKey={item => item.id}
      viewKey="website-reports"
      fixedView="list"
      searchPlaceholder="Search reports"
      searchFields={item => [item.name || "", item.site, period(item), created(item)]}
      sorts={[
        { value: "created", label: "Created", get: item => item.createdAt, ascLabel: "Oldest", descLabel: "Newest" },
        { value: "period", label: "Start date", get: item => item.startDate, ascLabel: "Oldest", descLabel: "Newest" },
      ]}
      defaultSort="created"
      actions={canManage && connection?.ready && <Button className="max-sm:size-11" aria-label="Create report" disabled={creating} onClick={() => setOpen(true)}>
        <Plus /><span className="max-sm:hidden">Create report</span>
      </Button>}
      empty={{ icon: FileText, title: "No reports" }}
      card={item => ({
        title: item.name || period(item),
        subtitle: item.name ? period(item) : created(item),
        icon: <FileText className="size-5" />,
        onClick: () => router.push(reportsHref(item.id)),
      })}
      columns={[
        { header: "Report", cell: item => <div className="max-w-xs truncate">
          {item.name || period(item)}
          {item.name && <div className="text-xs text-muted-foreground">{period(item)}</div>}
        </div> },
        { header: "Website", cell: item => item.site },
        { header: "Visitors", align: "right", cell: item => number(item.current[0]) },
        { header: "Page views", align: "right", cell: item => number(item.current[1]) },
        { header: "Created", cell: created },
      ]}
      itemActions={canManage ? item => ({
        noun: "report",
        name: item.name || period(item),
        onRename: async value => {
          const { name } = await updateReport(item.id, value)
          setItems(previous => previous.map(row => row.id === item.id ? { ...row, name } : row))
        },
        onDelete: async () => {
          await updateReport(item.id)
          setItems(previous => previous.filter(row => row.id !== item.id))
        },
      }) : undefined}
    />}
    <RangeSheet open={open && connection?.ready === true} onOpenChange={setOpen} value={range} submitLabel="Create report" onApply={next => {
      setRange(next)
      setOpen(false)
      void createReport(next)
    }} />
  </div>
}
