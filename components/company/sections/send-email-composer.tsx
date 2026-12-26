"use client"

import { useContext } from "react"

import { CompanyPageContext } from "@/components/company/company-page-context"
import type { Act } from "@/components/company/sections/marketing-flow"
import { withMessageImage } from "@/components/dashboard/email/email-preview"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { plainTextToEditorHtml } from "@/lib/email-composer"
import type { Email, Person } from "@/lib/marketing-flow"

/** The email composer, started from an email Marketing holds: its picture, preview text and who it goes to. */
export function SendEmailComposer({ email, person, act, onClose }: { email: Email; person?: Person; act: Act; onClose: () => void }) {
  const company = useContext(CompanyPageContext)?.company
  if (!company) return null
  return (
    <QuickEmailComposer
      open
      onOpenChange={(open) => { if (!open) onClose() }}
      email={email.listId ? "" : person?.email || email.to || ""}
      name={person?.name}
      companyName={person?.company}
      initialSubject={email.subject}
      initialBody={withMessageImage(plainTextToEditorHtml(email.body), email.image)}
      initialPreviewText={email.previewText}
      initialListId={email.listId}
      companyScope={{ id: company.id, name: company.name, logoUrl: company.logoUrl, website: company.website, address: company.address, phone: company.phone }}
      onSent={() => { if (!email.sent) void act({ action: "email", id: email.id, sent: true }) }}
    />
  )
}
