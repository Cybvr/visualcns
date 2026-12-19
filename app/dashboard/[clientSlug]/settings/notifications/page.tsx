"use client"

import { ActivityFeedControl } from "@/components/account/activity-feed-control"
import { MonthlyAnalyticsControl } from "@/components/account/monthly-analytics-control"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"

export default function CompanyNotificationSettingsPage() {
  const { company } = useCompanyPage()

  return (
    <CompanySettingsLayout>
      <div className="mt-5 flex min-w-0 flex-col gap-5 pb-10">
        <ActivityFeedControl />
        <MonthlyAnalyticsControl company={company} card />
      </div>
    </CompanySettingsLayout>
  )
}
