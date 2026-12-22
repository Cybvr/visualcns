"use client"

import { ActivityFeedControl } from "@/components/account/activity-feed-control"
import { GaiaNotificationsControl } from "@/components/account/gaia-notifications-control"
import { MonthlyAnalyticsControl } from "@/components/account/monthly-analytics-control"
import { NotificationColumnHeader } from "@/components/account/notification-settings-ui"
import { TaskNotificationsControl } from "@/components/account/task-notifications-control"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"

export default function CompanyNotificationSettingsPage() {
  const { company } = useCompanyPage()

  return (
    <CompanySettingsLayout>
      <div className="mt-5 min-w-0 pb-10">
        <NotificationColumnHeader />
        <div className="flex flex-col gap-5">
          <ActivityFeedControl />
          <MonthlyAnalyticsControl company={company} card />
          <TaskNotificationsControl />
          <GaiaNotificationsControl />
        </div>
      </div>
    </CompanySettingsLayout>
  )
}
