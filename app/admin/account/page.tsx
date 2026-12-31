"use client"

import { useAuth } from "@/components/auth-provider"
import { ProfileSettings } from "@/components/account/profile-settings"
import { AppSettings } from "@/components/account/app-settings"
import { AdminBreadcrumb } from "@/components/dashboard/admin-breadcrumb"

export default function AccountPage() {
  const { user, isAdmin } = useAuth()
  if (!user) return null

  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-4 pb-9 sm:px-6">
      <AdminBreadcrumb title="My Account" />
      <ProfileSettings embedded />
      {!isAdmin && <AppSettings />}
    </div>
  )
}
