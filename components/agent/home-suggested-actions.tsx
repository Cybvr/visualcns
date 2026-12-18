"use client"

import Link from "next/link"
import { useEffect, useState, type ReactNode } from "react"
import { ListTodo, Receipt, UserPlus } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { formatMoney, getInvoices, type Invoice } from "@/lib/billing"
import { invoiceIsOverdue } from "@/lib/invoice-reminders"
import { watchLeads, type Lead } from "@/lib/leads"
import { invoiceBalance } from "@/lib/portal-model"
import { getTasks, type Task } from "@/lib/tasks"

const SHOWN = 3

function dueLabel(value: string) {
  if (!value) return ""
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return `Due ${new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date)}`
}

/** One card: an icon, "Complete 3 tasks", a View all link, then up to three rows. */
function ActionCard({ icon, verb, rest, href, children }: { icon: ReactNode; verb: string; rest: string; href: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 text-left shadow-sm">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">{icon}</span>
        <h2 className="min-w-0 flex-1 text-base">
          <span className="font-semibold text-foreground">{verb}</span> <span className="text-muted-foreground">{rest}</span>
        </h2>
        <Link href={href} className="shrink-0 text-sm font-medium text-foreground hover:underline">View all</Link>
      </div>
      <ul className="mt-2 divide-y divide-border/60">{children}</ul>
    </section>
  )
}

function Row({ href, title, detail, alert = false }: { href: string; title: string; detail?: string; alert?: boolean }) {
  return (
    <li>
      <Link href={href} className="flex flex-col gap-0.5 rounded-lg px-1 py-3 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring">
        <span className="truncate text-sm font-medium text-foreground">{title}</span>
        {detail && <span className={alert ? "text-xs font-medium text-destructive" : "text-xs text-muted-foreground"}>{detail}</span>}
      </Link>
    </li>
  )
}

/** What needs doing today, shown under the greeting on a new chat: open tasks, overdue invoices and new leads. */
export function HomeSuggestedActions() {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [invoices, setInvoices] = useState<Invoice[] | null>(null)
  const [leads, setLeads] = useState<Lead[] | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    void getTasks().then((rows) => { if (active) setTasks(rows) }, () => { if (active) setTasks([]) })
    void getInvoices().then((rows) => { if (active) setInvoices(rows) }, () => { if (active) setInvoices([]) })
    const stop = watchLeads((rows) => { if (active) setLeads(rows) }, () => { if (active) setLeads([]) })
    return () => {
      active = false
      stop()
    }
  }, [user])

  if (!tasks || !invoices || !leads) {
    return (
      <div className="space-y-4" aria-hidden="true">
        <div className="h-40 animate-pulse rounded-3xl bg-muted/60" />
        <div className="h-40 animate-pulse rounded-3xl bg-muted/60" />
      </div>
    )
  }

  // Tasks still open: dated ones first, soonest first.
  const openTasks = tasks
    .filter((task) => task.status !== "done")
    .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"))
  const overdue = invoices.filter((invoice) => invoiceIsOverdue(invoice))
  const newLeads = leads.filter((lead) => lead.stage === "new" && !lead.lastContacted.trim())
  const today = new Date().toISOString().slice(0, 10)

  if (openTasks.length === 0 && overdue.length === 0 && newLeads.length === 0) {
    return <p className="rounded-3xl border border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground">Nothing needs you right now.</p>
  }

  return (
    <div className="space-y-4">
      {overdue.length > 0 && (
        <ActionCard icon={<Receipt className="size-5" aria-hidden="true" />} verb="Chase" rest={`${overdue.length} overdue ${overdue.length === 1 ? "invoice" : "invoices"}`} href="/admin/invoices">
          {overdue.slice(0, SHOWN).map((invoice) => (
            <Row
              key={invoice.id}
              href={`/admin/invoices/${encodeURIComponent(invoice.id)}`}
              title={`${invoice.client || invoice.title || invoice.invoiceNumber || "Invoice"} · ${formatMoney(invoiceBalance(invoice), invoice.currency)}`}
              detail={invoice.invoiceNumber ? `${invoice.invoiceNumber} is overdue` : "Overdue"}
              alert
            />
          ))}
        </ActionCard>
      )}
      {openTasks.length > 0 && (
        <ActionCard icon={<ListTodo className="size-5" aria-hidden="true" />} verb="Complete" rest={`${openTasks.length} ${openTasks.length === 1 ? "task" : "tasks"}`} href="/admin/tasks">
          {openTasks.slice(0, SHOWN).map((task) => (
            <Row
              key={task.id}
              href="/admin/tasks"
              title={task.name || "Untitled task"}
              detail={[task.project || task.client, dueLabel(task.dueDate)].filter(Boolean).join(" · ") || undefined}
              alert={Boolean(task.dueDate) && task.dueDate < today}
            />
          ))}
        </ActionCard>
      )}
      {newLeads.length > 0 && (
        <ActionCard icon={<UserPlus className="size-5" aria-hidden="true" />} verb="Reach out to" rest={`${newLeads.length} new ${newLeads.length === 1 ? "lead" : "leads"}`} href="/admin/leads">
          {newLeads.slice(0, SHOWN).map((lead) => (
            <Row key={lead.id} href="/admin/leads" title={lead.name || lead.company || "New lead"} detail={lead.company && lead.name ? lead.company : undefined} />
          ))}
        </ActionCard>
      )}
    </div>
  )
}
