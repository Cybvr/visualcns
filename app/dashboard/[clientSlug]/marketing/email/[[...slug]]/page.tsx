"use client"

import { useParams } from "next/navigation"

import { useCompanyPage } from "@/components/company/company-page-context"
import { EmailWorkspace } from "@/components/dashboard/email/email-workspace"
import type { EmailTab } from "@/components/dashboard/email/types"

const FOLDERS: EmailTab[] = ["inbox", "updates", "drafts", "messages", "bin", "templates", "lists"]

/** Marketing → Email: the company-scoped email workspace. */
export default function CompanyEmailPage() {
  const params = useParams<{ slug?: string[] }>()
  const { company, mode } = useCompanyPage()
  // On the dashboard the folder is the URL; the admin tabs view keeps it in state.
  const segment = params?.slug
  const [folder = "inbox", messageId] = Array.isArray(segment) ? segment : []
  const tab = folder === "sent" ? "messages" : folder
  const basePath = `/dashboard/${encodeURIComponent(company.slug || company.id)}/marketing/email`
  return (
    <EmailWorkspace
      initialTab={FOLDERS.includes(tab as EmailTab) ? (tab as EmailTab) : "inbox"}
      initialMessageId={messageId ? decodeURIComponent(messageId) : undefined}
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
