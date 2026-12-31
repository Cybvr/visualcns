"use client"

import { AdminBreadcrumb, AdminCreateButton } from "@/components/dashboard/admin-breadcrumb"
import { CrmTabs } from "@/components/dashboard/crm-tabs"

import { PLATFORM_MAIL, companyMailbox } from "@/lib/mailbox"
import { useEffect, useMemo, useRef, useState, type ComponentProps, type FormEvent } from "react"
import { createPortal } from "react-dom"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Pencil,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowDownUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronsUpDown,
  Clock,
  ChevronRight,
  Eye,
  FileText,
  Forward,
  Inbox,
  List,
  Linkedin,
  Mail,
  Plus,
  Reply,
  Search,
  Send,
  Tag,
  Trash2,
  Twitter,
  X,
} from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { PluginSetupCard } from "@/components/company/plugin-setup-card"
import { usePluginConnection } from "@/components/company/use-plugin-connection"
import { RichTextEditor } from "@/components/dashboard/rich-text-editor"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { FilterBar, useFilterBar, type SortOption } from "@/components/dashboard/filter-bar"
import { MobileSearchBar } from "@/components/dashboard/phone-search"
import { deleteEmailList, getEmailLists, saveEmailList } from "@/lib/email-lists"
import { deleteEmailDraft, getEmailDrafts, saveEmailDraft, setEmailDraftTrashed, type EmailDraftRecord } from "@/lib/email-drafts"
import { deleteEmailMessage, getEmailMessages, saveEmailMessage, setEmailMessageTrashed, updateEmailMessageStatus, type EmailMessageRecord } from "@/lib/email-messages"
import { getHiddenReceivedEmails, hideReceivedEmail, permanentlyHideReceivedEmail, restoreReceivedEmail, trashReceivedEmail, type HiddenReceivedEmail } from "@/lib/email-received-hidden"
import { EMAIL_INBOX_REFRESH_EVENT, publishUnreadEmailCount } from "@/components/dashboard/email/use-unread-email-count"
import { openEmailLinksInNewTab } from "@/components/dashboard/email/email-content-frame"
import { contextualEmailBody, plainTextToEditorHtml, readEmailComposeContext, siteUrl } from "@/lib/email-composer"
import { emailButtonHtml, withEmailButton } from "@/lib/email-buttons"
import { getBusinessProfile, type BusinessProfile } from "@/lib/business-profile"
import { deleteEmailTemplate, getEmailTemplates, saveEmailTemplate } from "@/lib/email-templates-store"
import { createUser, getUsers } from "@/lib/users"
import { cn } from "@/lib/utils"
import { useSidebarTakeover } from "@/components/company/sidebar-takeover"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  cleanSenderDisplay,
  composedEmailPreview,
  contactAvatarTone,
  contactInitials,
  formatTemplateBody,
  htmlToText,
  receivedMessagePreview,
  recipientEmail,
  sentMessagePreview,
  templatePreview,
  withMessageImage,
} from "@/components/dashboard/email/email-preview"
import type {
  ContactList,
  EmailContact,
  EmailLabel,
  EmailTab,
  EmailTemplate,
  ReceivedAttachment,
  ReceivedMessage,
  SentMessage,
} from "@/components/dashboard/email/types"
import { EmailLabelsDialog } from "@/components/dashboard/email/email-labels"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { EmailListDetail } from "@/components/dashboard/email/email-list-detail"
import { EmailListPicker, EmailLists } from "@/components/dashboard/email/email-lists"
import { EmailMessageSurfaces } from "@/components/dashboard/email/email-message-surfaces"
import { EmailBin, type EmailBinItem } from "@/components/dashboard/email/email-bin"
import { EmailTemplates } from "@/components/dashboard/email/email-templates"
import { useTitleActionsSlot } from "@/components/company/page-actions"

type ComposeStart = Omit<ComponentProps<typeof QuickEmailComposer>, "open" | "onOpenChange" | "onSent" | "onDraftSaved" | "onDraftTrashed">

type Notice = {
  tone: "success" | "error"
  text: string
} | null

function uniqueReceivedMessages(messages: ReceivedMessage[]) {
  return [...new Map(messages.map((message) => [message.id, message])).values()]
}

function messageIds(value: string | undefined) {
  return value?.match(/<[^>\s]+>/g) || []
}

const MESSAGE_SORTS: SortOption<SentMessage>[] = [
  { value: "createdAt", label: "Last sent", get: (message) => message.createdAt, ascLabel: "Oldest", descLabel: "Newest" },
  { value: "recipient", label: "Recipient", get: (message) => message.to, ascLabel: "A–Z", descLabel: "Z–A" },
  { value: "subject", label: "Subject", get: (message) => message.subject, ascLabel: "A–Z", descLabel: "Z–A" },
]
const DRAFT_SORTS: SortOption<EmailDraftRecord>[] = [
  { value: "updatedAt", label: "Last edited", get: (draft) => draft.updatedAt, ascLabel: "Oldest", descLabel: "Newest" },
  { value: "subject", label: "Subject", get: (draft) => draft.subject, ascLabel: "A–Z", descLabel: "Z–A" },
]

const RECEIVED_SORTS: SortOption<ReceivedMessage>[] = [
  { value: "createdAt", label: "Received", get: (message) => message.createdAt || "", ascLabel: "Oldest", descLabel: "Newest" },
  { value: "from", label: "Sender", get: (message) => message.from, ascLabel: "A–Z", descLabel: "Z–A" },
  { value: "subject", label: "Subject", get: (message) => message.subject, ascLabel: "A–Z", descLabel: "Z–A" },
]

const BIN_SORTS: SortOption<EmailBinItem>[] = [
  { value: "deletedAt", label: "Deleted", get: (item) => item.deletedAt, ascLabel: "Oldest", descLabel: "Newest" },
  { value: "subject", label: "Subject", get: (item) => item.subject, ascLabel: "A–Z", descLabel: "Z–A" },
]

function searchBinItem(item: EmailBinItem) {
  return [item.title, item.subject, item.kind]
}

function searchMessage(message: SentMessage) {
  return [message.to, message.subject, message.companyName, message.projectName, message.documentTitle, message.documentType, message.from, message.status]
}

function searchDraft(draft: EmailDraftRecord) {
  return [draft.to, draft.subject, draft.body]
}

function searchReceivedMessage(message: ReceivedMessage) {
  return [message.from, message.to.join(", "), message.subject, message.text || message.snippet || ""]
}

const LIST_SORTS: SortOption<ContactList>[] = [
  { value: "updatedAt", label: "Last updated", get: (list) => list.updatedAt, ascLabel: "Oldest", descLabel: "Newest" },
  { value: "name", label: "Name", get: (list) => list.name, ascLabel: "A–Z", descLabel: "Z–A" },
]

function searchList(list: ContactList) {
  return [list.name, list.contactEmails.length]
}

const TEMPLATE_SORTS: SortOption<EmailTemplate>[] = [
  { value: "updatedAt", label: "Last updated", get: (template) => template.updatedAt, ascLabel: "Oldest", descLabel: "Newest" },
  { value: "name", label: "Name", get: (template) => template.name, ascLabel: "A–Z", descLabel: "Z–A" },
]

function searchTemplate(template: EmailTemplate) {
  return [template.name, template.subject, template.body]
}

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}


function formatMessageDate(value: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value))
  } catch {
    return "Unknown date"
  }
}

/** Date only, no time—used in the list rows where a bare date reads cleaner. */
function formatListDate(value: string) {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value))
  } catch {
    return "Unknown date"
  }
}

/** A scheduled send whose time has passed—Resend has released it by now. */
function isScheduledPastDue(message: SentMessage) {
  return message.status === "scheduled" && !!message.scheduledAt && Date.parse(message.scheduledAt) <= Date.now()
}

function firstImageAttributes(value: string) {
  const image = value.match(/<img\b[^>]*>/i)?.[0]
  if (!image) return null
  const src = image.match(/\bsrc=["']([^"']+)["']/i)?.[1]
  if (!src) return null
  return {
    src,
    alt: image.match(/\balt=["']([^"']*)["']/i)?.[1] || undefined,
  }
}

export type CompanyEmailScope = {
  id: string
  name: string
  logoUrl?: string
  website?: string
  address?: string
  phone?: string
  basePath?: string
  /** Where the company connects its Gmail. */
  pluginsHref: string
  routing?: "path" | "state"
}

