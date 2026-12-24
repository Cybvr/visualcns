"use client"

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react"
import { ArrowLeft, Check, Download, Plus, Search, Upload, X } from "lucide-react"

import { usePageHeaderTitle } from "@/components/dashboard/page-title-context"
import { BottomSheet } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ContactList, EmailContact } from "./types"

type EmailListDetailProps = {
  list: ContactList
  contacts: EmailContact[]
  onBack: () => void
  /** Saves straight away. Resolves false when the change could not be saved. */
  onUpdate: (changes: Partial<Pick<ContactList, "name" | "contactEmails">>) => Promise<boolean>
  /** Saves emails that are not contacts yet. Resolves false when they could not be saved. */
  onCreateContacts: (emails: string[]) => Promise<boolean>
  onExport?: () => void
  resolveName: (email: string) => string
  contactInitials: (name: string, email: string) => string
  contactAvatarTone: (value: string) => string
}

type Toast = {
  text: string
  error?: boolean
  /** What Undo puts back or takes out. */
  removed?: { email: string; index: number }
  added?: string[]
}

const EMAIL_PATTERN = /[^\s,;"'<>()]+@[^\s,;"'<>()@]+\.[^\s,;"'<>()@.]+/g
const SINGLE_EMAIL = new RegExp(`^${EMAIL_PATTERN.source}$`)
// Plain buttons: the dashboard squares off the shared Button's corners.
const ROUND_BUTTON = "flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
const PILL_BUTTON = "flex h-13 items-center justify-center gap-2 rounded-full bg-button px-6 text-button-foreground outline-none transition-colors hover:bg-button/90 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
const SEARCH_FIELD = "h-12 w-full rounded-full border border-border bg-card pr-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"

function uniqueEmails(emails: string[]) {
  return [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))]
}

function peopleCount(count: number) {
  return `${count} ${count === 1 ? "person" : "people"}`
}

