"use client"

import { MonthlyAnalyticsControl } from "@/components/account/monthly-analytics-control"
import { AdminBreadcrumb } from "@/components/dashboard/admin-breadcrumb"
import { useAuth } from "@/components/auth-provider"
import { EmailNotificationControl } from "@/components/account/email-notification-control"

export default function NotificationsPage() {
  const { user, appUser, isAdmin } = useAuth()
  if (!user || !isAdmin) return null

  const workspaceId = appUser?.companyId || user.uid

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-9 sm:px-6">
      <AdminBreadcrumb title="Notifications" />
      <h1 className="mt-6">Notifications</h1>

      <section className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="max-w-md">
          <h2>New email</h2>
        </div>
        <EmailNotificationControl workspaceId={workspaceId} />
      </section>
      <MonthlyAnalyticsControl />
    </main>
  )
}
