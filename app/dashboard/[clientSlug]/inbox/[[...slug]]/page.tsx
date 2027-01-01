"use client"

import { useParams } from "next/navigation"

import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanyComposePage } from "@/components/dashboard/email/company-compose-page"
import { EmailWorkspace } from "@/components/dashboard/email/email-workspace"
import type { EmailTab } from "@/components/dashboard/email/types"

const FOLDERS: EmailTab[] = ["inbox", "updates", "drafts", "messages", "bin", "templates", "lists"]

/** Inbox: the company-scoped email workspace, at /dashboard/{company}/inbox. */
export default function CompanyInboxPage() {
  const params = useParams<{ slug?: string[] }>()
  const { company, mode } = useCompanyPage()
  // On the dashboard the folder is the URL; the admin tabs view keeps it in state.
  const segment = params?.slug
  // No company inbox (send-only Google connections), so the base and old inbox links open Sent.
  const [folder = "sent", messageId] = Array.isArray(segment) ? segment : []
  const tab = folder === "sent" || folder === "inbox" || folder === "updates" ? "messages" : folder
  const companyPath = `/dashboard/${encodeURIComponent(company.slug || company.id)}`
  const scope = { id: company.id, name: company.name, logoUrl: company.logoUrl, website: company.website, address: company.address, phone: company.phone }
  if (folder === "compose") return <CompanyComposePage key={company.id} scope={scope} sentHref={`${companyPath}/inbox/sent`} />

  return (
    <EmailWorkspace key={company.id}
      initialTab={FOLDERS.includes(tab as EmailTab) ? (tab as EmailTab) : "messages"}
      initialMessageId={messageId ? decodeURIComponent(messageId) : undefined}
      companyScope={{
        id: company.id,
        name: company.name,
        logoUrl: company.logoUrl,
        website: company.website,
        address: company.address,
        phone: company.phone,
        basePath: `${companyPath}/inbox`,
        pluginsHref: `${companyPath}/settings/plugins`,
        routing: mode === "routes" ? "path" : "state",
      }}
    />
  )
}
