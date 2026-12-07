import Link from "next/link"
import { Archive, CheckCircle2, ChevronLeft, ChevronRight, Clock, EllipsisVertical, FileText, Forward, Inbox, Mail, MailOpen, Paperclip, Reply, Tag, Trash2, X } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { CompactListSkeleton } from "@/components/dashboard/compact-list-row"
import { cn } from "@/lib/utils"
import type { EmailDraftRecord } from "@/lib/email-drafts"
import { EmailContentFrame } from "./email-content-frame"
import { EmailLabelBadge, EmailLabelPicker } from "./email-labels"
import { EmailReaderMessageHeader, EmailReaderToolbar } from "./email-reader-header"
import { EmailListRow } from "./email-list-row"
import { ReceivedAttachmentGallery } from "./received-attachment-gallery"
import type { EmailLabel, ReceivedAttachment, ReceivedMessage, SentMessage } from "./types"

type MessageView = "list" | "reader"

/** One-line body snippet for the mobile list. */
function snippet(value?: string | null) {
  return value ? value.replace(/\s+/g, " ").trim().slice(0, 160) : undefined
}

function senderAddress(value: string) {
  return value.match(/<([^>]+)>/)?.[1] || value
}

// Mobile: rows sit in one rounded card, like a grouped list.
const MOBILE_LIST_CARD = "max-sm:overflow-hidden max-sm:rounded-2xl max-sm:border max-sm:border-border max-sm:bg-card max-sm:[&>[data-mobile-row]~[data-mobile-row]]:border-t max-sm:[&>[data-mobile-row]~[data-mobile-row]]:border-border"

export type EmailMessageSurfacesProps = {
  tab: "inbox" | "updates" | "drafts" | "messages"
  receivedMessages: ReceivedMessage[]
  visibleReceivedMessages: ReceivedMessage[]
  receivedLoading: boolean
  receivedError: string
  receivedReconnectRequired: boolean
  onRetryReceived: () => void
  selectedReceived: ReceivedMessage | null
  selectedReceivedId: string | null
  loadingReceivedId: string | null
  onOpenReceived: (message: ReceivedMessage) => void
  onClearReceived: () => void
  onDeleteReceived: (message: ReceivedMessage) => void
  onDownloadReceivedAttachment: (message: ReceivedMessage, file: ReceivedAttachment) => void
  downloadingAttachmentId: string | null
  onReplyReceived: (message: ReceivedMessage) => void
  onForwardReceived: (message: ReceivedMessage) => void
  selectedReceivedIds: string[]
  readReceivedIds: string[]
  onToggleAllReceived: (checked: boolean) => void
  onToggleReceived: (id: string, checked: boolean) => void
  onArchiveReceived: () => void
  onDeleteSelectedReceived: () => void
  onArchiveReceivedMessage: (message: ReceivedMessage) => void
  onMarkReceivedRead: () => void
  onMarkReceivedUnread: () => void
  onToggleReceivedRead: (message: ReceivedMessage) => void
  receivedSortControl?: ReactNode
  inboxSource?: "gmail" | "other"
  labels?: EmailLabel[]
  selectedLabel?: EmailLabel | null
  onSelectLabel?: (labelId: string | null) => void
  onToggleReceivedLabels?: (messageIds: string[], labelId: string, apply: boolean) => Promise<void> | void
  onCreateLabel?: (input: { name: string; backgroundColor?: string; textColor?: string }) => Promise<EmailLabel | null>
  onManageLabels?: () => void
  drafts: EmailDraftRecord[]
  visibleDrafts: EmailDraftRecord[]
  selectedDraftIds: string[]
  onToggleAllDrafts: (checked: boolean) => void
  onToggleDraft: (id: string, checked: boolean) => void
  onDeleteSelectedDrafts: () => void
  editingDraftId: string | null
  onLoadDraft: (draft: EmailDraftRecord) => void
  onRemoveDraft: (id: string) => void
  messages: SentMessage[]
  visibleMessages: SentMessage[]
  selectedMessageIds: string[]
  onToggleAllMessages: (checked: boolean) => void
  onToggleMessage: (id: string, checked: boolean) => void
  onDeleteSelectedMessages: () => void
  selectedSent: SentMessage | null
  selectedSentId: string | null
  onOpenSent: (message: SentMessage) => void
  onClearSent: () => void
  onDeleteSent: (message: SentMessage) => void
  onReplySent: (message: SentMessage) => void
  onForwardSent: (message: SentMessage) => void
  mobileMessageView: MessageView
  setMobileMessageView: (view: MessageView) => void
  loadingMessageId: string | null
  messageViewError: string
  onRetrySent: (message: SentMessage) => void
  receivedMessagePreview: (message: ReceivedMessage) => string
  sentMessagePreview: (message: SentMessage) => string
  contactInitials: (name: string, email: string) => string
  contactAvatarTone: (value: string) => string
  resolveName: (raw: string, explicitName?: string) => string
  formatMessageDate: (value: string) => string
  formatListDate: (value: string) => string
  cleanSenderDisplay: (value: string) => string
  isScheduledPastDue: (message: SentMessage) => boolean
  /** A routed email detail page shows the reader without its inbox list. */
  detailOnly?: boolean
  /** Offered on company Email when Gmail isn't connected yet (or needs reconnecting). */
  canConnectGmail?: boolean
  onConnectGmail?: () => void
  connectGmailBusy?: boolean
}

