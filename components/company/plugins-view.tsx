"use client"

import { useCompanyPage } from "@/components/company/company-page-context"
import { GoogleAnalyticsPlugin } from "@/components/company/google-analytics-plugin"
import { GoogleBusinessPlugin } from "@/components/company/google-business-plugin"
import { SectionHeader } from "@/components/dashboard/section-header"

/** The services a company has connected, or can. */
export function PluginsView() {
  const { canSeeVisitors } = useCompanyPage()
  return (
    <section aria-labelledby="your-plugins" className="w-full pb-8 pt-1">
      <SectionHeader title="Your plugins" id="your-plugins" />
      <ul className="mt-3 divide-y divide-border border-y border-border">
        <GoogleAnalyticsPlugin />
        {/* The Google listing is for the company's own people and VisualCNS. */}
        {canSeeVisitors && <GoogleBusinessPlugin />}
      </ul>
    </section>
  )
}
