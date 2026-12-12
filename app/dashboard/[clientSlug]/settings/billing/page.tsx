"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { MapPin } from "lucide-react"

import { CompanyDocuments } from "@/components/company/company-documents"
import { CompanySettingsLayout } from "@/components/company/company-settings-layout"
import { useCompanyPage } from "@/components/company/company-page-context"
import { SectionHeader } from "@/components/dashboard/section-header"
import { cn } from "@/lib/utils"

function BillingCard({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-card p-5", className)}>
      <h3 className="surface-caption uppercase">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <SectionHeader title={title} />
      {description && <p className="surface-body mt-1">{description}</p>}
    </div>
  )
}

// The same cards and rows as invoices on the Documents tab; opening one goes there.
function InvoiceHistory() {
  const { invoices, sectionHref } = useCompanyPage()
  const router = useRouter()

  return (
    <section>
      <SectionHeading title="Billing history" description="Invoices and receipts for this company." />
      <CompanyDocuments
        invoices={invoices}
        contracts={[]}
        documents={[]}
        heading="Invoices"
        emptyDescription="Invoices will appear here when they are issued."
        onSelect={(kind, id) => router.push(sectionHref("documents", { doc: `${kind}:${id}` }))}
      />
    </section>
  )
}

/** Settings → Billing: the company's billing details and invoice history. Plans live on Plan; the payment method on Payments. */
export default function CompanyBillingPage() {
  const { company, people } = useCompanyPage()
  const primaryContact = people.find((person) => person.id === company.primaryContactId) || people.find((person) => person.email || person.adminUser?.email)
  const contactEmail = primaryContact?.email || primaryContact?.adminUser?.email
  const contactName = primaryContact?.name || primaryContact?.adminUser?.displayName

  return (
    <CompanySettingsLayout wide>
      <div className="min-w-0 space-y-8">
        <BillingCard title="Billing details">
          <div className="space-y-1">
            <p className="surface-body font-medium text-foreground">{company.name}</p>
            {contactName && <p className="surface-body">{contactName}</p>}
            {contactEmail && <p className="surface-body">{contactEmail}</p>}
          </div>
          {(company.address || company.location) && (
            <p className="surface-body mt-3 flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {company.address || company.location}
            </p>
          )}
        </BillingCard>

        <InvoiceHistory />
      </div>
    </CompanySettingsLayout>
  )
}
