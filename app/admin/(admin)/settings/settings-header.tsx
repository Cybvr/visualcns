"use client"

import type { ReactNode } from "react"
import { useAuth } from "@/components/auth-provider"
import { SectionNav } from "@/components/company/section-nav"
import { AdminBreadcrumb } from "@/components/dashboard/admin-breadcrumb"

const tabs = [
  { key: "organization", label: "Organization" },
  { key: "theme", label: "Theme" },
  { key: "discount-codes", label: "Discount Codes" },
] as const

export function SettingsHeader({ active, action }: { active: (typeof tabs)[number]["key"]; action?: ReactNode }) {
  const { role } = useAuth()
  return (
    <>
      <AdminBreadcrumb title="Settings" action={action} />
      <SectionNav
        sections={tabs.filter((tab) => tab.key !== "discount-codes" || role === "superadmin")}
        active={active}
        href={(key) => key === "organization" ? "/admin/settings" : "/admin/settings/" + key}
        className="mt-4 border-b border-border px-0 md:px-0"
      />
    </>
  )
}
