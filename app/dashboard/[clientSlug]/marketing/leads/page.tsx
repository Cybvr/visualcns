"use client"

import { useState, type FormEvent } from "react"
import { Contact } from "lucide-react"
import { toast } from "sonner"

import { useSectionCount } from "@/components/company/company-page-context"
import { LeadFavicon, useMarketingLeads } from "@/components/company/sections/marketing-flow"
import { CollectionView, type CollectionColumn } from "@/components/dashboard/collection-view"
import type { ItemActions } from "@/components/dashboard/item-menu"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { hostOf, type Customer, type Person } from "@/lib/marketing-flow"

type MarketingLead = { id: string; company: Customer; contact?: Person }

const EVERYONE = "__all"

/** Leads: the companies and contacts from Marketing. */
export default function LeadsPage() {
  const { flow, act } = useMarketingLeads()
  const [editing, setEditing] = useState<MarketingLead | null>(null)
  const [adding, setAdding] = useState(false)

  const audiences = flow?.audiences ?? []
  const audienceName = (id: string) => audiences.find((item) => item.id === id)?.name ?? ""

  const leads: MarketingLead[] = (flow?.customers ?? []).map((company) => ({
    id: company.id,
    company,
    contact: flow?.people?.find((person) => person.customerId === company.id),
  }))
  useSectionCount(flow ? leads.length : null)

  const openUrl = (url: string) => window.open(url, "_blank", "noopener,noreferrer")

  function actionsFor(lead: MarketingLead): ItemActions {
    const { company, contact } = lead
    return {
      noun: "lead",
      name: company.name,
      onOpen: company.url ? () => openUrl(company.url) : undefined,
      extra: (
        <>
          <DropdownMenuItem onSelect={() => setEditing(lead)}>Edit</DropdownMenuItem>
          {contact?.email && <DropdownMenuItem asChild><a href={`mailto:${encodeURIComponent(contact.email)}`}>Email {contact.name}</a></DropdownMenuItem>}
          {contact?.email && <DropdownMenuItem onSelect={() => void navigator.clipboard?.writeText(contact.email!).then(() => toast.success("Copied."))}>Copy email</DropdownMenuItem>}
          {contact && !contact.email && <DropdownMenuItem onSelect={() => void act({ action: "find-emails", ids: [contact.id] })}>Find email</DropdownMenuItem>}
          {!contact && <DropdownMenuItem onSelect={() => void act({ action: "find-contacts", ids: [company.id] })}>Find contacts</DropdownMenuItem>}
          {contact?.linkedin && <DropdownMenuItem asChild><a href={contact.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></DropdownMenuItem>}
        </>
      ),
      onDelete: () => act({ action: "remove", step: "customers", id: company.id }),
      deleteMessage: "They'll be removed from your leads.",
    }
  }

  const subtitle = (lead: MarketingLead) => [lead.contact?.name, lead.contact?.title, lead.contact?.email].filter(Boolean).join(" · ") || hostOf(lead.company.url)

  const columns: CollectionColumn<MarketingLead>[] = [
    {
      header: "Company",
      className: "w-[22%]",
      cell: (lead) => (
        <span className="flex min-w-0 items-center gap-3">
          <LeadFavicon url={lead.company.url} name={lead.company.name} />
          <span className="min-w-0 truncate font-medium">{lead.company.name}</span>
        </span>
      ),
    },
    {
      header: "Website",
      className: "w-[14%]",
      cell: (lead) => <span className="block truncate text-muted-foreground">{hostOf(lead.company.url) || "—"}</span>,
    },
    {
      header: "Contact",
      className: "w-[16%]",
      cell: (lead) => <span className="block truncate">{lead.contact?.name || "—"}</span>,
    },
    {
      header: "Role",
      cell: (lead) => <span className="block truncate text-muted-foreground">{lead.contact?.title || "—"}</span>,
    },
    {
      header: "Email",
      className: "w-[18%]",
      cell: (lead) => <span className="block truncate text-muted-foreground">{lead.contact?.email || "—"}</span>,
    },
    {
      header: "Status",
      className: "w-[12%]",
      cell: (lead) => (
        <Badge variant="secondary" className="max-w-full rounded-full">
          <span className="truncate">{lead.contact?.email ? "Email ready" : lead.contact ? "Contact found" : "Lead"}</span>
        </Badge>
      ),
    },
  ]

  return (
    <div className="mt-5">
      <CollectionView
        className=""
        items={leads}
        getKey={(lead) => lead.id}
        loading={!flow}
        searchFields={(lead) => [
          lead.company.name,
          lead.company.url,
          lead.company.country,
          lead.company.industry,
          lead.company.description,
          lead.contact?.name,
          lead.contact?.title,
          lead.contact?.email,
          audienceName(lead.company.audienceId),
        ]}
        searchPlaceholder="Search leads"
        viewKey="leads"
        initialView="list"
        createAction={{ label: "New lead", onClick: () => setAdding(true) }}
        empty={{ icon: Contact, title: "No leads yet" }}
        card={(lead) => ({
          icon: <LeadFavicon url={lead.company.url} name={lead.company.name} />,
          title: lead.company.name,
          subtitle: subtitle(lead),
          placeholder: <LeadFavicon url={lead.company.url} name={lead.company.name} large />,
          onClick: () => setEditing(lead),
          ariaLabel: `Edit ${lead.company.name}`,
          menuLabel: `Options for ${lead.company.name}`,
        })}
        itemActions={actionsFor}
        columns={columns}
        tableClassName="table-fixed"
        row={(lead) => ({ subtitle: subtitle(lead) })}
      />
      <NewLeadDialog
        open={adding}
        onClose={() => setAdding(false)}
        audiences={audiences.map((item) => ({ value: item.id, label: item.name }))}
        addCompany={(values) => act({ action: "add", step: "customers", ...values })}
      />
      <EditCompanyLeadDialog
        lead={editing}
        audiences={audiences.map((item) => ({ value: item.id, label: item.name }))}
        onClose={() => setEditing(null)}
        onSave={(values) => act({ action: "customer", id: editing!.company.id, ...values })}
      />
    </div>
  )
}

function CompanyLeadFields({
  audiences,
  initial,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  audiences: { value: string; label: string }[]
  initial?: {
    name: string
    url: string
    audienceId: string
    country: string
    industry: string
    description: string
    contactName: string
    contactTitle: string
    contactEmail: string
    contactLinkedin: string
  }
  submitLabel: string
  onCancel: () => void
  onSubmit: (values: Record<string, string>) => Promise<void>
}) {
  const [values, setValues] = useState({
    name: initial?.name ?? "",
    url: initial?.url ?? "",
    audienceId: initial?.audienceId ?? "",
    country: initial?.country ?? "",
    industry: initial?.industry ?? "",
    description: initial?.description ?? "",
    contactName: initial?.contactName ?? "",
    contactTitle: initial?.contactTitle ?? "",
    contactEmail: initial?.contactEmail ?? "",
    contactLinkedin: initial?.contactLinkedin ?? "",
  })
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!values.name.trim() || busy) return
    setBusy(true)
    await onSubmit(values)
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Input value={values.name} onChange={(event) => set("name", event.target.value)} placeholder="Company name" aria-label="Company name" maxLength={80} />
      <Input value={values.url} onChange={(event) => set("url", event.target.value)} placeholder="Website" aria-label="Website" maxLength={300} />
      {audiences.length > 0 && (
        <Select value={values.audienceId || EVERYONE} onValueChange={(value) => set("audienceId", value === EVERYONE ? "" : value)}>
          <SelectTrigger aria-label="Audience" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={EVERYONE}>No audience</SelectItem>
            {audiences.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Input value={values.country} onChange={(event) => set("country", event.target.value)} placeholder="Country" aria-label="Country" maxLength={60} />
        <Input value={values.industry} onChange={(event) => set("industry", event.target.value)} placeholder="Industry" aria-label="Industry" maxLength={60} />
      </div>
      <Textarea value={values.description} onChange={(event) => set("description", event.target.value)} placeholder="Description" aria-label="Description" rows={3} maxLength={500} />
      <div className="space-y-3 border-t border-border pt-3">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact</p>
        <div className="grid grid-cols-2 gap-3">
          <Input value={values.contactName} onChange={(event) => set("contactName", event.target.value)} placeholder="Contact name" aria-label="Contact name" maxLength={80} />
          <Input value={values.contactTitle} onChange={(event) => set("contactTitle", event.target.value)} placeholder="Job title" aria-label="Job title" maxLength={120} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input type="email" value={values.contactEmail} onChange={(event) => set("contactEmail", event.target.value)} placeholder="Email" aria-label="Email" maxLength={200} />
          <Input value={values.contactLinkedin} onChange={(event) => set("contactLinkedin", event.target.value)} placeholder="LinkedIn URL" aria-label="LinkedIn URL" maxLength={300} />
        </div>
      </div>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy || !values.name.trim()}>{busy ? "Saving..." : submitLabel}</Button>
      </DialogFooter>
    </form>
  )
}

function EditCompanyLeadDialog({
  lead,
  audiences,
  onClose,
  onSave,
}: {
  lead: MarketingLead | null
  audiences: { value: string; label: string }[]
  onClose: () => void
  onSave: (values: Record<string, string>) => Promise<void>
}) {
  return (
    <Dialog open={Boolean(lead)} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit {lead?.company.name ?? "lead"}</DialogTitle>
          <DialogDescription className="sr-only">Change this lead&apos;s details.</DialogDescription>
        </DialogHeader>
        {lead && (
          <CompanyLeadFields
            key={lead.company.id}
            audiences={audiences}
            initial={{
              name: lead.company.name,
              url: lead.company.url,
              audienceId: lead.company.audienceId,
              country: lead.company.country,
              industry: lead.company.industry ?? "",
              description: lead.company.description,
              contactName: lead.contact?.name ?? "",
              contactTitle: lead.contact?.title ?? "",
              contactEmail: lead.contact?.email ?? "",
              contactLinkedin: lead.contact?.linkedin ?? "",
            }}
            submitLabel="Save"
            onCancel={onClose}
            onSubmit={async (values) => { await onSave(values); onClose() }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function NewLeadDialog({ open, onClose, audiences, addCompany }: {
  open: boolean
  onClose: () => void
  audiences: { value: string; label: string }[]
  addCompany: (values: Record<string, string>) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New lead</DialogTitle>
          <DialogDescription className="sr-only">New lead</DialogDescription>
        </DialogHeader>
        <CompanyLeadFields
          key={String(open)}
          audiences={audiences}
          submitLabel="Add"
          onCancel={onClose}
          onSubmit={async (values) => { await addCompany(values); onClose() }}
        />
      </DialogContent>
    </Dialog>
  )
}
