"use client"

import { useRouter } from "next/navigation"

import { CompanyDocuments } from "@/components/company/company-documents"
import { useCompanyPage } from "@/components/company/company-page-context"

/** Finance → Invoices: the company's invoices, opened in the documents viewer. */
export default function InvoicesPage() {
  const { invoices, sectionHref } = useCompanyPage()
  const router = useRouter()
  return (
    <section className="mt-5">
      <CompanyDocuments invoices={invoices} contracts={[]} documents={[]} heading="Invoices" emptyTitle="No invoices yet" emptyDescription="Invoices for this company will appear here." onSelect={(kind, id) => router.push(sectionHref("documents", { doc: `${kind}:${id}` }))} />
    </section>
  )
}
