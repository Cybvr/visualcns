"use client"

import { useEffect } from "react"
import { usePathname, useSearchParams } from "next/navigation"

import { useAuth } from "@/components/auth-provider"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { dashboardClientRef, dashboardPageTitle } from "@/lib/page-titles"

const APP_NAME = "VisualCNS"

function documentTitle(page: string, record: string | null | undefined, appName: string): string {
  return record && record !== page ? `${record} · ${page} | ${appName}` : `${page} | ${appName}`
}

export function DashboardDocumentTitle() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { override, recordTitle } = usePageHeaderOverride()
  // The tab ends with the agency's own name once it has loaded.
  const { agency } = useAuth()
  const appName = agency?.name?.trim() || APP_NAME

  useEffect(() => {
    const route = pathname ?? "/admin"
    const routeTitle = dashboardPageTitle(route, searchParams)
    // A company page puts the company's name in the header. In the tab the company is
    // the record and the section is the page, as with an invoice or a contract.
    const company = dashboardClientRef(route, searchParams) ? override?.title ?? null : null
    const pageTitle = company ? routeTitle : override?.homeHref ? routeTitle : override?.title ?? routeTitle
    const activeRecordTitle = recordTitle || company || (override?.homeHref ? override.title : null)
    document.title = documentTitle(pageTitle, activeRecordTitle, appName)
  }, [appName, override?.homeHref, override?.title, pathname, recordTitle, searchParams])

  return null
}