/** One list on the admin Email page: who is on it, with adding, removing, importing and exporting. */
export function EmailListDetail({ list, contacts, onBack, onUpdate, onCreateContacts, onExport, resolveName, contactInitials, contactAvatarTone }: EmailListDetailProps) {
  const [name, setName] = useState(list.name)
  const [query, setQuery] = useState("")
  const [adding, setAdding] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const emails = useMemo(() => uniqueEmails(list.contactEmails), [list.contactEmails])
  const term = query.trim().toLowerCase()
  const members = emails
    .map((email) => ({ email, name: resolveName(email) }))
    .filter((person) => !term || person.email.includes(term) || person.name.toLowerCase().includes(term))

  // Phones: the back arrow sits beside the page title, and the bar at the foot stays.
  const onBackRef = useRef(onBack)
  onBackRef.current = onBack
  const headerTitle = useMemo(() => (
    <span className="flex items-center gap-2">
      <button type="button" onClick={() => onBackRef.current()} aria-label="Back to lists" className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft className="size-5" aria-hidden="true" />
      </button>
      Email
    </span>
  ), [])
  usePageHeaderTitle(headerTitle)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 6000)
    return () => window.clearTimeout(timer)
  }, [toast])

  async function save(contactEmails: string[], done: Toast | null) {
    setToast(done)
    if (!await onUpdate({ contactEmails })) setToast({ text: "The list could not be saved.", error: true })
  }

  function addPeople(people: string[]) {
    const added = uniqueEmails(people).filter((email) => !emails.includes(email))
    if (!added.length) {
      setToast({ text: "No new people to add." })
      return
    }
    void save([...added, ...emails], { text: `Added ${peopleCount(added.length)}`, added })
  }

  async function addFromSheet(people: string[], newContacts: string[]) {
    setAdding(false)
    if (newContacts.length && !await onCreateContacts(newContacts)) {
      setToast({ text: "The new contact could not be saved, so no one was added.", error: true })
      return
    }
    addPeople(people)
  }

  function removePerson(person: { email: string; name: string }) {
    void save(emails.filter((email) => email !== person.email), {
      text: `Removed ${person.name}`,
      removed: { email: person.email, index: emails.indexOf(person.email) },
    })
  }

  function undo() {
    if (toast?.removed) {
      const { email, index } = toast.removed
      const rest = emails.filter((item) => item !== email)
      void save([...rest.slice(0, index), email, ...rest.slice(index)], null)
    } else if (toast?.added) {
      const added = new Set(toast.added)
      void save(emails.filter((email) => !added.has(email)), null)
    }
  }

  async function saveName() {
    const next = name.trim()
    if (!next || next === list.name) {
      setName(list.name)
      return
    }
    if (!await onUpdate({ name: next })) {
      setName(list.name)
      setToast({ text: "The list could not be saved.", error: true })
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    try {
      addPeople((await file.text()).match(EMAIL_PATTERN) ?? [])
    } catch {
      setToast({ text: "The file could not be read.", error: true })
    }
  }

  return (
    <section className="min-h-0 w-full min-w-0 flex-1 max-md:pb-20 lg:overflow-y-auto" aria-label={list.name}>
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" className="shrink-0 max-md:hidden" onClick={onBack} aria-label="Back to lists"><ArrowLeft aria-hidden="true" /></Button>
        {/* Fields take their text size from the element around them. */}
        <div className="min-w-0 flex-1 text-xl">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => void saveName()}
            onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur() }}
            maxLength={80}
            aria-label="List name"
            className="w-full truncate rounded-md bg-transparent text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <input ref={fileRef} type="file" accept=".csv,.txt,text/csv,text/plain" className="hidden" onChange={(event) => void importFile(event)} />
        <button type="button" className={ROUND_BUTTON} onClick={() => fileRef.current?.click()} aria-label="Import people from a CSV" title="Import CSV"><Upload className="size-5" aria-hidden="true" /></button>
        {onExport && <button type="button" className={ROUND_BUTTON} onClick={onExport} disabled={!emails.length} aria-label="Export this list as a CSV" title="Export CSV"><Download className="size-5" aria-hidden="true" /></button>}
        <Button type="button" className="shrink-0 max-md:hidden" onClick={() => setAdding(true)}><Plus aria-hidden="true" />Add people</Button>
      </div>
      <div className="mt-1 text-sm text-muted-foreground">{peopleCount(emails.length)}</div>

      <div className="relative mt-4 pb-4">
        <Search className="pointer-events-none absolute top-6 left-5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search this list" aria-label="Search this list" className={cn(SEARCH_FIELD, "pl-12")} />
      </div>

      {members.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{emails.length ? "No one on this list matches your search." : "No one is on this list yet."}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
          {members.map((person) => (
            <li key={person.email} className="flex items-center gap-3 py-3 pr-2 pl-3">
              <PersonSummary {...person} initials={contactInitials(person.name, person.email)} tone={contactAvatarTone(person.email)} />
              <button type="button" onClick={() => removePerson(person)} aria-label={`Remove ${person.name}`} title="Remove" className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                <X className="size-5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" onClick={() => setAdding(true)} className={cn(PILL_BUTTON, "fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 shadow-lg md:hidden")}>
        <Plus className="size-5" aria-hidden="true" />Add people
      </button>

      <div aria-live="polite">
        {toast && (
          <div className="fixed inset-x-4 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-40 flex min-h-13 items-center gap-3 rounded-full border border-border bg-card py-1 pr-3 pl-5 shadow-lg md:inset-x-auto md:right-6 md:bottom-6 md:w-96">
            <span className={cn("min-w-0 flex-1 truncate", toast.error ? "text-destructive" : "text-foreground")}>{toast.text}</span>
            {(toast.removed || toast.added) && <button type="button" onClick={undo} className="min-h-11 shrink-0 rounded-full px-3 font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring">Undo</button>}
          </div>
        )}
      </div>

      <BottomSheet open={adding} onOpenChange={setAdding} title={`Add to ${list.name}`} className="company-shell">
        <AddPeople
          contacts={contacts.filter((contact) => !emails.includes(contact.email))}
          members={emails}
          onAdd={(people, newContacts) => void addFromSheet(people, newContacts)}
          contactInitials={contactInitials}
          contactAvatarTone={contactAvatarTone}
        />
      </BottomSheet>
    </section>
  )
}

function PersonSummary({ name, email, initials, tone }: { name: string; email: string; initials: string; tone: string }) {
  return (
    <>
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-medium", tone)} aria-hidden="true">{initials}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-foreground">{name}</span>
        <span className="block text-sm text-muted-foreground [overflow-wrap:anywhere]">{email}</span>
      </span>
    </>
  )
}

/** The Add people sheet. Mounted only while open, so it starts clean each time. */
function AddPeople({ contacts, members, onAdd, contactInitials, contactAvatarTone }: Pick<EmailListDetailProps, "contacts" | "contactInitials" | "contactAvatarTone"> & { members: string[]; onAdd: (emails: string[], newContacts: string[]) => void }) {
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  // Typed emails that aren't contacts yet.
  const [newEmails, setNewEmails] = useState<string[]>([])
  const searchRef = useRef<HTMLInputElement>(null)
  const term = query.trim().toLowerCase()
  const onList = members.includes(term)
  const typedEmail = SINGLE_EMAIL.test(term) && !onList && !newEmails.includes(term) && !contacts.some((contact) => contact.email === term) ? term : ""
  const people = [...newEmails.map((email) => ({ email, name: email.split("@")[0], label: "" })), ...contacts]

  function addTyped() {
    if (!typedEmail) return
    setNewEmails((current) => [typedEmail, ...current])
    setPicked((current) => [...current, typedEmail])
    setQuery("")
    searchRef.current?.focus()
  }

  const visible = people.filter((contact) => !term || [contact.name, contact.label, contact.email].some((value) => value.toLowerCase().includes(term)))

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <input ref={searchRef} type="search" inputMode="email" autoCapitalize="none" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") addTyped() }} placeholder="Search or type an email" aria-label="Search your contacts or type an email" className={cn(SEARCH_FIELD, "pr-12 pl-5")} />
        {query && (
          <button type="button" onClick={() => { setQuery(""); searchRef.current?.focus() }} aria-label="Clear" className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="h-[50dvh] overflow-y-auto">
        {typedEmail && (
          <button type="button" onClick={addTyped} className="mb-3 flex w-full items-center gap-3 rounded-3xl border border-border bg-card px-3 py-3 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true"><Plus className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-medium text-primary [overflow-wrap:anywhere]">Add {typedEmail}</span>
              <span className="block text-sm text-muted-foreground">New contact</span>
            </span>
          </button>
        )}
        {visible.length === 0 ? typedEmail ? null : (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">{onList ? "Already on this list." : term ? "No contacts match. Type a full email to add someone new." : "Type an email to add someone new."}</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {visible.map((contact) => {
              const checked = picked.includes(contact.email)
              return (
                <li key={contact.email}>
                  <label className={cn("flex cursor-pointer items-center gap-3 px-3 py-3 has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset", checked && "bg-primary/10")}>
                    <PersonSummary name={contact.name} email={contact.email} initials={contactInitials(contact.name, contact.email)} tone={contactAvatarTone(contact.email)} />
                    <input type="checkbox" checked={checked} onChange={() => setPicked((current) => checked ? current.filter((email) => email !== contact.email) : [...current, contact.email])} className="sr-only" />
                    <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-lg border", checked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground")} aria-hidden="true">{checked && <Check className="size-4" />}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <button type="button" className={cn(PILL_BUTTON, "w-full disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100")} disabled={!picked.length} onClick={() => onAdd(picked, newEmails.filter((email) => picked.includes(email)))}>{picked.length ? `Add ${picked.length}` : "Add"}</button>
    </div>
  )
}
