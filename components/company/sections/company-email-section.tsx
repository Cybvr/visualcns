"use client"

import { useCompanyPage } from "@/components/company/company-page-context"
import { EmailWorkspace } from "@/components/dashboard/email/email-workspace"
import type { EmailTab } from "@/components/dashboard/email/types"

/** Full Email workspace (Inbox, Drafts, Sent, Templates, Lists, Bin) scoped to one company. */
export function CompanyEmailSection({
  initialTab = "inbox",
  initialMessageId,
}: {
  initialTab?: EmailTab
  initialMessageId?: string
}) {
  const { company, mode } = useCompanyPage()
  const basePath = `/dashboard/${encodeURIComponent(company.slug || company.id)}/email`
  return (
    <EmailWorkspace
      initialTab={initialTab}
      initialMessageId={initialMessageId}
      companyScope={{
        id: company.id,
        name: company.name,
        logoUrl: company.logoUrl,
        website: company.website,
        address: company.address,
        phone: company.phone,
        basePath,
        routing: mode === "routes" ? "path" : "state",
      }}
    />
  )
}
