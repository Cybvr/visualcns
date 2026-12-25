"use client"

import { ALargeSmall, ChevronDown, Clock, Eye, FileText, Minus, MoreVertical, Paperclip, Trash2, Users, X } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import { RichTextEditor } from "@/components/dashboard/rich-text-editor"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { PREVIEW_TEXT_MAX } from "@/lib/email-preview-text"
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

const FIELD_LABEL = "w-12 shrink-0 text-[15px] text-muted-foreground"
const FIELD_INPUT = "h-8 w-auto min-w-12 flex-1 border-0 px-0 text-[15px] shadow-none focus-visible:ring-0"
const TOOL_BUTTON = "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-pressed:bg-muted aria-pressed:text-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground"
const MENU = "rounded-2xl p-1.5 shadow-xl"
const MENU_ITEM = "gap-3 rounded-xl px-3 py-2.5 text-[15px] data-[variant=default]:text-foreground!"

/** "Jide Pinheiro" from "Jide Pinheiro <jide@...>", or the address when there's no name. */
function senderName(display: string) {
  return display.replace(/<[^>]*>/, "").replace(/"/g, "").trim() || display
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
  /** The Compose page: sits in the page itself, with no popup header. */
  inline?: boolean
  composeMinimized: boolean
  setComposeMinimized: (value: boolean | ((current: boolean) => boolean)) => void
  closeCompose: () => void
  subject: string
  setSubject: (value: string) => void
  /** The line inboxes show after the subject, as written. */
  previewText: string
  setPreviewText: (value: string) => void
  /** What inboxes will show: the written line, or the start of the message. */
  shownPreviewText: () => string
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
  inline = false,
  composeMinimized,
  setComposeMinimized,
  closeCompose,
  subject,
  setSubject,
  previewText,
  setPreviewText,
  shownPreviewText,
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
  const [ccOpen, setCcOpen] = useState(false)
  const [formattingOpen, setFormattingOpen] = useState(false)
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

  const showCc = messageKind === "transactional" && (ccOpen || Boolean(cc.trim()))
  const designed = isDesignedEmailHtml(body)
  const sortedTemplates = [...templates].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))

  if (!composeOpen) return null

  return (
    <>
      <div className={inline ? "flex w-full" : "fixed inset-x-0 bottom-0 z-40 flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end"}>
        <div className={inline
          ? "flex h-[calc(100svh-9rem)] min-h-[28rem] w-full flex-col overflow-hidden border-border bg-card sm:rounded-2xl sm:border"
          : cn("flex w-full flex-col overflow-hidden border-border bg-card shadow-2xl sm:w-[512px] sm:max-w-[calc(100vw-3rem)] sm:rounded-t-2xl sm:border", composeMinimized ? "h-auto border-t" : "h-[100svh] sm:h-[600px] sm:max-h-[calc(100svh-2rem)]")}>
          {!inline && (
            <div className={cn("flex shrink-0 items-center gap-2 py-2 pl-5 pr-3", !composeMinimized && "border-b border-border")}>
              <button type="button" onClick={() => setComposeMinimized(!composeMinimized)} className="min-w-0 flex-1 truncate text-left text-base font-semibold text-foreground! outline-none focus-visible:ring-2 focus-visible:ring-ring" title={composeMinimized ? "Expand" : "Minimize"}>{subject.trim() || "New message"}</button>
              <button type="button" onClick={() => setComposeMinimized(!composeMinimized)} aria-label={composeMinimized ? "Expand" : "Minimize"} className={TOOL_BUTTON}>{composeMinimized ? <ChevronDown className="size-5 rotate-180" aria-hidden="true" /> : <Minus className="size-5" aria-hidden="true" />}</button>
              <button type="button" onClick={closeCompose} aria-label="Close" className={TOOL_BUTTON}><X className="size-5" aria-hidden="true" /></button>
            </div>
          )}

          {(inline || !composeMinimized) && (
            <form
              id="email-compose-form"
              autoComplete="off"
              onSubmit={(event) => event.preventDefault()}
              // Enter in a field cannot send; only an explicit Send button action does.
              onKeyDown={(event) => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault() }}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="mx-5 flex min-h-12 shrink-0 items-center gap-2 border-b border-border">
                <span className={FIELD_LABEL}>From</span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" aria-label="Sender and message type" className="flex min-h-9 min-w-0 items-center gap-1.5 rounded-md text-left text-[15px] font-medium text-foreground! outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="min-w-0 truncate">{senderAddress ? senderName(cleanSenderDisplay(senderAddress)) : showOpsDetail ? "Not configured" : "Not available yet"}</span>
                      {messageKind === "marketing" && <span className="shrink-0 font-normal text-muted-foreground">· Marketing</span>}
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className={cn(MENU, "w-72 max-w-[calc(100vw-2rem)]")}>
                    {senderOptions.length > 0 && (
                      <>
                        <DropdownMenuLabel>Send from</DropdownMenuLabel>
                        <DropdownMenuRadioGroup value={senderAddress} onValueChange={setSenderAddress}>
                          {senderOptions.map((sender) => <DropdownMenuRadioItem key={sender} value={sender} className="py-2"><span className="min-w-0 break-words">{cleanSenderDisplay(sender)}</span></DropdownMenuRadioItem>)}
                        </DropdownMenuRadioGroup>
                        <DropdownMenuSeparator />
                      </>
                    )}
                    <DropdownMenuLabel>Message type</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={messageKind} onValueChange={(value) => setMessageKind(value as EmailMessageKind)}>
                      <DropdownMenuRadioItem value="transactional" className="py-2">Service message</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="marketing" className="py-2">Marketing email</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem checked={brandedEmail} onCheckedChange={(checked) => setBrandedEmail(checked === true)} className="py-2">Logo and footer</DropdownMenuCheckboxItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* To: addresses and a contact list together, as badges, like Cc. Typing (or just clicking in) suggests lists and contacts. */}
              <div className={cn("relative mx-5 flex min-h-12 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border py-1.5", messageKind === "transactional" && !showCc && "pr-10")} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setRecipientSuggestionsOpen(false) }}>
                <label htmlFor="email-to" className={FIELD_LABEL}>To</label>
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
                  className={FIELD_INPUT}
                />
                {messageKind === "transactional" && !showCc && (
                  <button type="button" onClick={() => { setCcOpen(true); requestAnimationFrame(() => ccInputRef.current?.focus()) }} className="absolute -right-2 top-1.5 min-h-9 rounded-md px-2 text-[15px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">Cc</button>
                )}
                {recipientSuggestionsOpen && toSuggestions.length > 0 && (
                  <div id="email-to-suggestions" role="listbox" aria-label="Lists and contacts" className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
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

              {showCc && (
                <div className="relative mx-5 flex min-h-12 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border py-1.5" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setCcSuggestionsOpen(false) }}>
                  <label htmlFor="email-cc" className={FIELD_LABEL}>Cc</label>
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
                    className={FIELD_INPUT}
                  />
                  {ccSuggestionsOpen && ccQuery && (
                    <div id="email-cc-suggestions" role="listbox" aria-label="Matching Cc contacts" className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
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
              <div className="flex min-h-12 shrink-0 items-center border-b border-border px-5"><Input id="email-subject" name="message-subject" aria-label="Subject" autoComplete="off" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={200} placeholder="Subject" className="h-9 border-0 px-0 text-[15px] font-semibold text-foreground! shadow-none placeholder:font-normal focus-visible:ring-0" required /></div>
              <div className="flex min-h-12 shrink-0 items-center border-b border-border px-5"><Input id="email-preview-text" name="message-preview-text" aria-label="Preview text" autoComplete="off" value={previewText} onChange={(event) => setPreviewText(event.target.value)} maxLength={PREVIEW_TEXT_MAX} placeholder="Preview text" className="h-9 border-0 px-0 text-[15px] text-foreground! shadow-none focus-visible:ring-0" /></div>
              {messageKind === "marketing" && <p className="shrink-0 border-b border-border px-5 py-2 text-xs leading-5 text-muted-foreground">Only subscribed contacts will receive this. An unsubscribe link is added automatically.</p>}
              {designed ? (
                <iframe title="Email" srcDoc={composerPreviewHtml()} sandbox="allow-same-origin" onLoad={(event) => openEmailLinksInNewTab(event.currentTarget)} className="min-h-0 w-full flex-1 border-0 bg-[#f3f4f7]" />
              ) : (
                <RichTextEditor value={body} onChange={setBody} placeholder="Write your message" scrollable compact borderless allowHtml toolbar={formattingOpen ? "bottom" : "hidden"} className="min-h-0 flex-1 bg-transparent [&_.ProseMirror]:px-5 [&_.ProseMirror]:[font-size:var(--surface-body-size)]! [&_.ProseMirror]:leading-(--surface-body-line-height)! [&_.ProseMirror]:text-foreground! [&_.ProseMirror_p]:my-3.5! [&_.ProseMirror_p]:leading-(--surface-body-line-height)! [&_.ProseMirror_p]:text-foreground!" />
              )}

              {(attachments.length > 0 || preparingAttachments) && (
                <div className="flex min-w-0 shrink-0 items-center gap-1.5 overflow-x-auto border-t border-border px-5 py-2 [scrollbar-width:none]">
                  {attachments.map((file, index) => (
                    <span key={`${file.name}-${index}`} className="inline-flex min-w-0 max-w-48 shrink-0 items-center gap-1 rounded-full bg-muted py-1 pl-3 pr-1.5 text-xs">
                      <span className="min-w-0 truncate" title={file.name}>{file.name}</span>
                      <button type="button" onClick={() => removeAttachment(index)} disabled={sending} aria-label={`Remove ${file.name}`} className="shrink-0 rounded-full p-1 text-muted-foreground hover:text-foreground disabled:opacity-50"><X className="size-3" aria-hidden="true" /></button>
                    </span>
                  ))}
                  {preparingAttachments && <span className="shrink-0 text-xs text-muted-foreground" role="status">Adding files…</span>}
                </div>
              )}
              {scheduleEnabled && (
                <div className="flex shrink-0 items-center gap-2 border-t border-border py-1.5 pl-5 pr-3">
                  <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <Input type="datetime-local" aria-label="Schedule date and time" value={scheduleAt} min={scheduleMin || undefined} onChange={(event) => setScheduleAt(event.target.value)} className="h-9 min-w-0 flex-1 border-0 text-[15px]" />
                  <button type="button" onClick={() => { setScheduleEnabled(false); setScheduleAt("") }} aria-label="Remove schedule" title="Remove schedule" className={TOOL_BUTTON}><X className="size-4" aria-hidden="true" /></button>
                </div>
              )}
              {sendNotice && sendNotice.tone === "error" && <div className="shrink-0 border-t border-border px-5 py-2 text-sm text-destructive" aria-live="polite">{sendNotice.text}</div>}

              <div className="flex shrink-0 items-center gap-1 border-t border-border px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                <input ref={attachmentInputRef} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Choose email attachments" onChange={(event) => { addAttachments(Array.from(event.target.files || [])); event.target.value = "" }} />
                <button type="button" onClick={() => attachmentInputRef.current?.click()} disabled={sending || preparingAttachments} aria-label="Attach files" title="Attach files" className={TOOL_BUTTON}><Paperclip className="size-5" aria-hidden="true" /></button>
                <button type="button" onClick={() => setFormattingOpen((current) => !current)} disabled={designed} aria-label="Text formatting" title="Text formatting" aria-pressed={formattingOpen && !designed} className={TOOL_BUTTON}><ALargeSmall className="size-6" aria-hidden="true" /></button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><button type="button" aria-label={selectedTemplate ? `Template: ${selectedTemplate.name}` : "Choose template"} title={selectedTemplate?.name || "Choose template"} className={TOOL_BUTTON}><FileText className="size-5" aria-hidden="true" /></button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="top" className={cn(MENU, "w-72 max-w-[calc(100vw-2rem)]")}>
                    <DropdownMenuItem className={MENU_ITEM} onSelect={() => applyTemplate("")}>Start without a template</DropdownMenuItem>
                    {sortedTemplates.map((template) => <DropdownMenuItem key={template.id} className={MENU_ITEM} onSelect={() => applyTemplate(template.id)}><span className="truncate">{template.name}</span></DropdownMenuItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><button type="button" aria-label="More email actions" title="More email actions" className={TOOL_BUTTON}><MoreVertical className="size-5" aria-hidden="true" /></button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="top" className={cn(MENU, "w-52")}>
                    <DropdownMenuItem className={MENU_ITEM} onSelect={() => setComposerPreviewOpen(true)}><Eye className="size-5" aria-hidden="true" />Preview</DropdownMenuItem>
                    {scheduleEnabled
                      ? <DropdownMenuItem className={MENU_ITEM} onSelect={() => { setScheduleEnabled(false); setScheduleAt("") }}><Clock className="size-5" aria-hidden="true" />Send now instead</DropdownMenuItem>
                      : <DropdownMenuItem className={MENU_ITEM} onSelect={() => setScheduleEnabled(true)}><Clock className="size-5" aria-hidden="true" />Schedule</DropdownMenuItem>}
                    <DropdownMenuItem variant="destructive" className={MENU_ITEM} onSelect={() => { if (editingDraftId) void removeDraft(editingDraftId); clearComposer(); closeCompose() }}><Trash2 className="size-5" aria-hidden="true" />Delete draft</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <div className="ml-auto flex min-w-0 items-center gap-3">
                  {draftStatus !== "idle" && <span className={cn("shrink-0 text-xs text-muted-foreground", scheduleEnabled && "hidden sm:inline")} role="status">{draftStatus === "saving" || savingDraft ? "Saving…" : draftStatus === "saved" ? "Saved" : "Not saved"}</span>}
                  <Button type="button" onClick={sendEmail} disabled={sendDisabled} className="h-10 px-5 text-[15px] disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100">{sending ? (scheduleEnabled ? "Scheduling…" : "Sending…") : scheduleEnabled ? "Schedule" : "Send"}</Button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {composerPreviewOpen && <div className="fixed inset-0 z-50 flex flex-col bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Email preview" onClick={() => setComposerPreviewOpen(false)}><div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white sm:px-6" onClick={(event) => event.stopPropagation()}><div className="min-w-0"><p className="text-sm font-semibold">Email preview</p><p className="truncate text-xs text-white/70">{subject || "(No subject)"}</p>{shownPreviewText() && <p className="truncate text-xs text-white/70">{shownPreviewText()}</p>}</div><button type="button" onClick={() => setComposerPreviewOpen(false)} aria-label="Close email preview" className="flex size-9 items-center justify-center rounded-full text-white/80 outline-none transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"><X className="size-5" aria-hidden="true" /></button></div><div className="min-h-0 flex-1 overflow-hidden px-2 pb-6 sm:px-6" onClick={(event) => event.stopPropagation()}><iframe title="Email preview" srcDoc={composerPreviewHtml()} sandbox="allow-same-origin" onLoad={(event) => openEmailLinksInNewTab(event.currentTarget)} className="h-full w-full border-0 bg-[#f3f4f7]" /></div></div>}
    </>
  )
}