export function EmailWorkspace({ initialTab, initialMessageId, companyScope }: { initialTab: EmailTab; initialMessageId?: string; companyScope?: CompanyEmailScope }) {
  const gmailConnection = usePluginConnection("gmail", companyScope?.id)
  // The URL names the open item in every folder, so the phone's Back button returns to the folder's list.
  const receivedRouteId = initialTab === "inbox" || initialTab === "updates" ? initialMessageId : undefined
  const sentRouteId = initialTab === "messages" ? initialMessageId : undefined
  const templateRouteId = initialTab === "templates" ? initialMessageId : undefined
  const draftRouteId = initialTab === "drafts" ? initialMessageId : undefined
  const { user, appUser, isAdmin, isImpersonating } = useAuth()
  const searchParams = useSearchParams()
  const router = useRouter()
  const isMobile = useIsMobile()
  const scopedToCompany = Boolean(companyScope) || !isAdmin || isImpersonating
  // An admin "viewing as" a client sees only what that client sees; a company workspace stays scoped to that company.
  const showOpsDetail = !scopedToCompany && isAdmin && !isImpersonating
  const workspaceId = showOpsDetail ? PLATFORM_MAIL : companyScope?.id ? companyMailbox(companyScope.id) : appUser?.companyId || ""
  const basePath = companyScope?.basePath ?? "/admin/email"
  const usePathRouting = (companyScope?.routing ?? "path") === "path"
  const receivedReadStorageKey = `visualcns-email-received-read:${workspaceId}`

  const [tab, setTab] = useState<EmailTab>(initialTab)
  const routeLabelId = searchParams.get("label")?.trim() || null
  const [labels, setLabels] = useState<EmailLabel[]>([])
  const [selectedLabelId, setSelectedLabelId] = useState<string | null>(() => initialTab === "inbox" ? routeLabelId : null)
  const selectedLabelIdRef = useRef<string | null>(selectedLabelId)
  selectedLabelIdRef.current = selectedLabelId
  const lastReceivedLabelRef = useRef<string | null>(selectedLabelId)
  const [labelsDialogOpen, setLabelsDialogOpen] = useState(false)
  // What the composer opens with; null while it's closed. The key remounts it for each new message.
  const [compose, setCompose] = useState<ComposeStart | null>(null)
  const [composeKey, setComposeKey] = useState(0)
  const [openDraftId, setOpenDraftId] = useState<string | null>(null)
  const [selectedSentId, setSelectedSentId] = useState<string | null>(null)
  const [templates, setTemplates] = useState<EmailTemplate[]>([])
  const [messages, setMessages] = useState<SentMessage[]>([])
  const [trashedMessages, setTrashedMessages] = useState<SentMessage[]>([])
  const [receivedMessages, setReceivedMessages] = useState<ReceivedMessage[]>([])
  const [inboxSource, setInboxSource] = useState<"gmail" | "other">("other")
  const [hiddenReceivedIds, setHiddenReceivedIds] = useState<Set<string>>(new Set())
  const [trashedReceived, setTrashedReceived] = useState<HiddenReceivedEmail[]>([])
  const [readReceivedIds, setReadReceivedIds] = useState<Set<string>>(new Set())
  const [readStateHydrated, setReadStateHydrated] = useState(false)
  const [selectedReceivedIds, setSelectedReceivedIds] = useState<Set<string>>(new Set())
  const [selectedDraftIds, setSelectedDraftIds] = useState<Set<string>>(new Set())
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<string>>(new Set())
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<Set<string>>(new Set())
  // Templates and lists are only deleted after the person confirms.
  const [pendingDelete, setPendingDelete] = useState<{ kind: "template" | "list"; ids: string[] } | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [receivedLoading, setReceivedLoading] = useState(false)
  const [receivedError, setReceivedError] = useState("")
  const [receivedReconnectRequired, setReceivedReconnectRequired] = useState(false)
  const [canConnectGmail, setCanConnectGmail] = useState(false)
  const successfulInboxRefreshRef = useRef(0)
  const [selectedReceivedId, setSelectedReceivedId] = useState<string | null>(receivedRouteId ?? null)

  const folderHref = (folder: EmailTab) => `${basePath}/${folder === "messages" ? "sent" : folder}`
  const openFolder = (folder: EmailTab) => {
    setSelectedLabelId(null)
    setTab(folder)
    setSelectedReceivedId(null)
    setSelectedSentId(null)
    setMobileMessageView("list")
    if (usePathRouting) router.push(folderHref(folder))
  }
  const openLabel = (labelId: string | null) => {
    setSelectedLabelId(labelId)
    setTab("inbox")
    setSelectedReceivedId(null)
    setSelectedSentId(null)
    setMobileMessageView("list")
    if (usePathRouting) {
      router.push(labelId ? `${folderHref("inbox")}?label=${encodeURIComponent(labelId)}` : folderHref("inbox"))
    }
  }
  const messageHref = (message: ReceivedMessage) => {
    const base = `${folderHref(tab)}/${encodeURIComponent(message.id)}`
    return tab === "inbox" && selectedLabelId ? `${base}?label=${encodeURIComponent(selectedLabelId)}` : base
  }
  const itemHref = (folder: EmailTab, id: string) => `${folderHref(folder)}/${encodeURIComponent(id)}`

  // True when the open item was opened from its list on this page, so closing it can step Back to that list.
  const openedFromListRef = useRef(false)
  function openItem(folder: EmailTab, id: string) {
    openedFromListRef.current = true
    if (usePathRouting) router.push(itemHref(folder, id))
  }
  function closeItem(folder: EmailTab) {
    if (!usePathRouting) return
    if (openedFromListRef.current) {
      openedFromListRef.current = false
      router.back()
    } else {
      router.push(folder === "inbox" && selectedLabelId ? `${folderHref(folder)}?label=${encodeURIComponent(selectedLabelId)}` : folderHref(folder))
    }
  }

  // The URL decides the folder and open message, so Back and Forward move between them too.
  useEffect(() => {
    setTab(initialTab)
    setSelectedReceivedId(receivedRouteId ?? null)
    setMobileMessageView(initialMessageId && initialTab !== "templates" && initialTab !== "drafts" ? "reader" : "list")
    if (!initialMessageId) openedFromListRef.current = false
  }, [initialMessageId, initialTab, receivedRouteId])

  useEffect(() => {
    if (!usePathRouting) return
    setSelectedLabelId(initialTab === "inbox" ? routeLabelId : null)
  }, [initialTab, routeLabelId, usePathRouting])
  const [loadingReceivedId, setLoadingReceivedId] = useState<string | null>(null)
  const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<string | null>(null)
  const [contacts, setContacts] = useState<EmailContact[]>([])
  const [lists, setLists] = useState<ContactList[]>([])
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null)

  const [drafts, setDrafts] = useState<EmailDraftRecord[]>([])
  const [trashedDrafts, setTrashedDrafts] = useState<EmailDraftRecord[]>([])
  const [sendNotice, setSendNotice] = useState<Notice>(null)
  const [loadingMessageId, setLoadingMessageId] = useState<string | null>(null)
  const [messageViewError, setMessageViewError] = useState("")
  const hydratingRef = useRef<Set<string>>(new Set())
  const inlinedReceivedRef = useRef<Set<string>>(new Set())
  const reconciledRef = useRef<Set<string>>(new Set())

  const [preview, setPreview] = useState<string | null>(null)
  const [previewHeight, setPreviewHeight] = useState<number | null>(null)
  const [previewStage, setPreviewStage] = useState<{ w: number; h: number } | null>(null)
  const previewStageRef = useRef<HTMLDivElement>(null)
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null)
  const [templateName, setTemplateName] = useState("")
  const [templateSubject, setTemplateSubject] = useState("")
  const [templateBody, setTemplateBody] = useState("")
  const [templateNotice, setTemplateNotice] = useState<Notice>(null)
  const [mobileMessageView, setMobileMessageView] = useState<"list" | "reader">(initialMessageId && initialTab !== "templates" && initialTab !== "drafts" ? "reader" : "list")
  const [mobileTemplateView, setMobileTemplateView] = useState<"list" | "editor">("list")
  const [listName, setListName] = useState("")
  const [listContactEmails, setListContactEmails] = useState<string[]>([])
  const [editingListId, setEditingListId] = useState<string | null>(null)
  const [listPickerOpen, setListPickerOpen] = useState(false)
  const [listNotice, setListNotice] = useState<Notice>(null)
  const [listContactQuery, setListContactQuery] = useState("")
  const [listShowSelectedOnly, setListShowSelectedOnly] = useState(false)
  const { results: visibleMessages, bar: messageFilterBar } = useFilterBar({
    items: messages,
    search: searchMessage,
    sorts: MESSAGE_SORTS,
    defaultSort: "createdAt",
    defaultDirection: "desc",
  })
  const { results: visibleDrafts, bar: draftFilterBar } = useFilterBar({
    items: drafts,
    search: searchDraft,
    sorts: DRAFT_SORTS,
    defaultSort: "updatedAt",
    defaultDirection: "desc",
  })
  const inboxReceivedMessages = useMemo(
    () => receivedMessages.filter((message) => inboxSource === "gmail"
      ? message.id.startsWith("gmail:")
      : !hiddenReceivedIds.has(message.id)),
    [receivedMessages, hiddenReceivedIds, inboxSource],
  )
  const updateMessages = useMemo(
    () => inboxSource === "gmail" ? receivedMessages.filter((message) => message.id.startsWith("local:") && !hiddenReceivedIds.has(message.id)) : [],
    [receivedMessages, hiddenReceivedIds, inboxSource],
  )
  const activeReceivedMessages = tab === "updates" ? updateMessages : inboxReceivedMessages
  const isReceivedRead = (message: ReceivedMessage) => inboxSource === "gmail" && message.id.startsWith("gmail:")
    ? !message.unread
    : readReceivedIds.has(message.id)
  const unreadReceivedCount = inboxReceivedMessages.filter((message) => !isReceivedRead(message)).length
  const unreadUpdateCount = updateMessages.filter((message) => !readReceivedIds.has(message.id)).length
  const displayedReadIds = new Set(readReceivedIds)
  if (inboxSource === "gmail") {
    for (const message of inboxReceivedMessages) {
      if (message.unread) displayedReadIds.delete(message.id)
      else displayedReadIds.add(message.id)
    }
  }

  useEffect(() => {
    successfulInboxRefreshRef.current = 0
    setReceivedMessages([])
    setLabels([])
    setInboxSource("other")
    setReceivedError("")
  }, [workspaceId])

  useEffect(() => {
    if (user?.uid && readStateHydrated && !selectedLabelId) publishUnreadEmailCount(workspaceId, unreadReceivedCount)
  }, [user?.uid, readStateHydrated, workspaceId, unreadReceivedCount, selectedLabelId])

  useEffect(() => {
    function onInboxRefresh(event: Event) {
      const detail = (event as CustomEvent<{ workspaceId: string; messages: ReceivedMessage[]; source?: string }>).detail
      if (detail?.workspaceId !== workspaceId || selectedLabelIdRef.current) return
      successfulInboxRefreshRef.current += 1
      setReceivedError("")
      setInboxSource(detail.source === "gmail" ? "gmail" : "other")
      setReceivedMessages((current) => {
        const existing = new Map(current.map((message) => [message.id, message]))
        return uniqueReceivedMessages(detail.messages).map((message) => ({
          ...message,
          html: message.html ?? existing.get(message.id)?.html,
          text: message.text ?? existing.get(message.id)?.text,
        }))
      })
    }
    window.addEventListener(EMAIL_INBOX_REFRESH_EVENT, onInboxRefresh)
    return () => window.removeEventListener(EMAIL_INBOX_REFRESH_EVENT, onInboxRefresh)
  }, [workspaceId])

  // The lists show a person's name, never a raw address: prefer an explicit name,
  // then a "Name <email>" display part, then a saved contact, then the local part.
  function resolveName(raw: string, explicitName?: string) {
    if (explicitName?.trim()) return explicitName.trim()
    const cleaned = cleanSenderDisplay(raw || "")
    const angle = cleaned.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/)
    if (angle?.[1]?.trim()) return angle[1].trim()
    const email = (angle?.[2] || cleaned).trim()
    const contact = contacts.find((item) => item.email.toLowerCase() === email.toLowerCase())
    if (contact?.name?.trim()) return contact.name.trim()
    const local = email.includes("@") ? email.split("@")[0] : email
    return local ? local.replace(/[._-]+/g, " ").replace(/\b\w/g, (character) => character.toUpperCase()) : cleaned
  }
  const binItems: EmailBinItem[] = [
    ...trashedReceived.flatMap((entry): EmailBinItem[] => {
      const message = receivedMessages.find((item) => item.id === entry.receivedId) || entry.message
      if (!entry.trashedAt || !message) return []
      if (inboxSource === "gmail" && entry.receivedId.startsWith("gmail:") && inboxReceivedMessages.some((item) => item.id === entry.receivedId)) return []
      return [{ key: `received:${entry.receivedId}`, id: entry.receivedId, kind: "received", title: resolveName(message.from), subject: message.subject || "(No subject)", deletedAt: entry.trashedAt, previewHtml: message.html || message.text ? receivedMessagePreview(message) : null }]
    }),
    ...trashedDrafts.flatMap((draft): EmailBinItem[] => draft.trashedAt ? [{ key: `draft:${draft.id}`, id: draft.id, kind: "draft", title: draft.to ? resolveName(draft.to) : "No recipient", subject: draft.subject?.trim() || "(No subject)", deletedAt: draft.trashedAt, previewHtml: draft.body ? formatTemplateBody(draft.body) : null }] : []),
    ...trashedMessages.flatMap((message): EmailBinItem[] => message.trashedAt ? [{ key: `sent:${message.id}`, id: message.id, kind: "sent", title: resolveName(message.to, message.recipients?.[0]?.name), subject: message.subject || "(No subject)", deletedAt: message.trashedAt, previewHtml: message.bodyHtml || message.bodyText ? sentMessagePreview(message) : null }] : []),
  ].sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt))
  const { results: visibleBinItems, bar: binFilterBar } = useFilterBar({
    items: binItems,
    search: searchBinItem,
    sorts: BIN_SORTS,
    defaultSort: "deletedAt",
    defaultDirection: "desc",
  })
  const { results: visibleReceivedMessages, bar: receivedFilterBar } = useFilterBar({
    items: activeReceivedMessages,
    search: searchReceivedMessage,
    sorts: RECEIVED_SORTS,
    defaultSort: "createdAt",
    defaultDirection: "desc",
  })
  const { results: visibleTemplates, bar: templateFilterBar } = useFilterBar({
    items: templates,
    search: searchTemplate,
    sorts: TEMPLATE_SORTS,
    defaultSort: "updatedAt",
    defaultDirection: "desc",
  })

  // Templates keep their own preview lightbox. Messages use the Gmail-style
  // reading panes above, so they never enter this preview flow.
  const previewList = visibleTemplates
  const previewIndex = preview ? previewList.findIndex((item) => item.id === preview) : -1
  const previewTemplate = previewIndex >= 0 ? previewList[previewIndex] : null
  const hasPrevPreview = previewIndex > 0
  const hasNextPreview = previewIndex >= 0 && previewIndex < previewList.length - 1
  const showPrevPreview = () => { if (hasPrevPreview) setPreview(previewList[previewIndex - 1].id) }
  const showNextPreview = () => { if (hasNextPreview) setPreview(previewList[previewIndex + 1].id) }

  // Render the email at a fixed natural width, then scale it down so the whole
  // thing fits the available box in both directions (never scaled up).
  const PREVIEW_WIDTH = 640
  const previewScale = previewHeight && previewStage
    ? Math.min(previewStage.w / PREVIEW_WIDTH, previewStage.h / previewHeight, 1)
    : 1

  // Clear the page toast a few seconds after it appears.
  useEffect(() => {
    if (!sendNotice) return
    const timer = window.setTimeout(() => setSendNotice(null), 6000)
    return () => window.clearTimeout(timer)
  }, [sendNotice])

  // Keep a user-selected message valid without opening the first message on
  // page load. Gmail lands on the list; the reader opens only after a click.
  useEffect(() => {
    if (tab !== "messages") return
    const message = sentRouteId ? messages.find((item) => item.id === sentRouteId) : undefined
    if (message) {
      if (selectedSentId !== message.id) showSentMessage(message)
    } else if (!sentRouteId) {
      setSelectedSentId(null)
    }
  }, [tab, messages, sentRouteId])

  // Ticked messages don't carry over between folders. The open message is left alone: openFolder
  // closes it, and on a message's own page it is the one in the URL.
  useEffect(() => {
    setSelectedReceivedIds(new Set())
  }, [tab])

  useEffect(() => {
    if (!user?.uid || !workspaceId) return
    setReadStateHydrated(false)
    try {
      const stored = JSON.parse(localStorage.getItem(receivedReadStorageKey) || "[]")
      setReadReceivedIds(new Set(Array.isArray(stored) ? stored.filter((value): value is string => typeof value === "string") : []))
    } catch {
      setReadReceivedIds(new Set())
    }
    setSelectedReceivedIds(new Set())
    setReadStateHydrated(true)
  }, [receivedReadStorageKey, user?.uid, workspaceId])

  useEffect(() => {
    if (!user?.uid || !workspaceId || !readStateHydrated) return
    localStorage.setItem(receivedReadStorageKey, JSON.stringify([...readReceivedIds]))
  }, [readReceivedIds, readStateHydrated, receivedReadStorageKey, user?.uid, workspaceId])

  useEffect(() => {
    const visibleIds = new Set(visibleReceivedMessages.map((message) => message.id))
    setSelectedReceivedIds((current) => {
      const next = new Set([...current].filter((id) => visibleIds.has(id)))
      return next.size === current.size ? current : next
    })
  }, [visibleReceivedMessages])

  // Settle any scheduled send whose time has passed so it stops reading
  // "Scheduled" everywhere (list, reader, and the stored record).
  useEffect(() => {
    messages.filter(isScheduledPastDue).forEach((message) => void reconcileScheduled(message))
  }, [messages])

  // A new item remounts the iframe, so drop the old measured height until the
  // new one reports its own on load, and clear any error from the last message.
  useEffect(() => { setPreviewHeight(null); setMessageViewError("") }, [preview])

  // Track the space available for the preview so the content can be scaled to
  // fit it with no inner scroll.
  useEffect(() => {
    if (!preview) return
    const measure = () => {
      const el = previewStageRef.current
      if (el) setPreviewStage({ w: el.clientWidth, h: el.clientHeight })
    }
    measure()
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [preview])

  useEffect(() => {
    if (previewIndex < 0 || !preview) return
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPreview(null)
      if (event.key === "ArrowLeft" && previewIndex > 0) setPreview(previewList[previewIndex - 1].id)
      if (event.key === "ArrowRight" && previewIndex < previewList.length - 1) setPreview(previewList[previewIndex + 1].id)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [previewIndex, previewList, preview])

  const { results: visibleLists, bar: listFilterBar } = useFilterBar({
    items: lists,
    search: searchList,
    sorts: LIST_SORTS,
    defaultSort: "updatedAt",
    defaultDirection: "desc",
  })

  const activeFilterBar = tab === "inbox" || tab === "updates"
    ? receivedFilterBar
    : tab === "drafts"
      ? draftFilterBar
    : tab === "messages"
      ? messageFilterBar
      : tab === "bin"
        ? binFilterBar
      : tab === "templates"
        ? templateFilterBar
        : listFilterBar
  const listsInMainMenu = isAdmin && !companyScope
  const adminLists = listsInMainMenu && tab === "lists"
  const EMAIL_FOLDERS: { key: EmailTab; label: string; icon: typeof Inbox; count: () => number }[] = [
    // Companies have no inbox: their Google connection is send-only.
    ...(companyScope ? [] : [{ key: "inbox" as EmailTab, label: "Inbox", icon: Inbox, count: () => unreadReceivedCount }]),
    ...(inboxSource === "gmail" ? [{ key: "updates" as EmailTab, label: "Updates", icon: Mail, count: () => unreadUpdateCount }] : []),
    { key: "drafts", label: "Drafts", icon: FileText, count: () => drafts.length },
    { key: "messages", label: "Sent", icon: Send, count: () => messages.length },
    { key: "templates", label: "Templates", icon: FileText, count: () => templates.length },
    ...(listsInMainMenu ? [] : [{ key: "lists" as const, label: "Lists", icon: List, count: () => lists.length }]),
    { key: "bin", label: "Bin", icon: Trash2, count: () => binItems.length },
  ]
  // On company pages the folders are the sidebar's Inbox dropdown, so the page neither takes over the sidebar nor lists them itself.
  const foldersInMenu = companyScope?.routing === "path"
  // With no folder column, Compose sits in the page title bar the company shell provides.
  const titleActions = useTitleActionsSlot(foldersInMenu, true)
  // Elsewhere the folders replace the dashboard sidebar links while Email is open; Back shows the main menu.
  const inSidebar = useSidebarTakeover(foldersInMenu || adminLists ? null : {
    title: "Inbox",
    backLabel: "Back",
    items: EMAIL_FOLDERS.map((folder) => ({ key: folder.key, label: folder.label, icon: folder.icon, count: folder.count() })),
    active: tab,
    onSelect: (key) => openFolder(key as EmailTab),
    action: { label: "Compose", icon: Plus, onClick: () => openCompose(), prominent: true },
  })
  const selectedReceived = activeReceivedMessages.find((message) => message.id === selectedReceivedId) || null
  const selectedSent = messages.find((message) => message.id === selectedSentId) || null
  useRecordTitle(
    tab === "inbox" || tab === "updates"
      ? selectedReceived ? selectedReceived.subject || "(No subject)" : null
      : tab === "messages"
        ? selectedSent ? selectedSent.subject || "(No subject)" : null
        : null,
  )

  async function loadReceivedMessages() {
    if (!user) return
    const successfulRefreshAtStart = successfulInboxRefreshRef.current
    setReceivedLoading(true)
    try {
      const idToken = await user.getIdToken()
      const receivedUrl = scopedToCompany ? `/api/email/received?companyId=${encodeURIComponent(workspaceId)}` : "/api/email/received"
      const response = await fetch(receivedUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      })
      const result = (await response.json().catch(() => ({}))) as { data?: ReceivedMessage[]; source?: string; error?: string; partial?: boolean; warning?: string; reconnectRequired?: boolean; canConnectGmail?: boolean }
      if (!response.ok) throw new Error(result.error || "Received messages could not be loaded.")
      const data = Array.isArray(result.data) ? result.data : []
      setInboxSource(result.source === "gmail" ? "gmail" : "other")
      setReceivedReconnectRequired(Boolean(result.reconnectRequired))
      setCanConnectGmail(Boolean(result.canConnectGmail))
      // Gmail didn't answer this time: keep the Gmail messages already on screen.
      setReceivedMessages((current) => result.partial
        ? [...new Map([...current.filter((message) => message.id.startsWith("gmail:")), ...data].map((message) => [message.id, message])).values()]
          .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
        : uniqueReceivedMessages(data))
      if (result.partial) setReceivedError(result.warning || "Google inbox could not be loaded. Try again in a moment.")
      if (!result.partial) {
        successfulInboxRefreshRef.current += 1
        setReceivedError("")
        setSelectedReceivedId((current) => current && data.some((message) => message.id === current) ? current : null)
      }
    } catch (error) {
      if (successfulInboxRefreshRef.current === successfulRefreshAtStart) {
        setReceivedReconnectRequired(false)
        setReceivedError(error instanceof Error ? error.message : "Received messages could not be loaded.")
      }
    } finally {
      setReceivedLoading(false)
    }
  }

  async function downloadReceivedAttachment(message: ReceivedMessage, file: ReceivedAttachment) {
    if (!user) return
    setDownloadingAttachmentId(file.id)
    setReceivedError("")
    try {
      const idToken = await user.getIdToken()
      const params = new URLSearchParams({ id: message.id, attachment: file.id, filename: file.filename, type: file.contentType, ...(scopedToCompany ? { companyId: workspaceId } : {}) })
      const response = await fetch(`/api/email/received?${params}`, {
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      })
      if (!response.ok) {
        const result = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(result.error || "The attachment could not be downloaded.")
      }
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement("a")
      link.href = url
      link.download = file.filename
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setReceivedError(error instanceof Error ? error.message : "The attachment could not be downloaded.")
    } finally {
      setDownloadingAttachmentId(null)
    }
  }

  function needsReceivedHydration(message: ReceivedMessage) {
    if (!message.html && !message.text) return true
    // Inline images arrive as cid: links; the single-message fetch swaps them for the image data.
    return Boolean(message.html?.includes("cid:")) && !inlinedReceivedRef.current.has(message.id)
  }

  async function hydrateReceivedMessage(message: ReceivedMessage) {
    if (!needsReceivedHydration(message) || !user) return
    inlinedReceivedRef.current.add(message.id)
    setLoadingReceivedId(message.id)
    setReceivedError("")
    try {
      const idToken = await user.getIdToken()
      const query = new URLSearchParams({ id: message.id, ...(scopedToCompany ? { companyId: workspaceId } : {}) })
      const response = await fetch(`/api/email/received?${query}`, {
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      })
      const result = (await response.json().catch(() => ({}))) as Partial<ReceivedMessage> & { error?: string }
      if (!response.ok) throw new Error(result.error || "The received email could not be loaded.")
      setReceivedMessages((current) => current.map((item) => item.id === message.id ? {
        ...item,
        ...result,
        id: item.id,
        from: result.from || item.from,
        to: result.to || item.to,
        subject: result.subject || item.subject,
      } : item))
      setTrashedReceived((current) => current.map((entry) => entry.receivedId === message.id ? {
        ...entry,
        message: { ...message, ...result, id: message.id, from: result.from || message.from, to: result.to || message.to, subject: result.subject || message.subject },
      } : entry))
    } catch (error) {
      setReceivedError(error instanceof Error ? error.message : "The received email could not be loaded.")
    } finally {
      setLoadingReceivedId(null)
    }
  }

  function previewReceivedMessageById(message: ReceivedMessage) {
    if (inboxSource === "gmail" && message.id.startsWith("gmail:") && message.unread) void changeReceivedGmailMessage(message.id, "read")
    setReadReceivedIds((current) => {
      if (current.has(message.id)) return current
      const next = new Set(current)
      next.add(message.id)
      return next
    })
    setSelectedReceivedId(message.id)
    setMobileMessageView("reader")
  }

  useEffect(() => {
    if (!selectedReceived || !needsReceivedHydration(selectedReceived)) return
    void hydrateReceivedMessage(selectedReceived)
  }, [selectedReceivedId, receivedMessages])

  useEffect(() => {
    if (!selectedSent) return
    void hydrateMessageBody(selectedSent)
  }, [selectedSentId, messages])

  useEffect(() => {
    if (!user?.uid || (tab !== "inbox" && tab !== "updates")) return
    void loadReceivedMessages()
  }, [tab, user?.uid])

  useEffect(() => {
    if (!user?.uid) return

    let active = true
    setMessages([])
    setTrashedMessages([])
    setLists([])

    void getEmailTemplates(workspaceId)
      .then((storedTemplates) => {
        if (!active) return
        setTemplates(storedTemplates)
      })
      .catch(() => {
        if (!active) return
        setTemplates([])
        setTemplateNotice({ tone: "error", text: "Templates could not be loaded from Firebase." })
      })

    return () => {
      active = false
    }
  }, [showOpsDetail, user?.uid, workspaceId])

  useEffect(() => {
    if (!user?.uid || !workspaceId) return
    let active = true
    void getEmailMessages(workspaceId)
      .then((rows) => {
        if (!active) return
        setMessages(rows.filter((message) => !message.trashedAt))
        setTrashedMessages(rows.filter((message) => Boolean(message.trashedAt)))
      })
      .catch(() => { if (active) setMessageViewError("Could not load sent mail.") })

    return () => {
      active = false
    }
  }, [isAdmin, showOpsDetail, user?.uid, workspaceId])

  useEffect(() => {
    if (!user?.uid || !workspaceId) return
    let active = true
    void getEmailDrafts(workspaceId)
      .then((storedDrafts) => { if (active) { setDrafts(storedDrafts.filter((draft) => !draft.trashedAt)); setTrashedDrafts(storedDrafts.filter((draft) => Boolean(draft.trashedAt))) } })
      .catch(() => { if (active) { setDrafts([]); setTrashedDrafts([]) } })
    return () => { active = false }
  }, [showOpsDetail, user?.uid, workspaceId])

  useEffect(() => {
    if (!user?.uid || !workspaceId) return
    let active = true
    if (!showOpsDetail) return
    void getHiddenReceivedEmails(workspaceId)
      .then((records) => { if (active) { setHiddenReceivedIds(new Set(records.map((record) => record.receivedId))); setTrashedReceived(records.filter((record) => Boolean(record.trashedAt))) } })
      .catch(() => { if (active) { setHiddenReceivedIds(new Set()); setTrashedReceived([]) } })
    return () => { active = false }
  }, [user?.uid, workspaceId])

  useEffect(() => {
    if (!user?.uid || !workspaceId) return
    let active = true
    void getEmailLists(workspaceId)
      .then((rows) => { if (active) setLists(rows) })
      .catch(() => { if (active) setLists([]) })

    return () => {
      active = false
    }
  }, [showOpsDetail, user?.uid, workspaceId])

  useEffect(() => {
    if (scopedToCompany && user && workspaceId) {
      let active = true
      void user.getIdToken()
        .then((idToken) => fetch(`/api/marketing?companyId=${encodeURIComponent(workspaceId)}`, { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" }))
        .then((response) => response.ok ? response.json() : null)
        .then(async (data: { flow?: { people?: Array<{ id: string; name?: string; company?: string; email?: string }>; emails?: Array<{ id: string; personId?: string; to?: string; subject?: string; body?: string; sent?: boolean }> } } | null) => {
          if (!active || !data?.flow) return
          const seen = new Set<string>()
          const leadContacts: EmailContact[] = []
          for (const person of data.flow.people ?? []) {
            const addr = person.email?.trim().toLowerCase()
            if (!addr || seen.has(addr)) continue
            seen.add(addr)
            leadContacts.push({
              email: addr,
              label: [person.company, person.name].filter(Boolean).join(" · ") || addr,
              name: person.name?.trim() || person.company?.trim() || addr.split("@")[0],
              companyId: workspaceId,
            })
          }
          for (const item of data.flow.emails ?? []) {
            const addr = item.to?.trim().toLowerCase()
            if (!addr || seen.has(addr)) continue
            seen.add(addr)
            leadContacts.push({ email: addr, label: addr, name: addr.split("@")[0], companyId: workspaceId })
          }
          setContacts(leadContacts)

          const importKey = `visualcns-mkt-drafts:${workspaceId}`
          let imported: string[] = []
          try { imported = JSON.parse(localStorage.getItem(importKey) || "[]") as string[] } catch { imported = [] }
          const importedSet = new Set(Array.isArray(imported) ? imported : [])
          const unsent = (data.flow.emails ?? []).filter((item) => !item.sent && !importedSet.has(item.id) && (item.subject || item.body))
          if (unsent.length) {
            const created: EmailDraftRecord[] = []
            for (const item of unsent) {
              const person = (data.flow.people ?? []).find((p) => p.id === item.personId)
              const to = person?.email?.trim() || item.to?.trim() || ""
              const draft: EmailDraftRecord = {
                id: `mkt-${workspaceId}-${item.id}`,
                companyId: workspaceId,
                createdBy: user.uid,
                ...(to ? { to } : {}),
                subject: item.subject || "",
                body: item.body ? plainTextToEditorHtml(item.body) : "",
                messageKind: "transactional",
                brandedEmail: true,
                updatedAt: new Date().toISOString(),
              }
              await saveEmailDraft(draft).catch(() => undefined)
              importedSet.add(item.id)
              created.push(draft)
            }
            try { localStorage.setItem(importKey, JSON.stringify([...importedSet])) } catch { /* ignore */ }
            if (active && created.length) {
              setDrafts((current) => {
                const existingIds = new Set(current.map((d) => d.id))
                return [...created.filter((d) => !existingIds.has(d.id)), ...current]
              })
            }
          }
        })
        .catch(() => { if (active) setContacts([]) })
      return () => { active = false }
    }

    if (!showOpsDetail) {
      setContacts([])
      return
    }

    let active = true
    void getUsers()
      .then((users) => {
        if (!active) return
        const seen = new Set<string>()
        const nextContacts = users
          .filter((contact) => contact.email?.trim())
          .map((contact) => ({
            // Lists store emails lowercased, so match that here or saved
            // members show as unticked when the list is reopened.
            email: contact.email.trim().toLowerCase(),
            label: [contact.company, contact.displayName].filter(Boolean).join(" · ") || contact.email.trim(),
            name:
              contact.displayName?.trim() ||
              contact.company?.trim() ||
              contact.email.trim().split("@")[0],
            companyId: contact.companyId || contact.uid,
          }))
          .filter((contact) => {
            const key = contact.email.toLowerCase()
            if (seen.has(key)) return false
            seen.add(key)
            return true
          })
        setContacts(nextContacts)
      })
      .catch(() => {
        if (active) setContacts([])
      })

    return () => {
      active = false
    }
  }, [scopedToCompany, showOpsDetail, user, workspaceId])

  useEffect(() => {
    const nextContext = readEmailComposeContext(searchParams)
    if (!nextContext) return
    const invoiceButton = nextContext.documentType === "invoice" && nextContext.ctaUrl
      ? emailButtonHtml(nextContext.ctaText || "View invoice", siteUrl(nextContext.ctaUrl))
      : ""
    openCompose({
      email: nextContext.recipientEmail || "",
      name: nextContext.recipientName,
      initialCc: nextContext.cc || "",
      initialSubject: nextContext.subject || "",
      // Messages written for a record are plain text; the editor needs paragraphs and real links.
      // Invoices get their pay button inside the message, where it can be seen and edited.
      initialBody: invoiceButton
        ? withEmailButton(plainTextToEditorHtml(nextContext.body || contextualEmailBody({ ...nextContext, ctaUrl: undefined })), invoiceButton)
        : plainTextToEditorHtml(nextContext.body || contextualEmailBody(nextContext)),
      initialMessageKind: nextContext.messageKind === "marketing" ? "marketing" : "transactional",
      // A message we write for them carries the link in its text or as a button in it, so it gets no button as well.
      context: nextContext.body && !invoiceButton ? nextContext : { ...nextContext, ctaText: undefined, ctaUrl: undefined },
    })
    // The request to compose is used once. Left in the URL, every refresh,
    // Back, or re-read of the URL would open the composer again.
    if (usePathRouting) router.replace(folderHref(tab), { scroll: false })
  }, [router, searchParams, usePathRouting])

  useEffect(() => {
    if (companyScope) {
      setBusinessProfile({
        name: companyScope.name,
        logoUrl: companyScope.logoUrl,
        website: companyScope.website,
        address: companyScope.address,
        phone: companyScope.phone,
      })
      return
    }
    let active = true
    if (scopedToCompany) return
    void getBusinessProfile().then((profile) => {
      if (active) setBusinessProfile(profile)
    })
    return () => {
      active = false
    }
  }, [companyScope, scopedToCompany])

  const visibleListContacts = useMemo(() => {
    const query = listContactQuery.trim().toLowerCase()
    return contacts.filter((contact) => {
      if (listShowSelectedOnly && !listContactEmails.includes(contact.email)) return false
      if (!query) return true
      return `${contact.name} ${contact.email}`.toLowerCase().includes(query)
    })
  }, [contacts, listContactQuery, listShowSelectedOnly, listContactEmails])

  /** Opens the composer with a fresh start; the key makes it begin again rather than reuse the last message. */
  function openCompose(start: ComposeStart = {}) {
    setMessageViewError("")
    setPreview(null)
    setOpenDraftId(start.draft?.id ?? null)
    setCompose(start)
    setComposeKey((key) => key + 1)
  }

  function composeReceivedMessage(message: ReceivedMessage, mode: "reply" | "forward") {
    const originalBody = (message.text || htmlToText(message.html || "")).trim()
    openCompose({
      email: mode === "reply" ? recipientEmail(message.from) : "",
      initialSubject: `${mode === "reply" ? "Re" : "Fwd"}: ${message.subject.replace(/^(re|fwd):\s*/i, "")}`,
      initialBody: plainTextToEditorHtml(originalBody ? `\n\n--- Original message ---\n${originalBody}` : ""),
      threading: mode === "reply" && message.messageId ? {
        threadId: message.threadId || undefined,
        inReplyTo: message.messageId,
        references: Array.from(new Set([...messageIds(message.headers?.references), message.messageId])),
      } : undefined,
    })
  }

  /** Reply follows up with the same recipients; forward starts with no recipient. */
  function composeSentMessage(message: SentMessage, mode: "reply" | "forward") {
    const originalBody = (message.bodyText || htmlToText(message.bodyHtml || "")).trim()
    openCompose({
      email: mode === "reply" ? message.to : "",
      initialSubject: `${mode === "reply" ? "Re" : "Fwd"}: ${message.subject.replace(/^(re|fwd):\s*/i, "")}`,
      initialBody: plainTextToEditorHtml(originalBody ? `\n\n--- Original message ---\n${originalBody}` : ""),
    })
  }

  /** A draft opens at its own address; the effect below opens the composer for it. */
  function loadDraft(draft: EmailDraftRecord) {
    if (!usePathRouting) {
      openCompose({ draft })
      return
    }
    openItem("drafts", draft.id)
  }

  const handledDraftRouteRef = useRef<string | null>(null)
  useEffect(() => {
    if (initialTab !== "drafts") return
    if (!draftRouteId) {
      // Back from an open draft closes it.
      if (handledDraftRouteRef.current) setCompose((current) => (current?.draft ? null : current))
      handledDraftRouteRef.current = null
      return
    }
    if (handledDraftRouteRef.current === draftRouteId) return
    const draft = drafts.find((item) => item.id === draftRouteId)
    if (!draft) return
    handledDraftRouteRef.current = draftRouteId
    openCompose({ draft })
  }, [initialTab, draftRouteId, drafts])

  /** Keeps the lists on this page in step with what the composer did. */
  function handleSent(message: SentMessage) {
    setMessages((current) => [message, ...current])
    if (openDraftId) setDrafts((current) => current.filter((item) => item.id !== openDraftId))
    setOpenDraftId(null)
  }

  function handleDraftSaved(draft: EmailDraftRecord) {
    setOpenDraftId(draft.id)
    setDrafts((current) => [draft, ...current.filter((item) => item.id !== draft.id)])
  }

  function handleDraftTrashed(draft: EmailDraftRecord) {
    const saved = drafts.find((item) => item.id === draft.id)
    setDrafts((current) => current.filter((item) => item.id !== draft.id))
    setTrashedDrafts((current) => [{ ...(saved || draft), trashedAt: draft.trashedAt }, ...current])
    setOpenDraftId(null)
  }
  async function removeDraft(id: string) {
    const draft = drafts.find((item) => item.id === id)
    if (!draft) return
    const trashedAt = new Date().toISOString()
    try {
      await setEmailDraftTrashed(workspaceId, id, trashedAt)
    } catch {
      setSendNotice({ tone: "error", text: "The draft could not be moved to Bin." })
      return
    }
    setDrafts((current) => current.filter((item) => item.id !== id))
    setTrashedDrafts((current) => [{ ...draft, trashedAt }, ...current])
    setSelectedDraftIds((current) => { const next = new Set(current); next.delete(id); return next })
    if (openDraftId === id) { setCompose(null); setOpenDraftId(null) }
  }

  async function deleteReceivedMessage(message: ReceivedMessage) {
    if (!user) return
    if (message.id.startsWith("gmail:")) {
      if (!await changeReceivedGmailMessage(message.id, "trash")) return
      setReceivedMessages((current) => current.filter((item) => item.id !== message.id))
    }
    const trashedAt = new Date().toISOString()
    try {
      await trashReceivedEmail({ message, companyId: workspaceId, createdBy: user.uid, trashedAt })
    } catch {
      setReceivedError("The message could not be moved to Bin.")
      return
    }
    setHiddenReceivedIds((current) => new Set(current).add(message.id))
    setTrashedReceived((current) => [{ receivedId: message.id, companyId: workspaceId, createdBy: user.uid, hiddenAt: trashedAt, trashedAt, message }, ...current.filter((item) => item.receivedId !== message.id)])
    if (selectedReceivedId === message.id) { setSelectedReceivedId(null); setMobileMessageView("list") }
  }

  function toggleDraftSelection(id: string, checked: boolean) {
    setSelectedDraftIds((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function toggleAllDrafts(checked: boolean) {
    setSelectedDraftIds(checked ? new Set(visibleDrafts.map((draft) => draft.id)) : new Set())
  }

  async function deleteSelectedDrafts() {
    const ids = [...selectedDraftIds]
    if (!ids.length) return
    setSelectedDraftIds(new Set())
    await Promise.all(ids.map((id) => removeDraft(id)))
  }

  function toggleReceivedSelection(id: string, checked: boolean) {
    setSelectedReceivedIds((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function toggleAllReceivedSelection(checked: boolean) {
    setSelectedReceivedIds(checked ? new Set(visibleReceivedMessages.map((message) => message.id)) : new Set())
  }

  async function changeReceivedGmailMessage(id: string, action: "read" | "unread" | "archive" | "trash" | "restore") {
    if (!user) return false
    try {
      const idToken = await user.getIdToken()
      const response = await fetch("/api/email/received", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, ...(scopedToCompany ? { companyId: workspaceId } : {}) }),
      })
      const result = await response.json().catch(() => ({})) as { error?: string }
      if (!response.ok) throw new Error(result.error || "Google message could not be updated.")
      if (action === "read" || action === "unread") {
        setReceivedMessages((current) => current.map((message) => message.id === id ? { ...message, unread: action === "unread" } : message))
      }
      return true
    } catch (error) {
      setReceivedError(error instanceof Error ? error.message : "Google message could not be updated.")
      return false
    }
  }

  async function markSelectedReceived(read: boolean) {
    if (selectedReceivedIds.size === 0) return
    await Promise.all([...selectedReceivedIds].filter((id) => id.startsWith("gmail:"))
      .map((id) => changeReceivedGmailMessage(id, read ? "read" : "unread")))
    setReadReceivedIds((current) => {
      const next = new Set(current)
      selectedReceivedIds.forEach((id) => {
        if (read) next.add(id)
        else next.delete(id)
      })
      return next
    })
    setSelectedReceivedIds(new Set())
  }

  async function deleteSelectedReceived() {
    const ids = new Set(selectedReceivedIds)
    if (ids.size === 0) return
    setSelectedReceivedIds(new Set())
    await Promise.all(receivedMessages.filter((message) => ids.has(message.id)).map((message) => deleteReceivedMessage(message)))
  }

  async function archiveSelectedReceived() {
    await archiveReceivedIds([...selectedReceivedIds])
  }

  async function archiveReceivedIds(ids: string[]) {
    if (!user || ids.length === 0) return
    const gmailIds = ids.filter((id) => id.startsWith("gmail:"))
    const localIds = ids.filter((id) => !gmailIds.includes(id))
    const gmailResults = await Promise.all(gmailIds.map((id) => changeReceivedGmailMessage(id, "archive")))
    const archivedIds = [...localIds, ...gmailIds.filter((_, index) => gmailResults[index])]
    if (gmailIds.length > 0) setReceivedMessages((current) => current.filter((message) => !archivedIds.includes(message.id)))
    setHiddenReceivedIds((current) => new Set([...current, ...localIds]))
    setSelectedReceivedIds((current) => {
      const next = new Set(current)
      archivedIds.forEach((id) => next.delete(id))
      return next
    })
    if (selectedReceivedId && archivedIds.includes(selectedReceivedId)) {
      setSelectedReceivedId(null)
      setMobileMessageView("list")
    }
    try {
      await Promise.all(localIds.map((id) => hideReceivedEmail({ receivedId: id, companyId: workspaceId, createdBy: user.uid })))
    } catch {
      setHiddenReceivedIds((current) => {
        const next = new Set(current)
        localIds.forEach((id) => next.delete(id))
        return next
      })
      setReceivedError("Some messages could not be archived.")
    }
  }

  async function deleteSentMessage(message: SentMessage) {
    const trashedAt = new Date().toISOString()
    try {
      await setEmailMessageTrashed(workspaceId, message.id, trashedAt)
    } catch {
      setSendNotice({ tone: "error", text: "The message could not be moved to Bin." })
      return
    }
    setMessages((current) => current.filter((item) => item.id !== message.id))
    setTrashedMessages((current) => [{ ...message, trashedAt }, ...current])
    setSelectedMessageIds((current) => { const next = new Set(current); next.delete(message.id); return next })
    if (selectedSentId === message.id) { setSelectedSentId(null); setMobileMessageView("list"); if (sentRouteId === message.id) closeItem("messages") }
  }

  function toggleMessageSelection(id: string, checked: boolean) {
    setSelectedMessageIds((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function toggleAllMessages(checked: boolean) {
    setSelectedMessageIds(checked ? new Set(visibleMessages.map((message) => message.id)) : new Set())
  }

  async function deleteSelectedMessages() {
    const ids = [...selectedMessageIds]
    if (!ids.length) return
    setSelectedMessageIds(new Set())
    await Promise.all(ids.map((id) => {
      const message = messages.find((item) => item.id === id)
      return message ? deleteSentMessage(message) : Promise.resolve()
    }))
  }

  async function restoreBinItem(item: EmailBinItem) {
    if (item.kind === "draft") {
      const draft = trashedDrafts.find((entry) => entry.id === item.id)
      if (!draft) throw new Error("Draft not found")
      await setEmailDraftTrashed(workspaceId, item.id, null)
      setTrashedDrafts((current) => current.filter((entry) => entry.id !== item.id))
      setDrafts((current) => [{ ...draft, trashedAt: null }, ...current])
    } else if (item.kind === "sent") {
      const message = trashedMessages.find((entry) => entry.id === item.id)
      if (!message) throw new Error("Message not found")
      await setEmailMessageTrashed(workspaceId, item.id, null)
      setTrashedMessages((current) => current.filter((entry) => entry.id !== item.id))
      setMessages((current) => [{ ...message, trashedAt: null }, ...current])
    } else {
      if (item.id.startsWith("gmail:") && !await changeReceivedGmailMessage(item.id, "restore")) return
      await restoreReceivedEmail(workspaceId, item.id)
      setTrashedReceived((current) => current.filter((entry) => entry.receivedId !== item.id))
      setHiddenReceivedIds((current) => { const next = new Set(current); next.delete(item.id); return next })
      if (item.id.startsWith("gmail:")) await loadReceivedMessages()
    }
  }

  async function permanentlyDeleteBinItems(items: EmailBinItem[]) {
    for (const item of items) {
      if (item.kind === "draft") {
        await deleteEmailDraft(workspaceId, item.id)
        setTrashedDrafts((current) => current.filter((entry) => entry.id !== item.id))
      } else if (item.kind === "sent") {
        await deleteEmailMessage(workspaceId, item.id)
        setTrashedMessages((current) => current.filter((entry) => entry.id !== item.id))
      } else {
        await permanentlyHideReceivedEmail(workspaceId, item.id)
        setTrashedReceived((current) => current.filter((entry) => entry.receivedId !== item.id))
      }
    }
  }

  // Sent emails store only their metadata; the full body is fetched from the
  // mail provider the first time one is previewed, then cached on the record.
  async function hydrateMessageBody(message: SentMessage) {
    if (message.bodyHtml || message.bodyText || !user) return
    if (hydratingRef.current.has(message.id)) return
    hydratingRef.current.add(message.id)
    setLoadingMessageId(message.id)
    setMessageViewError("")
    try {
      const idToken = await user.getIdToken()
      const query = new URLSearchParams({ id: message.providerId, ...(scopedToCompany ? { companyId: workspaceId } : {}) })
      const response = await fetch(`${scopedToCompany ? "/api/company-email/send" : "/api/email/send"}?${query}`, {
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      })
      const result = (await response.json()) as {
        error?: string
        to?: string[]
        from?: string | null
        replyTo?: string | null
        subject?: string
        createdAt?: string | null
        html?: string | null
        text?: string | null
      }
      if (!response.ok) throw new Error(result.error || "The sent email could not be loaded.")

      const hydratedMessage: SentMessage = {
        ...message,
        to: result.to?.join(", ") || message.to,
        from: result.from || message.from,
        replyTo: result.replyTo || message.replyTo,
        subject: result.subject || message.subject,
        createdAt: result.createdAt || message.createdAt,
        bodyHtml: result.html || undefined,
        bodyText: result.text || undefined,
      }
      setMessages((current) => current.map((item) => item.id === message.id ? hydratedMessage : item))
      setTrashedMessages((current) => current.map((item) => item.id === message.id ? hydratedMessage : item))
      try {
        await saveEmailMessage({
          ...hydratedMessage,
          companyId: workspaceId,
          createdBy: user.uid,
        })
      } catch {
        // The Resend copy can still be viewed even if refreshing the database record fails.
      }
    } catch (error) {
      setMessageViewError(error instanceof Error ? error.message : "The sent email could not be loaded.")
    } finally {
      setLoadingMessageId(null)
      hydratingRef.current.delete(message.id)
    }
  }

  // A scheduled send that has passed its time is checked against the mail
  // provider to confirm it actually went out, then relabelled here.
  async function reconcileScheduled(message: SentMessage) {
    if (message.status !== "scheduled" || !user) return
    if (reconciledRef.current.has(message.id)) return
    reconciledRef.current.add(message.id)
    // The scheduled time has passed, so the provider has released it. Confirm
    // the real delivery status, then default to "sent" if it can't be read.
    let nextStatus: EmailMessageRecord["status"] = "sent"
    try {
      const idToken = await user.getIdToken()
      const query = new URLSearchParams({ id: message.providerId, ...(scopedToCompany ? { companyId: workspaceId } : {}) })
      const response = await fetch(`${scopedToCompany ? "/api/company-email/send" : "/api/email/send"}?${query}`, {
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
      })
      const result = (await response.json()) as { lastEvent?: string | null }
      if (response.ok) {
        const event = (result.lastEvent || "").toLowerCase()
        if (event === "scheduled") { reconciledRef.current.delete(message.id); return }
        if (["bounced", "complained", "canceled", "cancelled", "failed"].includes(event)) nextStatus = "failed"
      }
    } catch {
      // Fall back to "sent"—a past-due scheduled email has already been released.
    }
    setMessages((current) => current.map((item) => item.id === message.id ? { ...item, status: nextStatus } : item))
    void updateEmailMessageStatus(workspaceId, message.id, nextStatus === "failed" ? "failed" : "sent").catch(() => undefined)
  }

  /** Opening a sent message gives it its own address; the effect above shows it. */
  function openSentMessage(message: SentMessage) {
    if (!usePathRouting) {
      showSentMessage(message)
      return
    }
    openItem("messages", message.id)
  }

  // Show a sent message in the reading pane (and pull its body in if missing).
  function showSentMessage(message: SentMessage) {
    setMessageViewError("")
    setSelectedSentId(message.id)
    setMobileMessageView("reader")
    void hydrateMessageBody(message)
    if (isScheduledPastDue(message)) void reconcileScheduled(message)
  }

  function resetTemplateEditor() {
    setEditingTemplateId(null)
    setTemplateName("")
    setTemplateSubject("")
    setTemplateBody("")
    setTemplateNotice(null)
  }

  function editTemplate(template: EmailTemplate) {
    setEditingTemplateId(template.id)
    setTemplateName(template.name)
    setTemplateSubject(template.subject)
    setTemplateBody(withMessageImage(template.body, template.imageUrl, template.imageAlt))
    setTemplateNotice(null)
  }

  function openNewTemplate() {
    if (!usePathRouting) {
      resetTemplateEditor()
      setMobileTemplateView("editor")
      return
    }
    openItem("templates", "new")
  }

  function openTemplate(template: EmailTemplate) {
    if (!usePathRouting) {
      editTemplate(template)
      setMobileTemplateView("editor")
      return
    }
    openItem("templates", template.id)
  }

  /** Sends the template as it stands, unsaved edits included, to one address. Returns an error message or null. */
  async function sendTemplateTest(to: string): Promise<string | null> {
    if (!user) return "Sign in again to send a test."
    const subject = templateSubject.trim()
    if (!subject) return "Add a subject first."
    const html = withMessageImage(templateBody)
    try {
      const idToken = await user.getIdToken()
      const response = await fetch(scopedToCompany ? "/api/company-email/send" : "/api/email/send", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ to: [to], type: "transactional", subject, text: htmlToText(html).trim(), html, branded: true, brand: businessProfile, ...(scopedToCompany ? { companyId: workspaceId } : {}) }),
      })
      const result = (await response.json().catch(() => ({}))) as { id?: string; error?: string }
      return response.ok && result.id ? null : result.error || "The test email could not be sent."
    } catch {
      return "The test email could not be sent. Check your connection and try again."
    }
  }

  function closeTemplate() {
    if (!usePathRouting) {
      setMobileTemplateView("list")
      return
    }
    closeItem("templates")
  }

  // The address names the template being edited ("new" for a blank one); it's opened once templates have loaded.
  const handledTemplateRouteRef = useRef<string | null>(null)
  useEffect(() => {
    if (initialTab !== "templates") return
    if (!templateRouteId) {
      handledTemplateRouteRef.current = null
      setMobileTemplateView("list")
      return
    }
    if (handledTemplateRouteRef.current === templateRouteId) return
    if (templateRouteId === "new") {
      resetTemplateEditor()
    } else {
      const template = templates.find((item) => item.id === templateRouteId)
      if (!template) return
      editTemplate(template)
    }
    handledTemplateRouteRef.current = templateRouteId
    setMobileTemplateView("editor")
  }, [initialTab, templateRouteId, templates])

  function useEditingTemplate() {
    if (!editingTemplateId || !templates.some((template) => template.id === editingTemplateId)) return
    useTemplateInComposer(editingTemplateId)
  }

  function useTemplateInComposer(templateId: string) {
    if (!templates.some((template) => template.id === templateId)) return
    openCompose({ templateId })
  }


  async function saveTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = templateName.trim()
    const savedSubject = templateSubject.trim()
    const savedBody = templateBody.trim()
    const embeddedImage = firstImageAttributes(savedBody)

    if (!name || !savedSubject || !savedBody) {
      setTemplateNotice({ tone: "error", text: "Add a name, subject, and message before saving." })
      return
    }

    if (!user?.uid) {
      setTemplateNotice({ tone: "error", text: "Sign in before saving a template." })
      return
    }

    const now = new Date().toISOString()
    const existingTemplate = editingTemplateId ? templates.find((template) => template.id === editingTemplateId) : undefined
    const companyId = workspaceId
    const templateId = existingTemplate?.templateId || (existingTemplate ? existingTemplate.id : makeId())
    const nextTemplate: EmailTemplate = {
      ...(existingTemplate || {}),
      id: existingTemplate?.id || `${companyId}__${templateId}`,
      templateId,
      companyId,
      createdBy: existingTemplate?.createdBy || user.uid,
      name,
      subject: savedSubject,
      body: savedBody,
      imageUrl: embeddedImage?.src,
      imageAlt: embeddedImage?.alt || undefined,
      updatedAt: now,
    }

    try {
      await saveEmailTemplate(nextTemplate as EmailTemplate & { companyId: string; createdBy: string })
      setTemplates((current) => editingTemplateId
        ? current.map((template) => template.id === editingTemplateId ? nextTemplate : template)
        : [nextTemplate, ...current])
      setEditingTemplateId(nextTemplate.id)
      if (!editingTemplateId) {
        handledTemplateRouteRef.current = nextTemplate.id
        if (usePathRouting) router.replace(itemHref("templates", nextTemplate.id), { scroll: false })
      }
      setTemplateNotice({ tone: "success", text: editingTemplateId ? "Template updated." : "Template saved." })
    } catch (error) {
      console.error("Error saving email template:", error)
      setTemplateNotice({ tone: "error", text: "The template could not be saved. Try again." })
    }
  }

  async function deleteTemplate(templateId: string) {
    try {
      await deleteEmailTemplate(workspaceId, templateId)
      setTemplates((current) => current.filter((template) => template.id !== templateId))
      setSelectedTemplateIds((current) => { const next = new Set(current); next.delete(templateId); return next })
      // Deleting the template that's open leaves nothing to edit, so go back to the list.
      if (editingTemplateId === templateId) {
        resetTemplateEditor()
        setMobileTemplateView("list")
        closeTemplate()
      }
    } catch {
      setTemplateNotice({ tone: "error", text: "The template could not be deleted. Try again." })
    }
  }

  function toggleTemplateSelection(id: string, checked: boolean) {
    setSelectedTemplateIds((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function toggleAllTemplates(checked: boolean) {
    setSelectedTemplateIds(checked ? new Set(visibleTemplates.map((template) => template.id)) : new Set())
  }

  /** Runs the delete the person confirmed in the dialog. */
  async function confirmPendingDelete() {
    if (!pendingDelete || confirmingDelete) return
    setConfirmingDelete(true)
    try {
      if (pendingDelete.kind === "template") {
        setSelectedTemplateIds((current) => { const next = new Set(current); pendingDelete.ids.forEach((id) => next.delete(id)); return next })
        await Promise.all(pendingDelete.ids.map((id) => deleteTemplate(id)))
      } else {
        await Promise.all(pendingDelete.ids.map((id) => deleteList(id)))
      }
      setPendingDelete(null)
    } finally {
      setConfirmingDelete(false)
    }
  }

  function resetListEditor() {
    setListPickerOpen(false)
    setEditingListId(null)
    setListName("")
    setListContactEmails([])
    setListNotice(null)
    setListContactQuery("")
    setListShowSelectedOnly(false)
  }

  function editList(list: ContactList) {
    setEditingListId(list.id)
    setListName(list.name)
    setListContactEmails(list.contactEmails.map((email) => email.trim().toLowerCase()))
    setListNotice(null)
    setListContactQuery("")
    // Open the picker with every contact visible and this list's members checked.
    setListShowSelectedOnly(false)
    setListPickerOpen(true)
  }

  async function saveList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = listName.trim()
    if (!name) {
      setListNotice({ tone: "error", text: "Add a name for this list." })
      return
    }

    const now = new Date().toISOString()
    const list: ContactList = {
      id: editingListId || makeId(),
      name,
      contactEmails: Array.from(new Set(listContactEmails.map((email) => email.trim().toLowerCase()).filter(Boolean))),
      updatedAt: now,
    }

    if (editingListId) {
      const existingList = lists.find((item) => item.id === editingListId)
      const updatedList: ContactList = {
        ...list,
        id: editingListId,
        companyId: existingList?.companyId,
        createdBy: existingList?.createdBy,
      }
      setLists((current) => current.map((item) => item.id === editingListId ? updatedList : item))
      try {
        await saveEmailList({
          ...updatedList,
          companyId: workspaceId,
          createdBy: existingList?.createdBy || user?.uid || "",
        })
      } catch {
        setListNotice({ tone: "error", text: "The list could not be saved." })
        return
      }
      setListNotice({ tone: "success", text: "List updated." })
      return
    }

    setLists((current) => [list, ...current])
    try {
      await saveEmailList({ ...list, companyId: workspaceId, createdBy: user?.uid || "" })
    } catch {
      setLists((current) => current.filter((item) => item.id !== list.id))
      setListNotice({ tone: "error", text: "The list could not be saved." })
      return
    }
    setEditingListId(list.id)
    setListNotice({ tone: "success", text: "List created." })
  }

  /** Saves emails typed on the admin list page as contacts, so they can be emailed. Returns false when any could not be saved. */
  async function createContacts(emails: string[]) {
    if (!showOpsDetail) return false
    const known = new Set(contacts.map((contact) => contact.email))
    const results = await Promise.allSettled(emails.filter((email) => !known.has(email)).map(async (email): Promise<EmailContact> => {
      const uid = crypto.randomUUID()
      await createUser(uid, { email, displayName: "", company: "", companyId: "", photoURL: "", role: "client" })
      return { email, label: email, name: email.split("@")[0], companyId: uid }
    }))
    const created = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : [])
    if (created.length) setContacts((current) => [...created, ...current])
    return created.length === results.length
  }

  /** Saves a change made on the admin list page straight away. Returns false when it could not be saved. */
  async function updateList(list: ContactList, changes: Partial<Pick<ContactList, "name" | "contactEmails">>) {
    const updated: ContactList = { ...list, ...changes, updatedAt: new Date().toISOString() }
    setLists((current) => current.map((item) => item.id === list.id ? updated : item))
    try {
      await saveEmailList({ ...updated, companyId: workspaceId, createdBy: list.createdBy || user?.uid || "" })
      return true
    } catch {
      // Show what is really stored, since later changes may have saved.
      const stored = await getEmailLists(workspaceId).catch(() => null)
      setLists((current) => stored ?? current.map((item) => item.id === list.id ? list : item))
      return false
    }
  }

  async function deleteList(listId: string) {
    setLists((current) => current.filter((list) => list.id !== listId))
    try {
      await deleteEmailList(workspaceId, listId)
      if (editingListId === listId) resetListEditor()
    } catch {
      setListNotice({ tone: "error", text: "The list could not be deleted." })
    }
  }

  // Admin opens a saved list on its own page; companies keep the picker.
  const openList = !companyScope && tab === "lists" && listPickerOpen ? lists.find((list) => list.id === editingListId) ?? null : null
  const mobileReaderOpen = mobileMessageView === "reader" && (((tab === "inbox" || tab === "updates") && Boolean(selectedReceived)) || (tab === "messages" && Boolean(selectedSent)))
  const searchPlaceholder = tab === "inbox" ? "Search inbox" : tab === "updates" ? "Search updates" : tab === "drafts" ? "Search drafts" : tab === "messages" ? "Search sent" : tab === "bin" ? "Search bin" : tab === "templates" ? "Search templates" : "Search lists"
  const activeReceivedSort = receivedFilterBar.sorts.find((option) => option.value === receivedFilterBar.sortKey)
  const receivedSortDirectionLabel = receivedFilterBar.direction === "asc" ? activeReceivedSort?.ascLabel ?? "Ascending" : activeReceivedSort?.descLabel ?? "Descending"
  const receivedSortControl = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Sort by ${activeReceivedSort?.label ?? "received date"}, ${receivedSortDirectionLabel}`} title="Sort messages">
          <ArrowDownUp className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={receivedFilterBar.sortKey} onValueChange={receivedFilterBar.onSortKeyChange}>
          {receivedFilterBar.sorts.map((option) => <DropdownMenuRadioItem key={option.value} value={option.value}>{option.label}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={receivedFilterBar.direction} onValueChange={(value) => receivedFilterBar.onDirectionChange(value as "asc" | "desc")}>
          <DropdownMenuRadioItem value="asc">{activeReceivedSort?.ascLabel ?? "Ascending"}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="desc">{activeReceivedSort?.descLabel ?? "Descending"}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  // Admins only: downloads a list's contacts as Name, Email rows.
  const exportList = showOpsDetail ? (list: Pick<ContactList, "name" | "contactEmails">) => {
    const csvCell = (value: string) => {
      const safe = /^[\s]*[=+@\-\t\r]/.test(value) ? "'" + value : value
      return `"${safe.replace(/"/g, '""')}"`
    }
    const byEmail = new Map(contacts.map(contact => [contact.email.trim().toLowerCase(), contact.name]))
    const rows = [["Name", "Email"], ...list.contactEmails.map(email => [byEmail.get(email.trim().toLowerCase()) || "", email])]
    const csv = "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `${list.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").trim() || "email-list"}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } : undefined

  // The lists of emails only: not while reading or writing one, or among templates and lists.
  const floatingCompose = ["inbox", "updates", "drafts", "messages", "bin"].includes(tab) && !receivedRouteId && !mobileReaderOpen && !compose

  const newTemplateInBreadcrumb = tab === "templates" && !templateRouteId && mobileTemplateView === "list"
  // What's open inside the folder, for the end of the admin breadcrumb.
  const folderLabel = EMAIL_FOLDERS.find((folder) => folder.key === tab)?.label ?? (tab === "updates" ? "Updates" : "Lists")
  const openTitle = selectedReceived && (tab === "inbox" || tab === "updates") ? selectedReceived.subject || "(No subject)"
    : selectedSent && tab === "messages" ? selectedSent.subject || "(No subject)"
      : templateRouteId && tab === "templates" ? templateName || "New template"
        : selectedLabelId && tab === "inbox" ? labels.find((label) => label.id === selectedLabelId)?.name : undefined

  return (
    <>
    {showOpsDetail && !adminLists && (
      <div className={cn("mx-auto w-full max-w-6xl shrink-0 px-4 pt-4 sm:px-6", receivedRouteId && "max-w-none pb-3", mobileReaderOpen && "max-md:hidden")}>
        <AdminBreadcrumb parent={openTitle ? { label: folderLabel, href: folderHref(tab) } : "Email"} title={openTitle ?? folderLabel} action={newTemplateInBreadcrumb && <AdminCreateButton label="New template" onClick={openNewTemplate} />} />
      </div>
    )}
    {adminLists && (
      <div className="mx-auto w-full max-w-6xl shrink-0 px-4 pt-4 sm:px-6">
        <CrmTabs action={!listPickerOpen && (
          <AdminCreateButton label="New list" onClick={() => { resetListEditor(); setListPickerOpen(true) }} />
        )} />
      </div>
    )}
    <main className={cn(
      "mx-auto flex min-h-0 w-full min-w-0 max-w-6xl flex-1 flex-col overflow-visible pt-3 pb-5 sm:px-6 sm:pt-4 sm:pb-6 lg:flex-row lg:gap-6 lg:overflow-hidden",
      // The company shell pads its pages on phones; the admin shell leaves that to each page.
      companyScope ? "px-0" : "px-4",
      receivedRouteId && (tab === "inbox" || tab === "updates") && "max-w-none px-0 pt-0 pb-0 sm:px-0 sm:pt-0 sm:pb-0 lg:gap-0",
      mobileReaderOpen && "max-sm:px-0 max-sm:pt-0 max-sm:pb-0",
    )}>
      {foldersInMenu && titleActions && createPortal(<Button type="button" data-primary className={cn(floatingCompose && "max-md:hidden")} onClick={() => openCompose()}><Plus aria-hidden="true" />Compose</Button>, titleActions)}
      <nav className={cn("dashboard-sidebar hidden shrink-0 text-foreground lg:w-52 lg:flex-col", !inSidebar && !foldersInMenu && !adminLists && "lg:flex")} aria-label="Email folders">
        {!receivedRouteId && !selectedReceived && <Button type="button" size="lg" className="mb-3 w-fit justify-start gap-2 rounded-full px-4 shadow-none" onClick={() => openCompose()}>
          <Plus aria-hidden="true" />Compose
        </Button>}
        <SidebarMenu className="gap-0.5">
          {EMAIL_FOLDERS.map((folder) => (
            <SidebarMenuItem key={folder.key}>
              <SidebarMenuButton
                type="button"
                isActive={tab === folder.key}
                onClick={() => openFolder(folder.key)}
                className="h-9 gap-2 px-2 [&>svg]:size-[18px]"
                aria-current={tab === folder.key ? "page" : undefined}
              >
                <folder.icon className="h-4 w-4" aria-hidden="true" />
                <span className="sidebar-nav-label min-w-0 flex-1 truncate">{folder.label}</span>
                <span className="shrink-0 surface-caption tabular-nums opacity-70">{folder.count()}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </nav>

      <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col">
        {tab === "inbox" && !receivedRouteId && !mobileReaderOpen && canConnectGmail && companyScope && (
          <div className="mb-4 shrink-0">
            <PluginSetupCard plugin="gmail" onClick={gmailConnection.connect} busy={gmailConnection.connecting} />
          </div>
        )}
        {/* Mobile search is hidden while reading a message. */}
        {!mobileReaderOpen && !openList && (
          <div className="sm:hidden">
            <MobileSearchBar
              {...activeFilterBar}
              create={foldersInMenu && !floatingCompose && (
                <Button type="button" size="icon" className="size-11" aria-label="Compose" onClick={() => openCompose()}>
                  <Plus className="size-5" aria-hidden="true" />
                </Button>
              )}
              placeholder={tab === "inbox" ? "Search emails" : tab === "updates" ? "Search updates" : tab === "drafts" ? "Search drafts" : tab === "messages" ? "Search sent" : tab === "bin" ? "Search bin" : tab === "templates" ? "Search templates" : "Search lists"}
              className="mt-1 mb-4"
            />
          </div>
        )}
        <FilterBar
          {...activeFilterBar}
          sorts={tab === "inbox" || tab === "updates" ? [] : activeFilterBar.sorts}
          mobileVariant="drawer"
          mobileSearch={false}
          className={cn("mb-2 max-sm:hidden", (receivedRouteId || openList || (tab === "templates" && mobileTemplateView === "editor")) && "hidden")}
          placeholder={searchPlaceholder}
          searchClassName={tab === "messages" || tab === "inbox" || tab === "updates" || tab === "bin" ? "sm:max-w-[16rem]" : undefined}
          actions={
            <>
            {!showOpsDetail && tab === "templates" && mobileTemplateView === "list" && (
              <Button type="button" size="sm" className="hidden lg:inline-flex" onClick={openNewTemplate}>
                <Plus className="size-4" aria-hidden="true" />New template
              </Button>
            )}
            <div className={adminLists ? "hidden" : "lg:hidden"}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="bg-transparent px-3 text-foreground hover:bg-transparent" aria-label="Create email item" title="Create email item">
                    <Plus className="size-4" aria-hidden="true" />
                    <ChevronDown className="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => openCompose()}><Mail aria-hidden="true" />Compose email</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => { openNewTemplate() }}><FileText aria-hidden="true" />New template</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => { openFolder("lists"); resetListEditor(); setListPickerOpen(true) }}><List aria-hidden="true" />New list</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            </>
          }
        />
        {(tab === "inbox" || tab === "updates" || tab === "drafts" || tab === "messages") && (
          <EmailMessageSurfaces
            tab={tab}
            receivedMessages={activeReceivedMessages}
            visibleReceivedMessages={visibleReceivedMessages}
            receivedLoading={receivedLoading}
            receivedError={receivedError}
            receivedReconnectRequired={receivedReconnectRequired}
            connectGmailHref={companyScope?.pluginsHref}
            onRetryReceived={() => void loadReceivedMessages()}
            selectedReceived={selectedReceived}
            selectedReceivedId={selectedReceivedId}
            loadingReceivedId={loadingReceivedId}
            onOpenReceived={(message) => { previewReceivedMessageById(message); if (usePathRouting) { openedFromListRef.current = true; router.push(messageHref(message)) } }}
            onClearReceived={() => { setSelectedReceivedId(null); setMobileMessageView("list"); closeItem(tab) }}
            onDeleteReceived={(message) => void deleteReceivedMessage(message)}
            onDownloadReceivedAttachment={(message, file) => void downloadReceivedAttachment(message, file)}
            downloadingAttachmentId={downloadingAttachmentId}
            onReplyReceived={(message) => composeReceivedMessage(message, "reply")}
            onForwardReceived={(message) => composeReceivedMessage(message, "forward")}
            selectedReceivedIds={[...selectedReceivedIds]}
            readReceivedIds={[...displayedReadIds]}
            onToggleAllReceived={toggleAllReceivedSelection}
            onToggleReceived={toggleReceivedSelection}
            onArchiveReceived={() => void archiveSelectedReceived()}
            onDeleteSelectedReceived={() => void deleteSelectedReceived()}
            onArchiveReceivedMessage={(message) => void archiveReceivedIds([message.id])}
            onMarkReceivedRead={() => markSelectedReceived(true)}
            onMarkReceivedUnread={() => markSelectedReceived(false)}
            receivedSortControl={receivedSortControl}
            onToggleReceivedRead={(message) => {
              if (message.id.startsWith("gmail:")) {
                void changeReceivedGmailMessage(message.id, message.unread ? "read" : "unread")
                return
              }
              setReadReceivedIds((current) => {
                const next = new Set(current)
                if (next.has(message.id)) next.delete(message.id)
                else next.add(message.id)
                return next
              })
            }}
            drafts={drafts}
            visibleDrafts={visibleDrafts}
            selectedDraftIds={[...selectedDraftIds]}
            onToggleAllDrafts={toggleAllDrafts}
            onToggleDraft={toggleDraftSelection}
            onDeleteSelectedDrafts={() => void deleteSelectedDrafts()}
            editingDraftId={openDraftId}
            onLoadDraft={loadDraft}
            onRemoveDraft={removeDraft}
            messages={messages}
            visibleMessages={visibleMessages}
            selectedMessageIds={[...selectedMessageIds]}
            onToggleAllMessages={toggleAllMessages}
            onToggleMessage={toggleMessageSelection}
            onDeleteSelectedMessages={() => void deleteSelectedMessages()}
            selectedSent={selectedSent}
            selectedSentId={selectedSentId}
            onOpenSent={openSentMessage}
            onClearSent={() => { setSelectedSentId(null); setMobileMessageView("list"); closeItem("messages") }}
            onDeleteSent={(message) => void deleteSentMessage(message)}
            onReplySent={(message) => composeSentMessage(message, "reply")}
            onForwardSent={(message) => composeSentMessage(message, "forward")}
            mobileMessageView={mobileMessageView}
            setMobileMessageView={setMobileMessageView}
            loadingMessageId={loadingMessageId}
            messageViewError={messageViewError}
            onRetrySent={(message) => void hydrateMessageBody(message)}
            receivedMessagePreview={receivedMessagePreview}
            sentMessagePreview={sentMessagePreview}
            contactInitials={contactInitials}
            contactAvatarTone={contactAvatarTone}
            resolveName={resolveName}
            formatMessageDate={formatMessageDate}
            formatListDate={formatListDate}
            cleanSenderDisplay={cleanSenderDisplay}
            isScheduledPastDue={isScheduledPastDue}
            detailOnly={Boolean(receivedRouteId)}
          />
        )}

        {tab === "bin" && (
          <EmailBin
            items={binItems}
            visibleItems={visibleBinItems}
            onRestore={restoreBinItem}
            onPermanentDelete={permanentlyDeleteBinItems}
            onOpen={(item) => {
              if (item.kind === "received") {
                const message = receivedMessages.find((entry) => entry.id === item.id) || trashedReceived.find((entry) => entry.receivedId === item.id)?.message
                if (message) void hydrateReceivedMessage(message)
              } else if (item.kind === "sent") {
                const message = trashedMessages.find((entry) => entry.id === item.id)
                if (message) void hydrateMessageBody(message)
              }
            }}
            loadingKey={loadingReceivedId ? `received:${loadingReceivedId}` : loadingMessageId ? `sent:${loadingMessageId}` : null}
            contactInitials={contactInitials}
            contactAvatarTone={contactAvatarTone}
            formatListDate={formatListDate}
            formatMessageDate={formatMessageDate}
          />
        )}

        {tab === "lists" && (
          openList ? (
            <EmailListDetail
              key={openList.id}
              list={openList}
              contacts={contacts}
              onBack={resetListEditor}
              onUpdate={(changes) => updateList(openList, changes)}
              onCreateContacts={createContacts}
              onExport={exportList ? () => exportList(openList) : undefined}
              resolveName={resolveName}
              contactInitials={contactInitials}
              contactAvatarTone={contactAvatarTone}
            />
          ) : listPickerOpen ? (
            <EmailListPicker
              open={listPickerOpen}
              onClose={() => setListPickerOpen(false)}
              listName={listName}
              setListName={setListName}
              listContactQuery={listContactQuery}
              setListContactQuery={setListContactQuery}
              listShowSelectedOnly={listShowSelectedOnly}
              setListShowSelectedOnly={setListShowSelectedOnly}
              listContactEmails={listContactEmails}
              setListContactEmails={setListContactEmails}
              contacts={contacts}
              visibleListContacts={visibleListContacts}
              saveList={saveList}
              listNotice={listNotice}
              editingListId={editingListId}
              onExport={exportList && editingListId ? () => exportList({ name: listName, contactEmails: listContactEmails }) : undefined}
            />
          ) : (
            <EmailLists
              visibleLists={visibleLists}
              editingListId={editingListId}
              editList={editList}
              deleteList={(id) => setPendingDelete({ kind: "list", ids: [id] })}
              exportList={exportList}
              contactInitials={contactInitials}
              contactAvatarTone={contactAvatarTone}
            />
          )
        )}

        {tab === "templates" && (
          <EmailTemplates
            templates={templates}
            visibleTemplates={visibleTemplates}
            selectedTemplateIds={[...selectedTemplateIds]}
            onToggleAllTemplates={toggleAllTemplates}
            onToggleTemplate={toggleTemplateSelection}
            onDeleteSelectedTemplates={() => { if (selectedTemplateIds.size) setPendingDelete({ kind: "template", ids: [...selectedTemplateIds] }) }}
            editingTemplateId={editingTemplateId}
            templateName={templateName}
            setTemplateName={setTemplateName}
            templateSubject={templateSubject}
            setTemplateSubject={setTemplateSubject}
            templateBody={templateBody}
            setTemplateBody={setTemplateBody}
            templateNotice={templateNotice}
            saveTemplate={saveTemplate}
            useEditingTemplate={useEditingTemplate}
            templatePreviewHtml={() => composedEmailPreview({ company: scopedToCompany, subject: templateSubject, body: withMessageImage(templateBody), branded: true, brand: businessProfile })}
            sendTemplateTest={sendTemplateTest}
            testEmailSuggestion={user?.email || ""}
            openTemplate={openTemplate}
            closeTemplate={closeTemplate}
            mobileTemplateView={mobileTemplateView}
            isAdmin={showOpsDetail}
            resetTemplateEditor={resetTemplateEditor}
            deleteTemplate={(id) => setPendingDelete({ kind: "template", ids: [id] })}
            contactInitials={contactInitials}
            contactAvatarTone={contactAvatarTone}
            formatListDate={formatListDate}
          />
        )}

      </div>

      {compose && (
        <QuickEmailComposer
          key={composeKey}
          open
          onOpenChange={(open) => {
            if (open) return
            const wasDraftPage = Boolean(compose?.draft) && Boolean(draftRouteId)
            setCompose(null)
            if (wasDraftPage) closeItem("drafts")
          }}
          {...compose}
          onSent={handleSent}
          onDraftSaved={handleDraftSaved}
          onDraftTrashed={handleDraftTrashed}
          companyScope={companyScope}
        />
      )}

      {/* On phones, above Gaia's button in the bottom bar. */}
      {floatingCompose && (
        <button
          type="button"
          onClick={() => openCompose()}
          aria-label="Compose"
          className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-button text-button-foreground shadow-lg outline-none transition-colors hover:bg-button/90 focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <Pencil className="size-6" aria-hidden="true" />
        </button>
      )}

      {/* Page notices, such as a draft that could not be moved to Bin */}
      {!compose && sendNotice && (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 sm:left-6 sm:translate-x-0 md:bottom-4">
          <div className={cn(
            "flex items-center gap-2 rounded-lg px-4 py-2.5 shadow-lg",
            sendNotice.tone === "success" ? "bg-neutral-800 text-white dark:bg-neutral-900" : "bg-destructive text-destructive-foreground",
          )}>
            {sendNotice.tone === "success" ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> : <X className="size-4 shrink-0" aria-hidden="true" />}
            <span>{sendNotice.text}</span>
          </div>
        </div>
      )}

      {previewTemplate && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview: ${previewTemplate.name}`}
          onClick={() => setPreview(null)}
        >
          <div className="flex shrink-0 items-center gap-3 px-4 py-3 text-white sm:px-6" onClick={(event) => event.stopPropagation()}>
            <div className="min-w-0 flex-1">
              <p className="truncate">{previewTemplate.name}</p>
              <p className="truncate surface-caption text-white/70">{previewTemplate.subject} · {previewIndex + 1} of {previewList.length}</p>
            </div>
            <button type="button" onClick={() => setPreview(null)} aria-label="Close preview" className="flex size-9 items-center justify-center rounded-full text-white/80 outline-none transition-colors hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center gap-2 px-2 pb-6 sm:gap-4 sm:px-6" onClick={(event) => event.stopPropagation()}>
            <button type="button" onClick={showPrevPreview} disabled={!hasPrevPreview} aria-label="Previous" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/60 disabled:pointer-events-none disabled:opacity-30">
              <ChevronLeft className="size-6" aria-hidden="true" />
            </button>
            <div ref={previewStageRef} className="flex h-full min-w-0 flex-1 items-center justify-center overflow-hidden">
              <div
                className="relative overflow-hidden rounded-xl bg-white shadow-2xl"
                style={{ width: PREVIEW_WIDTH * previewScale, height: (previewHeight ?? 0) * previewScale }}
              >
                <iframe
                  key={preview}
                  title={`Template preview: ${previewTemplate.name}`}
                  sandbox="allow-same-origin"
                  scrolling="no"
                  srcDoc={templatePreview(previewTemplate, businessProfile, scopedToCompany)}
                  onLoad={(event) => {
                    openEmailLinksInNewTab(event.currentTarget)
                    const doc = event.currentTarget.contentDocument
                    if (doc?.body) setPreviewHeight(doc.body.scrollHeight)
                  }}
                  style={{
                    width: PREVIEW_WIDTH,
                    height: previewHeight ?? "100%",
                    transform: `scale(${previewScale})`,
                    transformOrigin: "top left",
                  }}
                  className="absolute left-0 top-0 border-0 bg-white"
                />
              </div>
            </div>
            <button type="button" onClick={showNextPreview} disabled={!hasNextPreview} aria-label="Next" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/60 disabled:pointer-events-none disabled:opacity-30">
              <ChevronRight className="size-6" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => { if (!open && !confirmingDelete) setPendingDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.kind === "list"
                ? `Delete ${lists.find((list) => list.id === pendingDelete.ids[0])?.name || "this list"}?`
                : pendingDelete && pendingDelete.ids.length > 1
                  ? `Delete ${pendingDelete.ids.length} templates?`
                  : `Delete ${templates.find((template) => template.id === pendingDelete?.ids[0])?.name || "this template"}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.kind === "list"
                ? "The list is removed for everyone on your team. The contacts in it stay saved. This cannot be undone."
                : "Deleted templates can't be used to send email any more. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={confirmingDelete}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={confirmingDelete}
              onClick={(event) => { event.preventDefault(); void confirmPendingDelete() }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {confirmingDelete ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
    </>
  )
}
