"use client"

import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"

import { AnalyticsStats } from "@/components/dashboard/analytics-stats"
import { useAuth } from "@/components/auth-provider"
import { SectionHeader } from "@/components/dashboard/section-header"
import { ThumbnailListItem } from "@/components/dashboard/thumbnail-list-item"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useCachedState } from "@/lib/page-cache"
import { deleteInvoice, formatDate, formatMoney, updateInvoice, type Invoice } from "@/lib/billing"
import { invoiceIsOpen, invoiceIsOverdue } from "@/lib/invoice-reminders"
import { invoiceBalance } from "@/lib/portal-model"
import { getOrganizations, type Organization } from "@/lib/organizations"
import { getUsers, type AppUser } from "@/lib/users"
import { watchLeads, type Lead } from "@/lib/leads"
import { formatTimestamp, tsToMillis } from "@/lib/timestamps"

function invoiceTitle(invoice: Invoice) {
  return invoice.title?.trim() || invoice.invoiceNumber || "Invoice"
}

function invoiceDate(invoice: Invoice) {
  return Math.max(tsToMillis(invoice.updatedAt), tsToMillis(invoice.createdAt))
}


export function FinanceSummary({ invoiced, collected, currency }: { invoiced: number; collected: number; currency: string }) {
  const { user } = useAuth()
  const [leads, setLeads] = useCachedState<Lead[] | null>("leads", null)
  const [organizations, setOrganizations, organizationsCached] = useCachedState<Organization[]>("organizations", [])
  const [clientsLoaded, setClientsLoaded] = useState(organizationsCached)

  useEffect(() => {
    if (!user) return
    let active = true
    const stopLeads = watchLeads(
      (rows) => { if (active) setLeads(rows) },
      (error) => console.error("Leads subscription failed", error),
    )
    void getOrganizations().then((rows) => {
      if (active) {
        setOrganizations(rows)
        setClientsLoaded(true)
      }
    }).catch((error) => console.error("Couldn’t load clients", error))
    return () => {
      active = false
      stopLeads()
    }
  }, [user])

  const clientCount = new Set(organizations.map((organization) => (organization.name || organization.id).trim().toLowerCase())).size
  const metrics = [
    { label: "Invoiced", value: formatMoney(invoiced, currency) },
    { label: "Collected to date", value: formatMoney(collected, currency) },
    { label: "Leads", value: leads?.length.toLocaleString() ?? "—", href: "/admin/leads" },
    { label: "Clients", value: clientsLoaded ? clientCount.toLocaleString() : "—", href: "/admin/companies" },
  ]

  return <AnalyticsStats label="Finance summary" stats={metrics} />
}

export function OutstandingInvoices({ invoices, onRefresh }: { invoices: Invoice[]; onRefresh: () => Promise<void> }) {
  const router = useRouter()
  const { user } = useAuth()
  const [organizations, setOrganizations] = useCachedState<Organization[]>("organizations", [])
  const [companyUsers, setCompanyUsers] = useCachedState<AppUser[]>("users", [])

  useEffect(() => {
    if (!user) return
    let active = true
    void Promise.allSettled([getOrganizations(), getUsers()]).then(([organizationResult, userResult]) => {
      if (!active) return
      if (organizationResult.status === "fulfilled") setOrganizations(organizationResult.value)
      if (userResult.status === "fulfilled") setCompanyUsers(userResult.value)
    })
    return () => { active = false }
  }, [user])

  /** Runs a menu change, then reloads the overview. */
  async function refreshAfter(change: Promise<void>) {
    await change
    await onRefresh()
  }

  const outstandingInvoices = useMemo(
    () => invoices.filter(invoiceIsOpen).sort((a, b) => invoiceDate(b) - invoiceDate(a)).slice(0, 4),
    [invoices],
  )
  const companyLogoById = useMemo(() => {
    const clientUsers = new Map<string, AppUser>(companyUsers
      .filter((person) => person.role === "client")
      .map((person): [string, AppUser] => [person.companyId || person.uid, person]))
    const logos = new Map<string, string>()
    for (const organization of organizations) {
      const logo = organization.logoUrl || clientUsers.get(organization.id)?.photoURL
      if (logo) logos.set(organization.id, logo)
    }
    for (const [companyId, person] of clientUsers) {
      if (!logos.has(companyId) && person.photoURL) logos.set(companyId, person.photoURL)
    }
    return logos
  }, [companyUsers, organizations])

  return (
    <section aria-labelledby="outstanding-invoices-heading" className="min-w-0">
      <SectionHeader id="outstanding-invoices-heading" title="Outstanding invoices" href="/admin/invoices" linkClassName="surface-section-label" />
      {outstandingInvoices.length === 0 ? (
        <p className="mt-3 surface-body">No outstanding invoices.</p>
      ) : (
        <div className="divide-y divide-border">
          {outstandingInvoices.map((invoice) => {
            const title = invoiceTitle(invoice)
            const href = `/admin/invoices/${encodeURIComponent(invoice.id)}`
            const amount = formatMoney(invoiceBalance(invoice), invoice.currency)
            const overdue = invoiceIsOverdue(invoice)
            const status = overdue ? "Overdue" : "Sent"
            const logoUrl = companyLogoById.get(invoice.companyId)
            return (
              <ThumbnailListItem
                key={invoice.id}
                size="sm"
                flat
                title={title}
                subtitle={amount}
                description={<>{invoice.dueOn ? `Due ${formatDate(invoice.dueOn)}` : formatTimestamp(invoice.updatedAt ?? invoice.createdAt)} <span aria-hidden="true">·</span> <span className={overdue ? "text-destructive" : undefined}>{status}</span></>}
                preview={logoUrl ? (
                  <span className="flex size-full items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="max-h-full max-w-full object-contain" />
                  </span>
                ) : undefined}
                href={href}
                ariaLabel={`Open ${title}, ${amount}, ${status}`}
                menuLabel={`Options for ${title}`}
                actions={{
                  noun: "invoice",
                  name: title,
                  onRename: (next) => refreshAfter(updateInvoice(invoice.id, { title: next })),
                  extra: <DropdownMenuItem onSelect={() => router.push(`/admin/invoices/${invoice.id}/edit`)}>Edit invoice</DropdownMenuItem>,
                  onDelete: () => refreshAfter(deleteInvoice(invoice.id)),
                  deleteMessage: `${invoice.invoiceNumber || "This invoice"} will be removed for good. This cannot be undone.`,
                }}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}
