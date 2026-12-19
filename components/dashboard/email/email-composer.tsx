"use client"

import { ArrowLeft, ChevronDown, Clock, Eye, FileText, MoreVertical, Paperclip, Trash2, Users, X } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { IoSend } from "react-icons/io5"

import { RichTextEditor } from "@/components/dashboard/rich-text-editor"
import { ReactIcon } from "@/components/react-icon"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import type { EmailDraftRecord } from "@/lib/email-drafts"
import type { ContactList, EmailContact, EmailMessageKind, EmailTemplate } from "./types"
import { openEmailLinksInNewTab } from "@/components/dashboard/email/email-content-frame"
import { isDesignedEmailHtml } from "@/components/dashboard/email/email-preview"

type Notice = { tone: "success" | "error"; text: string } | null

function matchingContacts(contacts: EmailContact[], query: string): EmailContact[] {
  const search = query.trim().toLowerCase()
  if (!search) return []
  return contacts
    .filter((contact) => `${contact.name} ${contact.email} ${contact.label}`.toLowerCase().includes(search))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
    .slice(0, 6)
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type ToSuggestion = { kind: "list"; list: ContactList } | { kind: "contact"; contact: EmailContact }

/** An entered address shown as a removable badge, named when it's a saved contact. */
function EmailChip({ email, contacts, onRemove, onEdit }: { email: string; contacts: EmailContact[]; onRemove: () => void; onEdit?: () => void }) {
  const contact = contacts.find((item) => item.email.toLowerCase() === email.toLowerCase())
  const invalid = !EMAIL_PATTERN.test(email)
  return (
    <span
      title={invalid ? `${email} isn't a valid email address` : email}
      className={cn("inline-flex h-6 min-w-0 max-w-full shrink-0 items-center gap-1 rounded-full py-0.5 pl-2.5 pr-1 text-xs font-medium", invalid ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground")}
    >
      {onEdit ? (
        <button type="button" onClick={onEdit} className="min-w-0 truncate outline-none">{contact?.name || email}</button>
      ) : (
        <span className="min-w-0 truncate">{contact?.name || email}</span>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${email}`}
        className="grid size-4 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-3" aria-hidden="true" />
      </button>
    </span>
  )
}

export type EmailComposerProps = {
  composeOpen: boolean
  /** Drafts open as a full page; new-mail compose stays a docked popup. */
  fullPage: boolean
  /** The Compose page: sits in the page itself, with no popup header. */
  inline?: boolean
  composeMinimized: boolean
  setComposeMinimized: (value: boolean | ((current: boolean) => boolean)) => void
  closeCompose: () => void
  subject: string
  setSubject: (value: string) => void
  senderAddress: string
  senderOptions: string[]
  setSenderAddress: (value: string) => void
  brandedEmail: boolean
  setBrandedEmail: (value: boolean) => void
  showOpsDetail: boolean
  cleanSenderDisplay: (value: string) => string
  messageKind: EmailMessageKind
  setMessageKind: (value: EmailMessageKind) => void
  selectedList: ContactList | null
  handleRecipientChange: (value: string) => void
  contacts: EmailContact[]
  contactInitials: (name: string, email: string) => string
  contactAvatarTone: (value: string) => string
  to: string
  /** Comma-separated addresses to copy. */
  cc: string
  setCc: (value: string) => void
  selectedListId: string
  setSelectedListId: (value: string) => void
  lists: ContactList[]
  body: string
  setBody: (value: string) => void
  attachments: File[]
  addAttachments: (files: File[]) => Promise<void>
  removeAttachment: (index: number) => void
  preparingAttachments: boolean
  senderConfigured: boolean
  sending: boolean
  scheduleEnabled: boolean
  setScheduleEnabled: (value: boolean) => void
  scheduleAt: string
  scheduleMin: string
  setScheduleAt: (value: string) => void
  sendEmail: () => void
  draftStatus: "idle" | "saving" | "saved" | "error"
  savingDraft: boolean
  setComposerPreviewOpen: (value: boolean) => void
  templates: EmailTemplate[]
  selectedTemplate: EmailTemplate | null
  applyTemplate: (id: string) => void
  editingDraftId: string | null
  removeDraft: (id: string) => void
  clearComposer: () => void
  htmlToText: (value: string) => string
  composerPreviewOpen: boolean
  composerPreviewHtml: () => string
  sendNotice: Notice
}

export function EmailComposer({
  composeOpen,
  fullPage,
  inline = false,
  composeMinimized,
  setComposeMinimized,
  closeCompose,
  subject,
  setSubject,
  senderAddress,
  senderOptions,
  setSenderAddress,
  brandedEmail,
  setBrandedEmail,
  showOpsDetail,
  cleanSenderDisplay,
  messageKind,
  setMessageKind,
  selectedList,
  handleRecipientChange,
  contacts,
  contactInitials,
  contactAvatarTone,
  to,
  cc,
  setCc,
  selectedListId,
  setSelectedListId,
  lists,
  body,
  setBody,
  attachments,
  addAttachments,
  removeAttachment,
  preparingAttachments,
  senderConfigured,
  sending,
  scheduleEnabled,
  setScheduleEnabled,
  scheduleAt,
  scheduleMin,
  setScheduleAt,
  sendEmail,
  draftStatus,
  savingDraft,
  setComposerPreviewOpen,
  templates,
  selectedTemplate,
  applyTemplate,
  editingDraftId,
  removeDraft,
  clearComposer,
  htmlToText,
  composerPreviewOpen,
  composerPreviewHtml,
  sendNotice,
}: EmailComposerProps) {
  const [recipientSuggestionsOpen, setRecipientSuggestionsOpen] = useState(false)
  const [activeRecipientIndex, setActiveRecipientIndex] = useState(0)
  const [ccSuggestionsOpen, setCcSuggestionsOpen] = useState(false)
  const [activeCcIndex, setActiveCcIndex] = useState(0)
  const attachmentInputRef = useRef<HTMLInputElement>(null)

  // To is kept like Cc, "a@x.com, b@y.com, draft": finished addresses are badges and
  // the input holds the one being typed. A contact list sits beside them as its own badge.
  const toInputRef = useRef<HTMLInputElement>(null)
  const toParts = to.split(/[,;]/)
  const toChips = toParts.slice(0, -1).map((email) => email.trim()).filter(Boolean)
  const toDraft = toParts.at(-1) ?? ""
  const toQuery = toDraft.trim()
  const toSuggestions = useMemo<ToSuggestion[]>(() => {
    const search = toQuery.toLowerCase()
    const entered = new Set(toChips.map((email) => email.toLowerCase()))
    const listMatches = lists
      .filter((list) => list.id !== selectedListId && (!search || list.name.toLowerCase().includes(search)))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
      .slice(0, 5)
    const contactMatches = matchingContacts(contacts, toQuery).filter((contact) => !entered.has(contact.email.toLowerCase()))
    return [...listMatches.map((list) => ({ kind: "list" as const, list })), ...contactMatches.map((contact) => ({ kind: "contact" as const, contact }))]
    // toChips is derived from `to`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contacts, lists, selectedListId, to])

  function writeTo(chips: string[], draft: string) {
    handleRecipientChange(chips.length ? `${chips.join(", ")}, ${draft.trimStart()}` : draft.trimStart())
  }

  function pickSuggestion(suggestion: ToSuggestion) {
    if (suggestion.kind === "list") {
      setSelectedListId(suggestion.list.id)
      writeTo(toChips, "")
    } else {
      writeTo([...toChips, suggestion.contact.email], "")
    }
    setActiveRecipientIndex(0)
    setRecipientSuggestionsOpen(false)
    requestAnimationFrame(() => toInputRef.current?.focus())
  }

  const ccQuery = cc.split(/[,;]/).at(-1)?.trim() ?? ""
  const ccMatches = useMemo(() => {
    const entered = new Set(cc.split(/[,;]/).slice(0, -1).map((email) => email.trim().toLowerCase()))
    return matchingContacts(contacts, ccQuery).filter((contact) => !entered.has(contact.email.toLowerCase()))
  }, [cc, ccQuery, contacts])

  // Cc is kept as "a@x.com, b@y.com, draft": every finished address is a badge,
  // and the input only holds the one being typed.
  const ccInputRef = useRef<HTMLInputElement>(null)
  const ccParts = cc.split(/[,;]/)
  const ccChips = ccParts.slice(0, -1).map((email) => email.trim()).filter(Boolean)
  const ccDraft = ccParts.at(-1) ?? ""
  const typedRecipients = [...toChips, toDraft.trim()].filter(Boolean)
  const listReady = !selectedListId || Boolean(selectedList?.contactEmails.length && selectedList.contactEmails.every((email) => EMAIL_PATTERN.test(email.trim())))
  const hasRecipient = listReady && (Boolean(selectedListId) || typedRecipients.length > 0) && typedRecipients.every((email) => EMAIL_PATTERN.test(email))
  const sendDisabled = !senderConfigured || !senderAddress.trim() || !hasRecipient || sending || preparingAttachments || !subject.trim() || !htmlToText(body).trim() || (scheduleEnabled && !scheduleAt)

  function writeCc(chips: string[], draft: string) {
    setCc(chips.length ? `${chips.join(", ")}, ${draft.trimStart()}` : draft.trimStart())
  }

  // A Cc filled in from elsewhere (a reply, a draft) becomes badges too.
  useEffect(() => {
    if (document.activeElement !== ccInputRef.current && EMAIL_PATTERN.test(ccDraft.trim())) writeCc([...ccChips, ccDraft.trim()], "")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cc])

  // A recipient filled in from elsewhere (a reply, a draft, a share button) becomes a badge too.
  useEffect(() => {
    if (document.activeElement !== toInputRef.current && EMAIL_PATTERN.test(toDraft.trim())) writeTo([...toChips, toDraft.trim()], "")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to])

  function selectCc(contact: EmailContact) {
    const separator = Math.max(cc.lastIndexOf(","), cc.lastIndexOf(";"))
    const previous = separator < 0 ? "" : `${cc.slice(0, separator + 1).trimEnd()} `
    setCc(`${previous}${contact.email}, `)
    setCcSuggestionsOpen(false)
  }

  if (!composeOpen) return null

  return (
    <>
      <div className={inline ? "flex w-full" : fullPage ? "fixed inset-0 z-40 flex" : "fixed inset-x-0 bottom-0 z-40 flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end"}>
        <div className={inline
          ? "flex h-[calc(100svh-9rem)] min-h-[28rem] w-full flex-col overflow-hidden rounded-md border border-border bg-card"
          : fullPage
          ? "flex h-full w-full flex-col overflow-hidden bg-background"
          : cn("flex w-full flex-col overflow-hidden border border-border bg-card shadow-2xl sm:w-[512px] sm:max-w-[calc(100vw-3rem)] sm:rounded-t-xl", composeMinimized ? "h-auto" : "h-[100svh] sm:h-[560px] sm:max-h-[calc(100svh-2rem)]")}>
          {inline ? null : fullPage ? (
            /* Drafts: a full-page surface with a back arrow — not a popup. */
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 py-2.5 text-foreground">
              <button type="button" onClick={closeCompose} aria-label="Back" className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded outline-none transition-colors hover:bg-muted"><ArrowLeft className="size-5" aria-hidden="true" /></button>
              <div className="flex shrink-0 items-center gap-1">
                <Button type="button" onClick={sendEmail} size="icon" variant="ghost" aria-label={scheduleEnabled ? "Schedule email" : "Send email"} title={scheduleEnabled ? "Schedule email" : "Send email"} disabled={sendDisabled}>
                  {sending ? <Skeleton className="size-4 rounded-sm" aria-hidden="true" /> : scheduleEnabled ? <Clock className="size-4" aria-hidden="true" /> : <ReactIcon icon={IoSend} className="size-4" aria-hidden="true" />}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" aria-label="More email actions" title="More email actions"><MoreVertical className="size-5" aria-hidden="true" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem onSelect={() => setComposerPreviewOpen(true)}><Eye aria-hidden="true" />Preview</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel>Templates</DropdownMenuLabel>
                    <DropdownMenuItem onSelect={() => applyTemplate("")}><FileText aria-hidden="true" />Start without a template</DropdownMenuItem>
                    {[...templates].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })).map((template) => (
                      <DropdownMenuItem key={template.id} onSelect={() => applyTemplate(template.id)}><FileText aria-hidden="true" /><span className="truncate">{template.name}</span></DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => { if (editingDraftId) void removeDraft(editingDraftId); clearComposer(); closeCompose() }}><Trash2 aria-hidden="true" />Delete draft</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ) : (
            /* New mail: the docked compose popup. */
            <div className="flex shrink-0 items-center justify-between gap-2 bg-neutral-800 px-4 py-2 text-white dark:bg-neutral-900">
              <button type="button" onClick={() => setComposeMinimized(!composeMinimized)} className="min-w-0 flex-1 truncate text-left text-sm font-medium outline-none" title={composeMinimized ? "Expand" : "Minimize"}>{subject.trim() || "New message"}</button>
              <div className="flex shrink-0 items-center gap-1"><button type="button" onClick={() => setComposeMinimized(!composeMinimized)} aria-label={composeMinimized ? "Expand" : "Minimize"} className="flex size-7 items-center justify-center rounded text-white/80 outline-none transition-colors hover:bg-white/15 hover:text-white"><ChevronDown className={cn("size-4 transition-transform", composeMinimized && "rotate-180")} aria-hidden="true" /></button><button type="button" onClick={closeCompose} aria-label="Close" className="flex size-7 items-center justify-center rounded text-white/80 outline-none transition-colors hover:bg-white/15 hover:text-white"><X className="size-4" aria-hidden="true" /></button></div>
            </div>
          )}

          {(fullPage || inline || !composeMinimized) && (
            <form
              id="email-compose-form"
              autoComplete="off"
              onSubmit={(event) => event.preventDefault()}
              // Enter in a field cannot send; only an explicit Send button action does.
              onKeyDown={(event) => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault() }}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_9rem] items-center border-b border-border"><div className="flex min-w-0 items-center gap-2 px-4 py-2"><span className="shrink-0 text-xs font-medium text-muted-foreground">From</span>{senderOptions.length > 1 ? <Select value={senderAddress} onValueChange={setSenderAddress}><SelectTrigger aria-label="Sender address" className="h-7 min-w-0 flex-1 border-0 bg-transparent px-0 text-left text-sm shadow-none hover:bg-transparent data-[state=open]:bg-transparent"><SelectValue /></SelectTrigger><SelectContent align="start" className="w-72">{senderOptions.map((sender) => <SelectItem key={sender} value={sender}>{cleanSenderDisplay(sender)}</SelectItem>)}</SelectContent></Select> : <p className="min-w-0 truncate text-sm">{cleanSenderDisplay(senderAddress || (showOpsDetail ? "Not configured" : "Not available yet"))}</p>}</div><div className="px-3 py-1"><Select value={messageKind} onValueChange={(value) => setMessageKind(value as EmailMessageKind)}><SelectTrigger aria-label="Message type" className="h-7 w-full border-0 bg-transparent px-1 text-xs shadow-none hover:bg-transparent data-[state=open]:bg-transparent"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="transactional">Service message</SelectItem><SelectItem value="marketing">Marketing email</SelectItem></SelectContent></Select></div></div>

              {/* To: addresses and a contact list together, as badges, like Cc. Typing (or just clicking in) suggests lists and contacts. */}
              <div className="relative flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-4 py-1.5" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setRecipientSuggestionsOpen(false) }}>
                <label htmlFor="email-to" className="shrink-0 text-xs font-medium text-muted-foreground">To</label>
                {selectedList && (
                  <span className="inline-flex h-6 min-w-0 max-w-full shrink-0 items-center gap-1 rounded-full bg-primary/10 py-0.5 pl-2.5 pr-1 text-xs font-medium text-foreground" title={`${selectedList.contactEmails.length} contacts`}>
                    <Users className="size-3 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 truncate">{selectedList.name} ({selectedList.contactEmails.length})</span>
                    <button type="button" onClick={() => setSelectedListId("")} aria-label={`Remove list ${selectedList.name}`} className="grid size-4 shrink-0 place-items-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </span>
                )}
                {toChips.map((email, index) => (
                  <EmailChip key={`${email}-${index}`} email={email} contacts={contacts} onRemove={() => writeTo(toChips.filter((_, i) => i !== index), toDraft)} />
                ))}
                <Input
                  ref={toInputRef}
                  id="email-to"
                  name="message-to"
                  type="text"
                  inputMode="email"
                  autoComplete="off"
                  aria-autocomplete="list"
                  aria-expanded={recipientSuggestionsOpen && toSuggestions.length > 0}
                  aria-controls="email-to-suggestions"
                  aria-activedescendant={recipientSuggestionsOpen && toSuggestions.length ? `email-to-option-${Math.min(activeRecipientIndex, toSuggestions.length - 1)}` : undefined}
                  value={toDraft.trimStart()}
                  onFocus={() => { setActiveRecipientIndex(0); setRecipientSuggestionsOpen(true) }}
                  onBlur={(event) => {
                    // Picking a suggestion moves focus inside the field, so don't turn the half-typed text into a badge then.
                    if (toDraft.trim() && !event.currentTarget.parentElement?.contains(event.relatedTarget)) writeTo([...toChips, toDraft.trim()], "")
                  }}
                  onChange={(event) => {
                    // A comma, semicolon or space finishes an address and turns it into a badge.
                    const parts = event.target.value.split(/[,;\s]+/)
                    const draft = parts.pop() ?? ""
                    writeTo([...toChips, ...parts.filter(Boolean)], draft)
                    setActiveRecipientIndex(0)
                    setRecipientSuggestionsOpen(true)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Backspace" && !toDraft.trim()) {
                      if (toChips.length) { event.preventDefault(); writeTo(toChips.slice(0, -1), ""); return }
                      if (selectedListId) { event.preventDefault(); setSelectedListId(""); return }
                    }
                    if (event.key === "Enter" && toDraft.trim() && !(recipientSuggestionsOpen && toSuggestions.length)) { event.preventDefault(); writeTo([...toChips, toDraft.trim()], ""); return }
                    if (!recipientSuggestionsOpen) return
                    if (event.key === "ArrowDown" && toSuggestions.length) { event.preventDefault(); setActiveRecipientIndex((index) => (index + 1) % toSuggestions.length) }
                    if (event.key === "ArrowUp" && toSuggestions.length) { event.preventDefault(); setActiveRecipientIndex((index) => (index - 1 + toSuggestions.length) % toSuggestions.length) }
                    if (event.key === "Enter" && toSuggestions.length) { event.preventDefault(); pickSuggestion(toSuggestions[activeRecipientIndex] ?? toSuggestions[0]) }
                    if (event.key === "Escape") { event.preventDefault(); setRecipientSuggestionsOpen(false) }
                  }}
                  placeholder={toChips.length || selectedList ? "" : "Add emails or a list"}
                  className="h-8 w-auto min-w-32 flex-1 border-0 px-0 shadow-none focus-visible:ring-0"
                />
                {recipientSuggestionsOpen && toSuggestions.length > 0 && (
                  <div id="email-to-suggestions" role="listbox" aria-label="Lists and contacts" className="absolute left-4 right-4 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
                    {toSuggestions.map((suggestion, index) => (
                      <button
                        key={suggestion.kind === "list" ? `list-${suggestion.list.id}` : suggestion.contact.email}
                        id={`email-to-option-${index}`}
                        type="button"
                        role="option"
                        aria-selected={index === activeRecipientIndex}
                        tabIndex={-1}
                        onClick={() => pickSuggestion(suggestion)}
                        className={cn("flex w-full items-center gap-3 rounded px-2 py-2 text-left outline-none hover:bg-accent", index === activeRecipientIndex && "bg-accent")}
                      >
                        {suggestion.kind === "list" ? (
                          <>
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-foreground"><Users className="size-4" aria-hidden="true" /></span>
                            <span className="min-w-0"><span className="block truncate text-sm font-medium">{suggestion.list.name}</span><span className="block truncate text-xs text-muted-foreground">List · {suggestion.list.contactEmails.length} contacts</span></span>
                          </>
                        ) : (
                          <>
                            <Avatar className={cn("size-9 shrink-0", contactAvatarTone(suggestion.contact.name || suggestion.contact.email))}><AvatarFallback className="bg-transparent text-xs font-medium">{contactInitials(suggestion.contact.name, suggestion.contact.email)}</AvatarFallback></Avatar>
                            <span className="min-w-0"><span className="block truncate text-sm font-medium">{suggestion.contact.name || "Unnamed contact"}</span><span className="block truncate text-xs text-muted-foreground">{suggestion.contact.email}</span></span>
                          </>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {messageKind === "transactional" && (
                <div className="relative flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-4 py-1.5" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setCcSuggestionsOpen(false) }}>
                  <label htmlFor="email-cc" className="shrink-0 text-xs font-medium text-muted-foreground">Cc</label>
                  {ccChips.map((email, index) => (
                    <EmailChip key={`${email}-${index}`} email={email} contacts={contacts} onRemove={() => writeCc(ccChips.filter((_, i) => i !== index), ccDraft)} />
                  ))}
                  <Input
                    ref={ccInputRef}
                    id="email-cc"
                    name="message-cc"
                    type="text"
                    inputMode="email"
                    autoComplete="off"
                    aria-autocomplete="list"
                    aria-expanded={ccSuggestionsOpen && Boolean(ccQuery)}
                    aria-controls="email-cc-suggestions"
                    aria-activedescendant={ccSuggestionsOpen && ccMatches.length ? `email-cc-option-${Math.min(activeCcIndex, ccMatches.length - 1)}` : undefined}
                    value={ccDraft.trimStart()}
                    onFocus={() => setCcSuggestionsOpen(Boolean(ccQuery))}
                    onBlur={(event) => {
                      // Picking a suggestion moves focus inside the field, so don't turn the half-typed text into a badge then.
                      if (ccDraft.trim() && !event.currentTarget.parentElement?.contains(event.relatedTarget)) writeCc([...ccChips, ccDraft.trim()], "")
                    }}
                    onChange={(event) => {
                      // A comma, semicolon or space finishes an address and turns it into a badge.
                      const parts = event.target.value.split(/[,;\s]+/)
                      const draft = parts.pop() ?? ""
                      writeCc([...ccChips, ...parts.filter(Boolean)], draft)
                      setActiveCcIndex(0)
                      setCcSuggestionsOpen(Boolean(draft.trim()))
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Backspace" && !ccDraft.trim() && ccChips.length) { event.preventDefault(); writeCc(ccChips.slice(0, -1), ""); return }
                      if (event.key === "Enter" && ccDraft.trim() && !(ccSuggestionsOpen && ccMatches.length)) { event.preventDefault(); writeCc([...ccChips, ccDraft.trim()], ""); setCcSuggestionsOpen(false); return }
                      if (!ccSuggestionsOpen) return
                      if (event.key === "ArrowDown" && ccMatches.length) { event.preventDefault(); setActiveCcIndex((index) => (index + 1) % ccMatches.length) }
                      if (event.key === "ArrowUp" && ccMatches.length) { event.preventDefault(); setActiveCcIndex((index) => (index - 1 + ccMatches.length) % ccMatches.length) }
                      if (event.key === "Enter") { event.preventDefault(); if (ccMatches.length) selectCc(ccMatches[activeCcIndex] ?? ccMatches[0]); else setCcSuggestionsOpen(false) }
                      if (event.key === "Escape") { event.preventDefault(); setCcSuggestionsOpen(false) }
                    }}
                    placeholder={ccChips.length ? "" : "Add emails"}
                    className="h-8 w-auto min-w-32 flex-1 border-0 px-0 shadow-none focus-visible:ring-0"
                  />
                  {ccSuggestionsOpen && ccQuery && (
                    <div id="email-cc-suggestions" role="listbox" aria-label="Matching Cc contacts" className="absolute left-4 right-4 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
                      {ccMatches.length ? ccMatches.map((contact, index) => (
                        <button
                          key={contact.email}
                          id={`email-cc-option-${index}`}
                          type="button"
                          role="option"
                          aria-selected={index === activeCcIndex}
                          tabIndex={-1}
                          onClick={() => selectCc(contact)}
                          className={cn("flex w-full items-center gap-3 rounded px-2 py-2 text-left outline-none hover:bg-accent", index === activeCcIndex && "bg-accent")}
                        >
                          <Avatar className={cn("size-9 shrink-0", contactAvatarTone(contact.name || contact.email))}><AvatarFallback className="bg-transparent text-xs font-medium">{contactInitials(contact.name, contact.email)}</AvatarFallback></Avatar>
                          <span className="min-w-0"><span className="block truncate text-sm font-medium">{contact.name || "Unnamed contact"}</span><span className="block truncate text-xs text-muted-foreground">{contact.email}</span></span>
                        </button>
                      )) : <p className="px-3 py-2 text-xs text-muted-foreground">No saved contact matches.</p>}
                    </div>
                  )}
                </div>
              )}
              <div className="shrink-0 border-b border-border px-4 py-1.5"><Input id="email-subject" name="message-subject" aria-label="Subject" autoComplete="off" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={200} placeholder="Subject" className="h-8 border-0 px-0 shadow-none focus-visible:ring-0" required /></div>
              {messageKind === "marketing" && <p className="shrink-0 border-b border-border px-4 py-1.5 text-xs leading-5 text-muted-foreground">Only subscribed contacts will receive this. An unsubscribe link is added automatically.</p>}
              {isDesignedEmailHtml(body) ? (
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <iframe title="Email" srcDoc={composerPreviewHtml()} sandbox="allow-same-origin" onLoad={(event) => openEmailLinksInNewTab(event.currentTarget)} className="min-h-0 w-full flex-1 border-0 bg-[#f3f4f7]" />
                </div>
              ) : (
                <div className="min-h-0 flex-1 overflow-hidden px-2 py-2"><RichTextEditor value={body} onChange={setBody} placeholder="Write your message" scrollable compact flat allowHtml className="h-full min-h-0" /></div>
              )}

              <div className="flex min-w-0 shrink-0 items-center gap-2 border-t border-border px-3 py-2">
                <input ref={attachmentInputRef} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Choose email attachments" onChange={(event) => { addAttachments(Array.from(event.target.files || [])); event.target.value = "" }} />
                <button type="button" onClick={() => attachmentInputRef.current?.click()} disabled={sending || preparingAttachments} className="inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-2 text-sm text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"><Paperclip className="size-4 shrink-0" aria-hidden="true" />{preparingAttachments ? "Optimizing…" : "Attach files"}</button>
                {attachments.length > 0 && (
                  <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
                    {attachments.map((file, index) => (
                      <span key={`${file.name}-${index}`} className="inline-flex max-w-full min-w-0 shrink-0 items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs">
                        <span className="min-w-0 truncate" title={file.name}>{file.name}</span>
                        <button type="button" onClick={() => removeAttachment(index)} disabled={sending} aria-label={`Remove ${file.name}`} className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-50"><X className="size-3" aria-hidden="true" /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {!fullPage && (
                <div className="flex min-w-0 shrink-0 flex-nowrap items-center gap-1 overflow-x-auto border-t border-border px-2 py-2 [scrollbar-width:none]">
                  <div className="flex shrink-0 items-center gap-1">
                    <div className="inline-flex items-stretch">
                      <Button type="button" onClick={sendEmail} className="rounded-r-none" disabled={sendDisabled}>{sending ? <Skeleton className="mr-1 size-4 rounded-sm bg-primary-foreground/30" aria-hidden="true" /> : scheduleEnabled ? <Clock aria-hidden="true" /> : <ReactIcon icon={IoSend} aria-hidden="true" />}{sending ? (scheduleEnabled ? "Scheduling" : "Sending") : scheduleEnabled ? "Schedule" : "Send"}</Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button type="button" aria-label="Choose send action" title="Choose send action" className="rounded-l-none border-l border-primary-foreground/25 px-2" disabled={sending}><ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="start">{scheduleEnabled ? <DropdownMenuItem onSelect={() => { setScheduleEnabled(false); setScheduleAt("") }}><ReactIcon icon={IoSend} aria-hidden="true" />Send now</DropdownMenuItem> : <DropdownMenuItem onSelect={() => setScheduleEnabled(true)}><Clock aria-hidden="true" />Schedule</DropdownMenuItem>}</DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  {scheduleEnabled && <Input type="datetime-local" aria-label="Schedule date and time" value={scheduleAt} min={scheduleMin || undefined} onChange={(event) => setScheduleAt(event.target.value)} className="h-9 w-36 shrink-0" />}
                  <div className="ml-auto flex shrink-0 items-center gap-1">
                    {draftStatus !== "idle" && <span className="hidden whitespace-nowrap px-1 text-xs text-muted-foreground sm:inline">{draftStatus === "saving" || savingDraft ? "Saving…" : draftStatus === "saved" ? "Saved" : "Not saved"}</span>}
                    <label className="hidden items-center gap-1 whitespace-nowrap px-1 text-xs text-muted-foreground sm:flex" title="Add the VisualCNS header, footer and CTA">
                      <input type="checkbox" checked={brandedEmail} onChange={(event) => setBrandedEmail(event.target.checked)} className="size-3.5 accent-primary" />
                      Branded
                    </label>
                    <Button type="button" variant="outline" size="icon" aria-label="Preview email" title="Preview email" onClick={() => setComposerPreviewOpen(true)}><Eye aria-hidden="true" /></Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={selectedTemplate ? `Template: ${selectedTemplate.name}` : "Choose template"} title={selectedTemplate?.name || "Choose template"}><FileText aria-hidden="true" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-72"><DropdownMenuItem onSelect={() => applyTemplate("")}>Start without a template</DropdownMenuItem>{[...templates].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })).map((template) => <DropdownMenuItem key={template.id} onSelect={() => applyTemplate(template.id)}><span className="truncate">{template.name}</span></DropdownMenuItem>)}</DropdownMenuContent>
                    </DropdownMenu>
                    <button type="button" onClick={() => { if (editingDraftId) void removeDraft(editingDraftId); clearComposer(); closeCompose() }} aria-label="Discard draft" title="Discard" className="flex size-9 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-destructive/10 hover:text-destructive"><Trash2 className="size-4" aria-hidden="true" /></button>
                  </div>
                </div>
              )}
              {sendNotice && sendNotice.tone === "error" && <div className="shrink-0 border-t border-border px-4 py-2 text-sm text-destructive" aria-live="polite">{sendNotice.text}</div>}
            </form>
          )}
        </div>
      </div>

      {composerPreviewOpen && <div className="fixed inset-0 z-50 flex flex-col bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Email preview" onClick={() => setComposerPreviewOpen(false)}><div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white sm:px-6" onClick={(event) => event.stopPropagation()}><div className="min-w-0"><p className="text-sm font-semibold">Email preview</p><p className="truncate text-xs text-white/70">{subject || "(No subject)"}</p></div><button type="button" onClick={() => setComposerPreviewOpen(false)} aria-label="Close email preview" className="flex size-9 items-center justify-center rounded-full text-white/80 outline-none transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"><X className="size-5" aria-hidden="true" /></button></div><div className="min-h-0 flex-1 overflow-hidden px-2 pb-6 sm:px-6" onClick={(event) => event.stopPropagation()}><iframe title="Email preview" srcDoc={composerPreviewHtml()} sandbox="allow-same-origin" onLoad={(event) => openEmailLinksInNewTab(event.currentTarget)} className="h-full w-full border-0 bg-[#f3f4f7]" /></div></div>}
    </>
  )
}