export function EmailMessageSurfaces({
  tab,
  receivedMessages,
  visibleReceivedMessages,
  receivedLoading,
  receivedError,
  receivedReconnectRequired,
  onRetryReceived,
  selectedReceived,
  selectedReceivedId,
  loadingReceivedId,
  onOpenReceived,
  onClearReceived,
  onDeleteReceived,
  onReplyReceived,
  onForwardReceived,
  selectedReceivedIds,
  onDownloadReceivedAttachment,
  downloadingAttachmentId,
  readReceivedIds,
  onToggleAllReceived,
  onToggleReceived,
  onArchiveReceived,
  onDeleteSelectedReceived,
  onArchiveReceivedMessage,
  onMarkReceivedRead,
  onMarkReceivedUnread,
  onToggleReceivedRead,
  receivedSortControl,
  inboxSource = "other",
  labels = [],
  selectedLabel = null,
  onSelectLabel,
  onToggleReceivedLabels,
  onCreateLabel,
  onManageLabels,
  drafts,
  visibleDrafts,
  selectedDraftIds,
  onToggleAllDrafts,
  onToggleDraft,
  onDeleteSelectedDrafts,
  editingDraftId,
  onLoadDraft,
  onRemoveDraft,
  messages,
  visibleMessages,
  selectedMessageIds,
  onToggleAllMessages,
  onToggleMessage,
  onDeleteSelectedMessages,
  selectedSent,
  selectedSentId,
  onOpenSent,
  onClearSent,
  onDeleteSent,
  onReplySent,
  onForwardSent,
  mobileMessageView,
  setMobileMessageView,
  loadingMessageId,
  messageViewError,
  onRetrySent,
  receivedMessagePreview,
  sentMessagePreview,
  contactInitials,
  contactAvatarTone,
  resolveName,
  formatMessageDate,
  formatListDate,
  cleanSenderDisplay,
  isScheduledPastDue,
  detailOnly = false,
  canConnectGmail = false,
  onConnectGmail,
  connectGmailBusy = false,
}: EmailMessageSurfacesProps) {
  if (tab === "inbox" || tab === "updates") {
    const selectedReceivedIndex = selectedReceived ? visibleReceivedMessages.findIndex((message) => message.id === selectedReceived.id) : -1
    const selectedReceivedIsRead = selectedReceived ? readReceivedIds.includes(selectedReceived.id) : false
    const labelMap = new Map(labels.map((label) => [label.id, label]))
    const messageLabels = (message: ReceivedMessage): EmailLabel[] =>
      (message.labelIds || []).map((id) => labelMap.get(id)).filter((label): label is EmailLabel => Boolean(label))
    const selectedGmailIds = selectedReceivedIds.filter((id) => id.startsWith("gmail:"))
    const selectedGmailLabelIds = receivedMessages
      .filter((message) => selectedGmailIds.includes(message.id))
      .map((message) => message.labelIds || [])
    const selectedReceivedLabels = selectedReceived ? messageLabels(selectedReceived) : []
    const canLabelGmail = inboxSource === "gmail" && tab === "inbox" && Boolean(onToggleReceivedLabels && onCreateLabel)
    return (
      <section className={cn(
        "flex min-h-0 w-full min-w-0 max-w-full flex-1 flex-col gap-4 lg:gap-6",
        selectedReceived ? "lg:overflow-hidden" : "lg:overflow-y-auto",
      )} role="tabpanel">
        {receivedError && (
          <div role="alert" className="flex items-center justify-between gap-3 border-b border-destructive/30 bg-destructive/5 px-4 py-3 text-xs leading-5 text-destructive">
            <span>{receivedError}</span>
            {receivedReconnectRequired ? (
              onConnectGmail ? (
                <Button type="button" variant="outline" size="sm" onClick={onConnectGmail} disabled={connectGmailBusy}>{connectGmailBusy ? "Connecting..." : "Reconnect Google"}</Button>
              ) : (
                <Button asChild variant="outline" size="sm"><Link href="/admin/account/integrations">Reconnect Google</Link></Button>
              )
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={onRetryReceived} disabled={receivedLoading}>Try again</Button>
            )}
          </div>
        )}
        <aside className={cn(
          "min-h-0 shrink-0 overflow-hidden",
          detailOnly && selectedReceived ? "hidden" : mobileMessageView === "list" || !selectedReceived ? "block" : "hidden",
        )}>
          {tab === "inbox" && selectedLabel && (
            <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                <Tag className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Label:</span>
                <EmailLabelBadge label={selectedLabel} />
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {onManageLabels && (
                  <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onManageLabels}>Manage</Button>
                )}
                {onSelectLabel && (
                  <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => onSelectLabel(null)}>
                    <X className="size-3" aria-hidden="true" />Clear
                  </Button>
                )}
              </div>
            </div>
          )}
          <div className={cn("flex min-h-12 items-center gap-1 border-b border-border px-2 py-1.5", selectedReceivedIds.length === 0 && "max-sm:hidden")}>
            <input
              type="checkbox"
              checked={visibleReceivedMessages.length > 0 && visibleReceivedMessages.every((message) => selectedReceivedIds.includes(message.id))}
              onChange={(event) => onToggleAllReceived(event.target.checked)}
              aria-label="Select all visible messages"
              className={cn("ml-1 size-4 shrink-0 accent-primary", selectedReceivedIds.length === 0 && "max-sm:hidden")}
            />
            <span className="mr-auto px-2 text-xs text-muted-foreground">
              {selectedReceivedIds.length > 0 ? `${selectedReceivedIds.length} selected` : `${receivedMessages.filter((message) => !readReceivedIds.includes(message.id)).length} unread`}
            </span>
            {receivedSortControl}
            {canLabelGmail && (
              <EmailLabelPicker
                labels={labels}
                messageLabelIds={selectedGmailLabelIds}
                disabled={selectedGmailIds.length === 0}
                onToggleLabel={(labelId, apply) => onToggleReceivedLabels!(selectedGmailIds, labelId, apply)}
                onCreateLabel={onCreateLabel!}
                onManageLabels={onManageLabels}
              />
            )}
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onArchiveReceived} disabled={selectedReceivedIds.length === 0} aria-label="Archive selected messages" title="Archive selected messages"><Archive className="size-4" aria-hidden="true" /></Button>
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onMarkReceivedRead} disabled={selectedReceivedIds.length === 0} aria-label="Mark selected messages as read" title="Mark as read"><MailOpen className="size-4" aria-hidden="true" /></Button>
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onMarkReceivedUnread} disabled={selectedReceivedIds.length === 0} aria-label="Mark selected messages as unread" title="Mark as unread"><Mail className="size-4" aria-hidden="true" /></Button>
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onDeleteSelectedReceived} disabled={selectedReceivedIds.length === 0} aria-label="Delete selected messages" title="Delete selected messages"><Trash2 className="size-4" aria-hidden="true" /></Button>
          </div>
          {receivedLoading && receivedMessages.length === 0 ? (
            <CompactListSkeleton rows={5} />
          ) : receivedMessages.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <Inbox className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium">{tab === "updates" ? "No updates" : selectedLabel ? `No emails labeled "${selectedLabel.name}"` : "No received messages"}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{tab === "updates" ? "Visitor sign-ups and help requests appear here." : selectedLabel ? "Messages with this label in your Gmail mailbox appear here." : "Email sent to your connected inbox appears here."}</p>
              {tab === "inbox" && canConnectGmail && onConnectGmail && (
                <Button type="button" size="sm" className="mt-4" onClick={onConnectGmail} disabled={connectGmailBusy}>
                  {connectGmailBusy ? "Connecting..." : "Connect Gmail"}
                </Button>
              )}
            </div>
          ) : visibleReceivedMessages.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">No messages match your search.</div>
          ) : (
            <div className={MOBILE_LIST_CARD}>
              {visibleReceivedMessages.map((message) => {
                const isGmailMessage = inboxSource === "gmail" && message.id.startsWith("gmail:")
                return (
                  <EmailListRow
                    key={message.id}
                    title={resolveName(message.from)}
                    subject={message.subject}
                    date={message.createdAt}
                    formattedDate={message.createdAt ? formatListDate(message.createdAt) : undefined}
                    avatarInitials={contactInitials(resolveName(message.from), message.from)}
                    avatarTone={contactAvatarTone(message.from)}
                    selected={selectedReceivedId === message.id}
                    onOpen={() => onOpenReceived(message)}
                    onDelete={() => onDeleteReceived(message)}
                    selectable
                    selectionMode={selectedReceivedIds.length > 0}
                    checked={selectedReceivedIds.includes(message.id)}
                    onCheckedChange={(checked) => onToggleReceived(message.id, checked)}
                    unread={!readReceivedIds.includes(message.id)}
                    read={readReceivedIds.includes(message.id)}
                    preview={snippet(message.text || message.snippet)}
                    labels={isGmailMessage ? messageLabels(message) : undefined}
                    allLabels={isGmailMessage ? labels : undefined}
                    appliedLabelIds={isGmailMessage ? (message.labelIds || []) : undefined}
                    onToggleLabel={isGmailMessage && onToggleReceivedLabels ? (labelId, apply) => void onToggleReceivedLabels([message.id], labelId, apply) : undefined}
                    onManageLabels={isGmailMessage ? onManageLabels : undefined}
                    deleteLabel={`Delete message from ${message.from}`}
                    ariaLabel={`Open received email: ${message.subject}`}
                    compact={Boolean(selectedReceived)}
                  />
                )
              })}
            </div>
          )}
        </aside>
        {selectedReceived && (
          <div className={cn("flex-1 flex-col overflow-hidden bg-card max-lg:min-h-[calc(100svh-8rem)] max-sm:overflow-visible max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent lg:min-h-0", detailOnly ? "rounded-none border-0" : "rounded-lg border border-border", mobileMessageView === "reader" ? "flex" : "hidden")}>
            <EmailReaderToolbar
              onBack={onClearReceived}
              backLabel={tab === "updates" ? "Back to updates" : selectedLabel ? `Back to ${selectedLabel.name}` : "Back to inbox"}
              actions={(
                <>
                  <span className="flex items-center sm:hidden">
                    {canLabelGmail && selectedReceived.id.startsWith("gmail:") && (
                      <EmailLabelPicker
                        labels={labels}
                        messageLabelIds={[selectedReceived.labelIds || []]}
                        onToggleLabel={(labelId, apply) => onToggleReceivedLabels!([selectedReceived.id], labelId, apply)}
                        onCreateLabel={onCreateLabel!}
                        onManageLabels={onManageLabels}
                        trigger={
                          <Button type="button" variant="ghost" size="icon" className="size-10" aria-label="Labels" title="Labels">
                            <Tag className="size-[18px]" aria-hidden="true" />
                          </Button>
                        }
                      />
                    )}
                    <Button type="button" variant="ghost" size="icon" className="size-10" onClick={() => onReplyReceived(selectedReceived)} aria-label="Reply" title="Reply"><Reply className="size-[18px]" aria-hidden="true" /></Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon" className="size-10" aria-label="More message actions" title="More actions"><EllipsisVertical className="size-[18px]" aria-hidden="true" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onForwardReceived(selectedReceived)}><Forward className="size-4" aria-hidden="true" />Forward</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onArchiveReceivedMessage(selectedReceived)}><Archive className="size-4" aria-hidden="true" />Archive</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onToggleReceivedRead(selectedReceived)}>{selectedReceivedIsRead ? <Mail className="size-4" aria-hidden="true" /> : <MailOpen className="size-4" aria-hidden="true" />}{selectedReceivedIsRead ? "Mark as unread" : "Mark as read"}</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => onDeleteReceived(selectedReceived)}><Trash2 className="size-4" aria-hidden="true" />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </span>
                  <span className="hidden items-center sm:flex">
                    <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onReplyReceived(selectedReceived)} aria-label="Reply" title="Reply"><Reply className="size-[18px]" aria-hidden="true" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onForwardReceived(selectedReceived)} aria-label="Forward" title="Forward"><Forward className="size-[18px]" aria-hidden="true" /></Button>
                    {canLabelGmail && selectedReceived.id.startsWith("gmail:") && (
                      <EmailLabelPicker
                        labels={labels}
                        messageLabelIds={[selectedReceived.labelIds || []]}
                        onToggleLabel={(labelId, apply) => onToggleReceivedLabels!([selectedReceived.id], labelId, apply)}
                        onCreateLabel={onCreateLabel!}
                        onManageLabels={onManageLabels}
                        trigger={
                          <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="Labels" title="Labels">
                            <Tag className="size-[18px]" aria-hidden="true" />
                          </Button>
                        }
                      />
                    )}
                    <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onArchiveReceivedMessage(selectedReceived)} aria-label="Archive message" title="Archive"><Archive className="size-[18px]" aria-hidden="true" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onDeleteReceived(selectedReceived)} aria-label="Delete message" title="Delete"><Trash2 className="size-[18px]" aria-hidden="true" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onToggleReceivedRead(selectedReceived)} aria-label={selectedReceivedIsRead ? "Mark as unread" : "Mark as read"} title={selectedReceivedIsRead ? "Mark as unread" : "Mark as read"}>{selectedReceivedIsRead ? <Mail className="size-[18px]" aria-hidden="true" /> : <MailOpen className="size-[18px]" aria-hidden="true" />}</Button>
                  </span>
                  <span className="hidden items-center lg:flex">
                    {selectedReceivedIndex >= 0 && <span className="mx-2 text-[13px] tabular-nums text-muted-foreground">{selectedReceivedIndex + 1} of {visibleReceivedMessages.length}</span>}
                    <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onOpenReceived(visibleReceivedMessages[selectedReceivedIndex - 1])} disabled={selectedReceivedIndex <= 0} aria-label="Previous message" title="Previous message"><ChevronLeft className="size-[18px]" aria-hidden="true" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onOpenReceived(visibleReceivedMessages[selectedReceivedIndex + 1])} disabled={selectedReceivedIndex < 0 || selectedReceivedIndex >= visibleReceivedMessages.length - 1} aria-label="Next message" title="Next message"><ChevronRight className="size-[18px]" aria-hidden="true" /></Button>
                  </span>
                </>
              )}
            />
            <div className="min-h-0 flex-1 overflow-y-auto bg-white max-sm:flex-none max-sm:overflow-visible max-sm:rounded-3xl max-sm:border max-sm:border-border max-sm:pb-4">
              <EmailReaderMessageHeader
                subject={selectedReceived.subject}
                summary={`From ${resolveName(selectedReceived.from)}`}
                details={[`From ${resolveName(selectedReceived.from)} <${senderAddress(selectedReceived.from)}>`, `To ${selectedReceived.to.join(", ") || "hello@mail.visualcns.com"}`]}
                date={selectedReceived.createdAt}
                formatDate={formatMessageDate}
                status={<span className="text-[11px] text-neutral-600">{tab === "updates" ? "Updates" : selectedLabel && !selectedReceived.labelIds?.includes("INBOX") ? selectedLabel.name : "Inbox"}</span>}
              >
                {canLabelGmail && selectedReceived.id.startsWith("gmail:") && selectedReceivedLabels.length > 0 && (
                  selectedReceivedLabels.map((label) => (
                    <EmailLabelBadge
                      key={label.id}
                      label={label}
                      onClick={onSelectLabel ? () => onSelectLabel(label.id) : undefined}
                      onRemove={onToggleReceivedLabels ? () => void onToggleReceivedLabels([selectedReceived.id], label.id, false) : undefined}
                    />
                  ))
                )}
              </EmailReaderMessageHeader>
              {loadingReceivedId === selectedReceived.id ? <div className="space-y-4 p-6" role="status" aria-label="Loading message"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-32 w-full" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-3/5" /></div> : (
                <>
                  <EmailContentFrame
                    key={`${selectedReceived.id}:body`}
                    title={`Received email: ${selectedReceived.subject}`}
                    srcDoc={receivedMessagePreview(selectedReceived)}
                    autoHeight
                  />
                  <ReceivedAttachmentGallery key={`${selectedReceived.id}:attachments`} message={selectedReceived} onDownload={onDownloadReceivedAttachment} downloadingAttachmentId={downloadingAttachmentId} />
                </>
              )}
            </div>
          </div>
        )}
      </section>
    )
  }

  if (tab === "drafts") {
    return (
      <section className="flex min-h-0 w-full min-w-0 max-w-full flex-1 flex-col gap-4 lg:gap-6 lg:overflow-hidden" role="tabpanel">
        <aside className="min-h-0 max-lg:shrink-0 lg:flex-1 lg:overflow-y-auto">
          {drafts.length === 0 ? <div className="px-4 py-10 text-center"><FileText className="mx-auto size-5 text-muted-foreground" aria-hidden="true" /><p className="mt-3 text-sm font-medium">No drafts</p></div> : visibleDrafts.length === 0 ? <div className="px-4 py-10 text-center text-sm text-muted-foreground">No drafts match your search.</div> : (
            <div className={MOBILE_LIST_CARD}>
              <div className={cn("flex min-h-12 items-center gap-1 border-b border-border px-2 py-1.5", selectedDraftIds.length === 0 && "max-sm:hidden")}><input type="checkbox" checked={visibleDrafts.length > 0 && visibleDrafts.every((draft) => selectedDraftIds.includes(draft.id))} onChange={(event) => onToggleAllDrafts(event.target.checked)} aria-label="Select all visible drafts" className={cn("ml-1 size-4 shrink-0 accent-primary", selectedDraftIds.length === 0 && "max-sm:hidden")} /><span className="mr-auto px-2 text-xs text-muted-foreground">{selectedDraftIds.length ? `${selectedDraftIds.length} selected` : `${drafts.length} drafts`}</span><Button type="button" variant="ghost" size="icon" className="size-8" onClick={onDeleteSelectedDrafts} disabled={selectedDraftIds.length === 0} aria-label="Delete selected drafts" title="Delete selected drafts"><Trash2 className="size-4" aria-hidden="true" /></Button></div>
              {visibleDrafts.map((draft) => {
              const recipient = draft.to ? resolveName(draft.to) : (draft.listId ? "Contact list" : "No recipient selected")
              return (
                <EmailListRow
                  key={draft.id}
                  title={recipient}
                  subject={draft.subject?.trim() || "(No subject)"}
                  date={draft.updatedAt}
                  formattedDate={formatListDate(draft.updatedAt)}
                  avatarInitials={contactInitials(recipient, draft.to || "Contact list")}
                  avatarTone={contactAvatarTone(draft.to || "Contact list")}
                  selected={editingDraftId === draft.id}
                  onOpen={() => onLoadDraft(draft)}
                  onDelete={() => void onRemoveDraft(draft.id)}
                  selectable
                  selectionMode={selectedDraftIds.length > 0}
                  checked={selectedDraftIds.includes(draft.id)}
                  onCheckedChange={(checked) => onToggleDraft(draft.id, checked)}
                  deleteLabel="Delete draft"
                  ariaLabel={`Open draft email: ${draft.subject?.trim() || "No subject"}`}
                />
              )
            })}</div>
          )}
        </aside>
      </section>
    )
  }

  const selectedSentIndex = selectedSent ? visibleMessages.findIndex((message) => message.id === selectedSent.id) : -1
  return (
    <section className={cn("flex min-h-0 w-full min-w-0 max-w-full flex-1 flex-col gap-4 lg:gap-6", selectedSent && mobileMessageView === "list" ? "lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden" : "lg:overflow-y-auto")} role="tabpanel">
      <aside className={cn("min-h-0 shrink-0 overflow-hidden", mobileMessageView === "list" || !selectedSent ? "block" : "hidden")}>
        {messages.length === 0 ? <div className="px-4 py-10 text-center"><Inbox className="mx-auto size-5 text-muted-foreground" aria-hidden="true" /><p className="mt-3 text-sm font-medium">No sent messages</p></div> : visibleMessages.length === 0 ? <div className="px-4 py-10 text-center text-sm text-muted-foreground">No messages match your search.</div> : (
          <div className={MOBILE_LIST_CARD}>
            <div className={cn("flex min-h-12 items-center gap-1 border-b border-border px-2 py-1.5", selectedMessageIds.length === 0 && "max-sm:hidden")}><input type="checkbox" checked={visibleMessages.length > 0 && visibleMessages.every((message) => selectedMessageIds.includes(message.id))} onChange={(event) => onToggleAllMessages(event.target.checked)} aria-label="Select all visible sent messages" className={cn("ml-1 size-4 shrink-0 accent-primary", selectedMessageIds.length === 0 && "max-sm:hidden")} /><span className="mr-auto px-2 text-xs text-muted-foreground">{selectedMessageIds.length ? `${selectedMessageIds.length} selected` : `${messages.length} sent`}</span><Button type="button" variant="ghost" size="icon" className="size-8" onClick={onDeleteSelectedMessages} disabled={selectedMessageIds.length === 0} aria-label="Delete selected sent messages" title="Delete selected sent messages"><Trash2 className="size-4" aria-hidden="true" /></Button></div>
            {visibleMessages.map((message) => (
            <EmailListRow
              key={message.id}
              title={resolveName(message.to, message.recipients?.[0]?.name)}
              subject={message.subject}
              date={message.createdAt}
              formattedDate={formatListDate(message.createdAt)}
              avatarInitials={contactInitials(resolveName(message.to, message.recipients?.[0]?.name), message.recipients?.[0]?.email || message.to)}
              avatarTone={contactAvatarTone(message.to)}
              selected={selectedSentId === message.id}
              onOpen={() => onOpenSent(message)}
              onDelete={() => onDeleteSent(message)}
              selectable
              selectionMode={selectedMessageIds.length > 0}
              checked={selectedMessageIds.includes(message.id)}
              onCheckedChange={(checked) => onToggleMessage(message.id, checked)}
              deleteLabel={`Delete message to ${message.to}`}
              ariaLabel={`Open sent email: ${message.subject}`}
              preview={snippet(message.bodyText)}
              compact={Boolean(selectedSent)}
            />
          ))}</div>
        )}
      </aside>
      {selectedSent && <div className={cn("flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card max-lg:min-h-[calc(100svh-8rem)] max-sm:min-h-0 max-sm:overflow-visible max-sm:rounded-none max-sm:border-0 lg:min-h-0", mobileMessageView === "reader" ? "flex" : "hidden")}>
        <EmailReaderToolbar
          onBack={onClearSent}
          backLabel="Back to sent"
          actions={(
            <>
              <span className="flex items-center sm:hidden">
                <Button type="button" variant="ghost" size="icon" className="size-10" onClick={() => onReplySent(selectedSent)} aria-label="Reply" title="Reply"><Reply className="size-[18px]" aria-hidden="true" /></Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" className="size-10" aria-label="More message actions" title="More actions"><EllipsisVertical className="size-[18px]" aria-hidden="true" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => onForwardSent(selectedSent)}><Forward className="size-4" aria-hidden="true" />Forward</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => onDeleteSent(selectedSent)}><Trash2 className="size-4" aria-hidden="true" />Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </span>
              <span className="hidden items-center sm:flex">
                <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onReplySent(selectedSent)} aria-label="Reply" title="Reply"><Reply className="size-[18px]" aria-hidden="true" /></Button>
                <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onForwardSent(selectedSent)} aria-label="Forward" title="Forward"><Forward className="size-[18px]" aria-hidden="true" /></Button>
                <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onDeleteSent(selectedSent)} aria-label="Delete message" title="Delete"><Trash2 className="size-[18px]" aria-hidden="true" /></Button>
              </span>
              <span className="hidden items-center lg:flex">
                {selectedSentIndex >= 0 && <span className="mx-2 text-[13px] tabular-nums text-muted-foreground">{selectedSentIndex + 1} of {visibleMessages.length}</span>}
                <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onOpenSent(visibleMessages[selectedSentIndex - 1])} disabled={selectedSentIndex <= 0} aria-label="Previous message" title="Previous message"><ChevronLeft className="size-[18px]" aria-hidden="true" /></Button>
                <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => onOpenSent(visibleMessages[selectedSentIndex + 1])} disabled={selectedSentIndex < 0 || selectedSentIndex >= visibleMessages.length - 1} aria-label="Next message" title="Next message"><ChevronRight className="size-[18px]" aria-hidden="true" /></Button>
              </span>
            </>
          )}
        />
        <div className="min-h-0 flex-1 overflow-y-auto bg-white max-sm:flex-none max-sm:overflow-visible">
          <EmailReaderMessageHeader
            subject={selectedSent.subject}
            summary={`To ${resolveName(selectedSent.to, selectedSent.recipients?.[0]?.name)}`}
            details={[`To ${selectedSent.to}`, ...(selectedSent.from ? [`From ${cleanSenderDisplay(selectedSent.from)}`] : [])]}
            date={selectedSent.createdAt}
            formatDate={formatMessageDate}
            status={selectedSent.status === "scheduled" && !isScheduledPastDue(selectedSent)
              ? <span className="inline-flex items-center gap-1 text-[11px] text-amber-700"><Clock className="size-3" aria-hidden="true" />{selectedSent.scheduledAt ? `Scheduled · ${formatMessageDate(selectedSent.scheduledAt)}` : "Scheduled"}</span>
              : selectedSent.status === "failed"
                ? <span className="inline-flex items-center gap-1 text-[11px] text-red-700"><X className="size-3" aria-hidden="true" />Failed</span>
                : <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700"><CheckCircle2 className="size-3" aria-hidden="true" />Sent</span>}
          />
          {loadingMessageId === selectedSent.id ? <div className="space-y-4 p-6" role="status" aria-label="Loading message"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-32 w-full" /><Skeleton className="h-4 w-4/5" /><Skeleton className="h-4 w-3/5" /></div> : messageViewError ? <div className="flex min-h-96 flex-col items-center justify-center gap-3 px-6 text-center"><p className="text-sm font-medium text-red-700">Couldn’t load this email</p><p className="text-xs leading-5 text-neutral-600">{messageViewError}</p><Button type="button" variant="outline" size="sm" onClick={() => onRetrySent(selectedSent)}>Try again</Button></div> : !selectedSent.bodyHtml && !selectedSent.bodyText ? <div className="flex min-h-96 flex-col items-center justify-center gap-2 px-6 text-center text-neutral-600"><Mail className="size-5" aria-hidden="true" /><p className="text-sm font-medium text-neutral-900">Message body unavailable</p><p className="text-xs leading-5">This email was sent before previews were saved.</p></div> : <EmailContentFrame key={selectedSent.id} title={`Sent email: ${selectedSent.subject}`} srcDoc={sentMessagePreview(selectedSent)} autoHeight />}
          {Boolean(selectedSent.attachments?.length) && (
            <section className="bg-white px-5 pb-6 pt-1 text-neutral-900" aria-label="Email attachments">
              <h3 className="mb-3 text-sm font-semibold">{selectedSent.attachments?.length} {selectedSent.attachments?.length === 1 ? "attachment" : "attachments"}</h3>
              <div className="flex flex-wrap gap-2">{selectedSent.attachments?.map((file, index) => <span key={`${file.filename}-${index}`} className="inline-flex max-w-full items-center gap-2 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm" title={file.filename}><Paperclip className="size-4 shrink-0 text-neutral-500" aria-hidden="true" /><span className="truncate">{file.filename}</span></span>)}</div>
            </section>
          )}
        </div>
      </div>}
    </section>
  )
}
