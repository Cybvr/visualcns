"use client"

import { useContext, useState } from "react"
import { Mail } from "lucide-react"

import { CompanyPageContext, useSectionCount } from "@/components/company/company-page-context"
import { EmailCard, FlowProjectContext, StepPage, copy, type Act } from "@/components/company/sections/marketing-flow"
import { EmailPostCard } from "@/components/company/sections/marketing-cards"
import { CollectionView } from "@/components/dashboard/collection-view"
import { EmailDraftDialog } from "@/components/dashboard/email/email-draft-dialog"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Email, FlowState } from "@/lib/marketing-flow"

/** Outreach: one email for each decision maker. */
export default function OutreachPage() {
  return <StepPage render={(flow, act) => <OutreachList flow={flow} act={act} />} />
}

type EmailFilter = "all" | "drafts" | "sent"

function OutreachList({ flow, act }: { flow: FlowState; act: Act }) {
  const company = useContext(CompanyPageContext)?.company
  const inProject = Boolean(useContext(FlowProjectContext))
  const [filter, setFilter] = useState<EmailFilter>("all")
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Email | null>(null)
  const [sending, setSending] = useState<Email | null>(null)
  const all = flow.emails ?? []
  useSectionCount(all.length)
  const counts = { all: all.length, drafts: all.filter((email) => !email.sent).length, sent: all.filter((email) => email.sent).length }
  const personOf = (email: Email) => flow.people?.find((p) => p.id === email.personId)
  const recipientOf = (email: Email) => personOf(email)?.name || email.to || ""
  const mailtoOf = (email: Email) => {
    const address = personOf(email)?.email || email.to
    return `mailto:${address ? encodeURIComponent(address) : ""}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`
  }
  const sendEmail = (email: Email) => {
    if (company) { setSending(email); return }
    window.location.href = mailtoOf(email)
    if (!email.sent) void act({ action: "email", id: email.id, sent: true })
  }
  const editingPerson = editing ? personOf(editing) : undefined
  const sendingPerson = sending ? personOf(sending) : undefined
  return (
    <>
      {!inProject && (
        <Tabs value={filter} onValueChange={(value) => setFilter(value as EmailFilter)}>
          <TabsList>
            {([["all", "All"], ["drafts", "Drafts"], ["sent", "Sent"]] as const).map(([value, label]) => (
              <TabsTrigger key={value} value={value}>{label} <span className="ml-1 surface-caption text-muted-foreground">{counts[value]}</span></TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      <CollectionView
        items={inProject ? all : all.filter((email) => filter === "all" || (filter === "sent") === Boolean(email.sent))}
        getKey={(email) => email.id}
        searchFields={(email) => [email.subject, email.body, email.to, personOf(email)?.name, personOf(email)?.company, personOf(email)?.email]}
        searchPlaceholder="Search emails"
        viewKey="marketing-outreach"
        cardsOnMobile
        fixedView="list"
        sorts={[
          { value: "subject", label: "Subject", get: (email) => email.subject.toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
          { value: "to", label: "Recipient", get: (email) => recipientOf(email).toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
        ]}
        defaultSort="subject"
        defaultDirection="asc"
        createAction={{ label: "New draft", onClick: () => setAdding(true) }}
        empty={{ icon: Mail, title: "No emails yet", description: "Write a draft to reach the people you found." }}
        gridItem={(email) => <EmailCard email={email} person={personOf(email)} act={act} />}
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        card={(email) => ({
          title: email.subject || "No subject",
          icon: <Mail className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <Mail className="size-8 text-muted-foreground/60" aria-hidden="true" />,
          onClick: () => setEditing(email),
          ariaLabel: `Edit ${email.subject || "email"}`,
        })}
        row={(email) => ({ subtitle: recipientOf(email) })}
        itemActions={(email) => ({
          noun: "email",
          name: email.subject || "No subject",
          onOpen: () => setEditing(email),
          extra: (
            <>
              <DropdownMenuItem onSelect={() => setEditing(email)}>Edit</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => copy(`${email.subject}\n\n${email.body}`)}>Copy</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => sendEmail(email)}>{company ? "Send email" : "Open in email"}</DropdownMenuItem>
            </>
          ),
          onDelete: () => act({ action: "remove", step: "emails", id: email.id }),
          deleteMessage: "This email will be removed.",
        })}
        listItem={(email) => <div className="mx-auto max-w-3xl pt-3"><EmailPostCard email={email} flow={flow} act={act} /></div>}
      />
      <EmailDraftDialog open={adding} onOpenChange={setAdding} title="New draft" submitLabel="Add" onSubmit={(values) => act({ action: "add", step: "emails", ...values })} />
      <EmailDraftDialog
        open={editing !== null}
        onOpenChange={(open) => { if (!open) setEditing(null) }}
        title="Edit email"
        person={editingPerson}
        initial={editing ? { to: editing.to ?? "", subject: editing.subject, body: editing.body } : undefined}
        submitLabel="Save"
        onSubmit={(values) => act({ action: "email", id: editing!.id, ...values })}
      />
      {company && sending && (
        <QuickEmailComposer
          open
          onOpenChange={(open) => { if (!open) setSending(null) }}
          email={sendingPerson?.email || sending.to || ""}
          name={sendingPerson?.name}
          companyName={sendingPerson?.company}
          initialSubject={sending.subject}
          initialBody={sending.body}
          companyScope={{ id: company.id, name: company.name, logoUrl: company.logoUrl, website: company.website, address: company.address, phone: company.phone }}
          onSent={() => { if (!sending.sent) void act({ action: "email", id: sending.id, sent: true }) }}
        />
      )}
    </>
  )
}

