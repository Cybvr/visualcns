"use client"

import { useContext, useState } from "react"
import { Mail } from "lucide-react"

import { CompanyPageContext, useSectionCount } from "@/components/company/company-page-context"
import { EmailCard, FlowProjectContext, StepPage, copy, type Act } from "@/components/company/sections/marketing-flow"
import { useOpenItem } from "@/components/company/use-open-item"
import { EmailPostCard } from "@/components/company/sections/marketing-cards"
import { CollectionView } from "@/components/dashboard/collection-view"
import { SendEmailComposer } from "@/components/company/sections/send-email-composer"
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
  const openItem = useOpenItem()
  const open = (id: string) => openItem?.("outreach", id)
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
        createAction={{ label: "New draft", onClick: () => open("new") }}
        empty={{ icon: Mail, title: "No emails yet", description: "Write a draft to reach the people you found." }}
        gridItem={(email) => <EmailCard email={email} person={personOf(email)} act={act} />}
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        card={(email) => ({
          title: email.subject || "No subject",
          icon: <Mail className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <Mail className="size-8 text-muted-foreground/60" aria-hidden="true" />,
          onClick: () => open(email.id),
          ariaLabel: `Edit ${email.subject || "email"}`,
        })}
        row={(email) => ({ subtitle: recipientOf(email) })}
        itemActions={(email) => ({
          noun: "email",
          name: email.subject || "No subject",
          onOpen: () => open(email.id),
          extra: (
            <>
              <DropdownMenuItem onSelect={() => open(email.id)}>Edit</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => copy(`${email.subject}\n\n${email.body}`)}>Copy</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => sendEmail(email)}>{company ? "Send email" : "Open in email"}</DropdownMenuItem>
            </>
          ),
          onDelete: () => act({ action: "remove", step: "emails", id: email.id }),
          deleteMessage: "This email will be removed.",
        })}
        listItem={(email) => <div className="mx-auto max-w-3xl pt-3"><EmailPostCard email={email} flow={flow} act={act} /></div>}
      />
      {sending && <SendEmailComposer email={sending} person={personOf(sending)} act={act} onClose={() => setSending(null)} />}
    </>
  )
}

