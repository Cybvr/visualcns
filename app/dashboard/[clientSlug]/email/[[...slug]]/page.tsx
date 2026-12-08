"use client"

import { useParams } from "next/navigation"

import { CompanyEmailSection } from "@/components/company/sections/company-email-section"
import type { EmailTab } from "@/components/dashboard/email/types"

const FOLDERS: EmailTab[] = ["inbox", "updates", "drafts", "messages", "bin", "templates", "lists"]

export default function CompanyEmailPage() {
  const params = useParams<{ slug?: string[] }>()
  const [folder = "inbox", messageId] = params.slug ?? []
  const tab = folder === "sent" ? "messages" : folder
  return (
    <CompanyEmailSection
      initialTab={FOLDERS.includes(tab as EmailTab) ? (tab as EmailTab) : "inbox"}
      initialMessageId={messageId ? decodeURIComponent(messageId) : undefined}
    />
  )
}
