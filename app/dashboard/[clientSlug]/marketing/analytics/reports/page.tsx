"use client"

import { useEffect, useState } from "react"
import { useSectionCount } from "@/components/company/company-page-context"
import { useRouter } from "next/navigation"
import { FileText, Plus } from "lucide-react"
import { CollectionView } from "@/components/dashboard/collection-view"
import { Button } from "@/components/ui/button"
import { number, presetRange, rangeText, RangeSheet, useAnalytics, type Report } from "../report-ui"

type Summary = Pick<Report, "startDate" | "endDate" | "current"> & { id: string; site: string; createdAt: number }
const period = (item: Summary) => rangeText(item.startDate, item.endDate)
const created = (item: Summary) => new Date(item.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })

export default function ReportsPage() {
  const { api, request, reportsHref, createReport, creating } = useAnalytics()
  const router = useRouter()
  const [items, setItems] = useState<Summary[]>([])
  const [canManage, setCanManage] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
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

  return <div className="space-y-4">
    {error ? <p role="alert">{error}</p> : <CollectionView
      items={items}
      loading={loading}
      getKey={item => item.id}
      viewKey="website-reports"
      fixedView="list"
      searchPlaceholder="Search reports"
      searchFields={item => [item.site, period(item), created(item)]}
      sorts={[
        { value: "created", label: "Created", get: item => item.createdAt, ascLabel: "Oldest", descLabel: "Newest" },
        { value: "period", label: "Start date", get: item => item.startDate, ascLabel: "Oldest", descLabel: "Newest" },
      ]}
      defaultSort="created"
      actions={canManage && <Button className="max-sm:size-11" aria-label="Create report" disabled={creating} onClick={() => setOpen(true)}>
        <Plus /><span className="max-sm:hidden">Create report</span>
      </Button>}
      empty={{ icon: FileText, title: "No reports" }}
      card={item => ({
        title: period(item),
        subtitle: created(item),
        icon: <FileText className="size-5" />,
        onClick: () => router.push(reportsHref(item.id)),
      })}
      columns={[
        { header: "Period", cell: period },
        { header: "Website", cell: item => item.site },
        { header: "Visitors", align: "right", cell: item => number(item.current[0]) },
        { header: "Page views", align: "right", cell: item => number(item.current[1]) },
        { header: "Created", cell: created },
      ]}
      itemActions={canManage ? item => ({
        noun: "report",
        name: period(item),
        onDelete: async () => {
          await request(`${api}&id=${item.id}`, { method: "DELETE" })
          setItems(previous => previous.filter(row => row.id !== item.id))
        },
      }) : undefined}
    />}
    <RangeSheet open={open} onOpenChange={setOpen} value={range} submitLabel="Create report" onApply={next => {
      setRange(next)
      setOpen(false)
      void createReport(next)
    }} />
  </div>
}
