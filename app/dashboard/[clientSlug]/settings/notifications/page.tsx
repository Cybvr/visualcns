"use client"

import { MonthlyAnalyticsControl } from "@/components/account/monthly-analytics-control"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"

export default function CompanyNotificationSettingsPage() {
  const { company } = useCompanyPage()

  return (
    <CompanySettingsLayout>
      <div className="mt-5 min-w-0 pb-10">
        <MonthlyAnalyticsControl company={company} card />
      </div>
    </CompanySettingsLayout>
  )
}
