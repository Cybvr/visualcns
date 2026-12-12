import type { Metadata } from "next"
import type { ReactNode } from "react"
import { headers } from "next/headers"

import { CompanyDashboardLayout } from "@/components/company/company-dashboard-layout"
import { dashboardRequestMetadata } from "@/lib/server/page-metadata"

/**
 * The company dashboard's metadata, built from the request path the middleware
 * records: "Company · Section | VisualCNS", with the company's logo as the
 * preview image. It is private, so search engines are told not to index it.
 */
export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers()
  return dashboardRequestMetadata(
    requestHeaders.get("x-visualcns-pathname") || "",
    requestHeaders.get("x-visualcns-search") || "",
    requestHeaders.get("x-agency-subdomain") || "",
  )
}

export default function CompanyDashboardRouteLayout({ children }: { children: ReactNode }) {
  return <CompanyDashboardLayout>{children}</CompanyDashboardLayout>
}
