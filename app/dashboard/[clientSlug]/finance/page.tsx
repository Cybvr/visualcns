"use client"

import Link from "next/link"
import { FileText } from "lucide-react"

import { useSubscription } from "@/components/company/company-plan"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ListCard, NextStep, Stats, type Step } from "@/components/company/sections/section-stats"
import { formatMoney } from "@/lib/billing"
import { invoiceIsOpen, invoiceIsOverdue } from "@/lib/invoice-reminders"
import { invoiceBalance } from "@/lib/portal-model"
import { planAccess } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/** Finance: what's owed, the plan, and the latest paperwork. */
export default function FinancePage() {
  const { company, invoices, contracts, documents, sectionHref } = useCompanyPage()
  const billing = useSubscription(company.id)
  const open = invoices.filter(invoiceIsOpen)
  const overdue = open.filter((invoice) => invoiceIsOverdue(invoice))
  const currency = open[0]?.currency || invoices[0]?.currency || "NGN"
  const owed = open.filter((invoice) => (invoice.currency || "NGN") === currency).reduce((total, invoice) => total + invoiceBalance(invoice), 0)
  const access = billing === undefined ? null : planAccess(billing)
  const invoiceHref = (id: string) => sectionHref("documents", { doc: `invoice:${id}` })
  const planHref = `/dashboard/${encodeURIComponent(company.slug || company.id)}/settings/plan`

  const step: Step | null = overdue.length
    ? { title: `Pay invoice ${overdue[0].invoiceNumber}`, text: `${formatMoney(invoiceBalance(overdue[0]), overdue[0].currency)} is overdue${overdue.length > 1 ? `, with ${overdue.length - 1} more overdue` : ""}.`, cta: "View invoice", href: invoiceHref(overdue[0].id) }
    : open.length
      ? { title: `Invoice ${open[0].invoiceNumber} is due`, text: `${formatMoney(invoiceBalance(open[0]), open[0].currency)}${open[0].dueOn ? ` due ${new Date(open[0].dueOn).toLocaleDateString(undefined, { dateStyle: "medium" })}` : ""}.`, cta: "View invoice", href: invoiceHref(open[0].id) }
      : access && !access.allowed
        ? { title: "Choose a plan", text: "Your plan is paused. Pick a plan to keep Marketing, Pass and more running.", cta: "See plans", href: planHref }
        : null

  const recent = [
    ...invoices.map((item) => ({ id: `invoice-${item.id}`, title: item.title || `Invoice ${item.invoiceNumber}`, meta: invoiceIsOverdue(item) ? "Overdue" : invoiceIsOpen(item) ? "Due" : item.status === "paid" ? "Paid" : "Invoice", href: invoiceHref(item.id), at: String(item.issuedOn || "") })),
    ...contracts.map((item) => ({ id: `contract-${item.id}`, title: item.title, meta: "Contract", href: sectionHref("documents", { doc: `contract:${item.id}` }), at: "" })),
    ...documents.map((item) => ({ id: `document-${item.id}`, title: item.title || "Document", meta: "Document", href: sectionHref("documents", { doc: `document:${item.id}` }), at: "" })),
  ].slice(0, 5)

  return (
    <div className="mt-4">
      <NextStep step={step} />
      <Stats items={[
        { label: "Outstanding", value: formatMoney(owed, currency) },
        { label: "Overdue", value: overdue.length, tone: overdue.length ? "bad" : undefined },
        { label: "Plan", value: access === null ? "–" : access.state === "active" || access.state === "grace" ? "Active" : access.state === "trial" ? "Trial" : "Paused" },
      ]} />
      <ListCard title="Latest documents" href={sectionHref("documents")} link="See all" empty="No invoices or documents yet.">
        {recent.map((item) => (
          <li key={item.id}>
            <Link href={item.href} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:underline-offset-4">
              <span className="flex min-w-0 items-center gap-2 text-foreground"><FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{item.title}</span></span>
              <span className={cn("shrink-0 text-xs", item.meta === "Overdue" ? "text-destructive" : "text-muted-foreground")}>{item.meta}</span>
            </Link>
          </li>
        ))}
      </ListCard>
    </div>
  )
}
