"use client"

import { HomeTaskTemplates } from "@/components/company/home-task-templates"
import { HomeActionCard, HomeActionRow, HomeViewAll } from "@/components/company/home-action-card"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useAgent } from "@/components/agent/agent-context"
import { GaiaWelcomeHeading } from "@/components/agent/gaia-welcome-heading"
import { useIsMobile } from "@/hooks/use-mobile"
import { formatMoney } from "@/lib/billing"
import { invoiceIsOpen, invoiceIsOverdue } from "@/lib/invoice-reminders"
import { invoiceBalance } from "@/lib/portal-model"
import { tsToMillis } from "@/lib/timestamps"

export function GaiaWelcome() {
  const { tasks, invoices, sections, sectionHref } = useCompanyPage()
  const { setOpen } = useAgent()
  const isMobile = useIsMobile()

  // What needs doing: the tasks, newest first, and unpaid invoices (overdue first).
  const automations = (tasks ?? []).filter((task) => !task.isArchived).sort((a, b) => (tsToMillis(b.updatedAt) || tsToMillis(b.createdAt)) - (tsToMillis(a.updatedAt) || tsToMillis(a.createdAt)))
  const openInvoices = invoices
    .filter(invoiceIsOpen)
    .sort((a, b) => Number(invoiceIsOverdue(b)) - Number(invoiceIsOverdue(a)))
  const hasInvoices = sections.some((item) => item.key === "invoices")

  return (
    <section className="mx-auto w-full max-w-xl" onClick={(event) => {
      if (isMobile && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && (event.target as Element).closest("a")) setOpen(false)
    }}>
      <GaiaWelcomeHeading detail="Here's what needs you today." />

      <div className="mt-3 space-y-2">
        {automations.length > 0 && (
          <HomeActionCard verb="Tasks" action={<HomeViewAll href={sectionHref("projects")} />}>
            {automations.slice(0, 3).map((project) => (
              <HomeActionRow
                key={project.id}
                href={sectionHref("projects", { automation: project.id })}
                title={project.title || "Untitled task"}
                detail={project.description || undefined}
              />
            ))}
          </HomeActionCard>
        )}
        {openInvoices.length > 0 && hasInvoices && (
          <HomeActionCard verb="Review" action={<HomeViewAll href={sectionHref("invoices")} />}>
            {openInvoices.slice(0, 3).map((invoice) => (
              <HomeActionRow
                key={invoice.id}
                href={sectionHref("invoices")}
                title={`${invoice.title || invoice.invoiceNumber || "Invoice"} · ${formatMoney(invoiceBalance(invoice), invoice.currency)}`}
                detail={invoiceIsOverdue(invoice) ? "Overdue" : "Unpaid"}
                alert={invoiceIsOverdue(invoice)}
              />
            ))}
          </HomeActionCard>
        )}
        {automations.length === 0 && !(openInvoices.length > 0 && hasInvoices) && (
          <p className="rounded-lg border border-border bg-card px-3 py-4 text-center text-sm text-muted-foreground">Nothing needs you right now.</p>
        )}
        <HomeTaskTemplates />
      </div>
    </section>
  )
}
