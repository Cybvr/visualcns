"use client"

import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { BadgeDollarSign, CalendarClock, File as FileIcon, FileText, Image as ImageIcon, Mail, MessageCircle, Share2, type LucideIcon } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent, type AgentConversation } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage, useSectionCount } from "@/components/company/company-page-context"
import { LibraryList, LibraryViewContext, matchesSearch, type LibraryEntry } from "@/components/company/library-grid"
import { PluginsView } from "@/components/company/plugins-view"
import { SectionAddButton } from "@/components/company/section-add-button"
import { SectionTabs } from "@/components/company/section-tabs"
import { useCompanyCampaignMedia, useCompanyFiles } from "@/components/company/sections/files-section"
import { useCompanyDocuments, type LibraryDocument } from "@/components/company/sections/use-company-documents"
import { StepPage, copy, forgetFlow, useFlow } from "@/components/company/sections/marketing-flow"
import { articleText, copyArticle, useArticles } from "@/components/company/sections/use-articles"
import { useProjects } from "@/components/company/sections/use-projects"
import { useOpenGaia } from "@/components/company/sidebar-chats"
import { useOpenItem } from "@/components/company/use-open-item"
import { collectionDate } from "@/components/dashboard/collection-view"
import { DocumentActions } from "@/components/dashboard/document-actions"
import { DocumentArtifact } from "@/components/dashboard/document-artifact"
import { useFilterBar, type SortDirection, type SortOption } from "@/components/dashboard/filter-bar"
import type { ItemActions } from "@/components/dashboard/item-menu"
import { monthFilter, monthKey } from "@/components/dashboard/month-filter"
import { TableFilterBar } from "@/components/dashboard/table-filter-bar"
import { useViewMode, ViewToggle } from "@/components/dashboard/view-toggle"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { MediaLightbox, type MediaLightboxItem } from "@/components/ui/media-lightbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useIsMobile } from "@/hooks/use-mobile"
import { getPublicBusinessProfile, type BusinessProfile } from "@/lib/business-profile"
import { creativeStatus, watchCompanyCampaignCreatives, type CampaignCreative } from "@/lib/campaign-creatives"
import { chatImageTime, splitChatImages } from "@/lib/chat-images"
import type { Repeat } from "@/lib/gaia-later"
import { HOME_CHAT_ID } from "@/lib/gaia-home"
import type { FlowState } from "@/lib/marketing-flow"
import { mediaKindForUrl } from "@/lib/media"
import { useSocialRequest } from "@/lib/social-client"
import { saveMedia } from "@/lib/save-media"
import { cn } from "@/lib/utils"

type Kind = "article" | "email" | "post" | "ad" | "document" | "file" | "media"
type Item = { key: string; id: string; kind: Kind; project?: string; type: string; title: string; text: string; status: string; imageUrl?: string; fileUrl?: string; updatedMs: number; open: () => void; rename?: (name: string) => Promise<unknown>; duplicate?: () => Promise<unknown>; remove?: () => Promise<void> | void }

const KINDS: { value: Kind; label: string; icon: LucideIcon }[] = [
  { value: "article", label: "Articles", icon: FileText },
  { value: "email", label: "Emails", icon: Mail },
  { value: "post", label: "Posts", icon: Share2 },
  { value: "ad", label: "Ads", icon: BadgeDollarSign },
  { value: "document", label: "Documents", icon: FileText },
  { value: "file", label: "Files", icon: FileIcon },
  { value: "media", label: "Media", icon: ImageIcon },
]
const ICONS = Object.fromEntries(KINDS.map(({ value, icon }) => [value, icon])) as Record<Kind, LucideIcon>

const TABS = [
  { value: "recents", label: "Recents" },
  { value: "documents", label: "Documents" },
  { value: "images", label: "Images" },
  { value: "chats", label: "Chats" },
  { value: "plugins", label: "Plugins" },
  { value: "scheduled", label: "Scheduled" },
] as const
type Tab = (typeof TABS)[number]["value"]

/** What a plugin's sign-in leaves on the address when it comes back here. */
const PLUGIN_RETURN = ["plugin", "service", "social", "connection", "metaads"]

const REPEAT_LABELS: Record<Repeat, string> = { daily: "Every day", weekdays: "Every weekday", weekly: "Every week", monthly: "Every month" }

type Sortable = { title: string; type: string; time: number }
type Sort = { key: string; direction: SortDirection }
type Row = Sortable & { entry: LibraryEntry }

/** How many of the newest things Recents shows. A search looks through everything. */
const RECENT_LIMIT = 24

const NO_ROWS: Sortable[] = []
const SORTS: SortOption<Sortable>[] = [
  { value: "updated", label: "Updated", get: (row) => row.time, ascLabel: "Oldest", descLabel: "Newest" },
  { value: "title", label: "Title", get: (row) => row.title, ascLabel: "A-Z", descLabel: "Z-A" },
]
const TYPE_SORT: SortOption<Sortable> = { value: "type", label: "Type", get: (row) => row.type, ascLabel: "A-Z", descLabel: "Z-A" }

/** Compares two rows in the order picked in the filter bar. */
function inOrder({ key, direction }: Sort) {
  return (a: Sortable, b: Sortable) => {
    const result = key === "title" ? a.title.localeCompare(b.title) : key === "type" ? a.type.localeCompare(b.type) : a.time - b.time
    return direction === "asc" ? result : -result
  }
}

const when = (time: number) => new Date(time).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

/** Library: everything made for the company, its Gaia chats, its plugins and what is set to go out later. */
export default function LibraryPage() {
  const { company, sections, sectionHref, updateParams } = useCompanyPage()
  const router = useRouter()
  const params = useSearchParams()
  const linked = TABS.find((item) => item.value === params.get("tab"))?.value
  const [tab, setTab] = useState<Tab>(() => linked ?? (PLUGIN_RETURN.some((key) => params.has(key)) ? "plugins" : "recents"))
  useEffect(() => { if (linked) setTab(linked) }, [linked])
  // Tabs that load something stay once opened, so coming back to one doesn't load it again.
  const [opened, setOpened] = useState<Tab[]>([tab])
  if (!opened.includes(tab)) setOpened([...opened, tab])
  const [kind, setKind] = useState<Kind | "chat" | "all">("all")
  const [pickedMonth, setPickedMonth] = useState("any")
  // Reported by the list, which knows what's in it.
  const [documentMonths, setDocumentMonths] = useState<string[]>([])
  const phone = useIsMobile()
  // Plugins and what is scheduled keep their own order. The type sort is for lists that mix types.
  const sorts = tab === "plugins" || tab === "scheduled" ? [] : tab === "chats" || tab === "images" || phone ? SORTS : [...SORTS, TYPE_SORT]
  const { query: search, sortKey, direction, bar } = useFilterBar({ items: NO_ROWS, sorts, defaultSort: "updated", defaultDirection: "desc" })
  const sort = { key: sortKey, direction }
  const query = search.trim()
  const [view, setView] = useViewMode("library", "grid")
  const shownView = phone ? "list" : view
  const openItem = useOpenItem()
  const chat = useOpenGaia()
  const { user } = useAuth()
  const [creating, setCreating] = useState(false)
  const canSeePosts = sections.some((item) => item.key === "social")
  const [posts, setPosts] = useState<CampaignCreative[]>([])
  const campaignMedia = useCompanyCampaignMedia()
  const files = useCompanyFiles(campaignMedia.urls, true)
  const written = useCompanyDocuments()
  // An open document is ?doc=document:{id}, so it can be linked to directly.
  const documentId = params.get("doc")?.match(/^document:(.+)$/)?.[1] ?? ""
  // Gaia can write one after this list loaded.
  const lookedFor = useRef("")
  const { documents: writtenDocuments, reload: reloadWritten } = written
  useEffect(() => {
    if (!documentId || !writtenDocuments || lookedFor.current === documentId || writtenDocuments.some((item) => item.id === documentId)) return
    lookedFor.current = documentId
    void reloadWritten()
  }, [documentId, writtenDocuments, reloadWritten])

  useEffect(() => {
    if (!canSeePosts) return
    return watchCompanyCampaignCreatives(company.id, (rows) => setPosts(rows.filter((row) => row.type === "text")), (caught) => console.error("Couldn't load posts", caught))
  }, [company.id, canSeePosts])

  function openTab(next: Tab) {
    setTab(next)
    setKind("all")
    setPickedMonth("any")
    updateParams({ tab: next === "recents" ? null : next }, true)
  }

  async function newArticle() {
    if (!user || creating) return
    setCreating(true)
    try {
      const response = await fetch("/api/marketing/articles", {
        method: "POST",
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", companyId: company.id, title: "Untitled article" }),
      })
      const data = await response.json().catch(() => ({})) as { id?: string; error?: string }
      if (!response.ok || !data.id) throw new Error(data.error || "Couldn't start an article.")
      router.push(`${sectionHref("library")}/${data.id}`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start an article.")
      setCreating(false)
    }
  }

  const onDocuments = tab === "recents" || tab === "documents" || tab === "images"
  const allChats = chatRows(chat, query, sort)
  const chatMonths = tab === "recents" || tab === "chats" ? (chat?.gaia.conversations ?? []).filter(isListed).map((item) => monthKey(item.updatedAt)) : []
  // Phones narrow lists with the pills in the filter panel, like every other page.
  const months = monthFilter(phone && (onDocuments || tab === "chats") ? [...chatMonths, ...(onDocuments ? documentMonths : [])] : [], pickedMonth, setPickedMonth)
  const chats = allChats.filter((row) => months.matches(row.time))
  const label = TABS.find((item) => item.value === tab)!.label
  const placeholder = tab === "recents" ? "Search the Library" : `Search ${label.toLowerCase()}`

  const kinds = KINDS.filter((item) => item.value !== "post" || canSeePosts)
  const phoneFilters = [
    ...(tab === "recents" || tab === "documents" ? [{
      label: "Type",
      options: [{ value: "all", label: "All" }, ...kinds, ...(tab === "recents" && chat ? [{ value: "chat", label: "Chats" }] : [])],
      value: kind,
      onChange: (value: string) => setKind(value as typeof kind),
    }] : []),
    ...months.groups,
  ]
  const typeFilter = tab === "documents" && (
    <Select value={kind} onValueChange={(value) => setKind(value as Kind | "all")}>
      <SelectTrigger aria-label="Type"><SelectValue /></SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="all">All types</SelectItem>
        {kinds.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
  const newMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><SectionAddButton label="New in Library" /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuItem disabled={creating} onSelect={() => void newArticle()}>Article</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openItem?.("outreach", "new")}>Email</DropdownMenuItem>
        {canSeePosts && <DropdownMenuItem onSelect={() => openItem?.("social", "new")}>Post</DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => openItem?.("ads", "new")}>Ad</DropdownMenuItem>
        {chat && <DropdownMenuItem disabled={chat.gaia.sending} onSelect={() => { chat.gaia.reset(); chat.open() }}>Chat</DropdownMenuItem>}
        {files.addItem}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  if (documentId) {
    return <OpenDocument record={writtenDocuments?.find((item) => item.id === documentId)} loading={!writtenDocuments && !written.error} onClose={() => updateParams({ doc: null })} />
  }

  return (
    <LibraryViewContext.Provider value={shownView}>
    <div className="mt-5 w-full min-w-0">
      <SectionTabs tabs={TABS} value={tab} onChange={(next) => openTab(next)} />
      <div className="mt-5">
        <TableFilterBar
          {...bar}
          resultCount={undefined}
          placeholder={placeholder}
          phoneFilters={phoneFilters}
          controls={!phone && tab !== "plugins" && <>{typeFilter}<ViewToggle view={view} onChange={setView} /></>}
          actions={newMenu}
        />
      </div>

      <div className={onDocuments ? undefined : "hidden"}>
        <StepPage render={(flow) => (
          <Documents flow={flow} posts={posts} files={files} campaignMedia={campaignMedia} written={writtenDocuments} writtenError={written.error} openDocument={(id) => updateParams({ doc: `document:${id}` })} query={query} sort={sort} kind={phone || tab === "documents" ? kind : "all"} tab={tab === "documents" || tab === "images" ? tab : "recents"} counted={tab === "documents" || tab === "images"}
            inMonth={months.active ? months.matches : undefined} onMonths={setDocumentMonths} conversations={chat?.gaia.conversations}
            openArticle={(id) => router.push(`${sectionHref("library")}/${id}`)}
            chats={chats} />
        )} />
      </div>
      {tab === "chats" && (
        <Panel>
          {chats.length ? <LibraryList label="Chats" entries={chats.map(({ entry }) => entry)} /> : (
            <Nothing>{!chat ? "Chats are private to each person. Open this company's own dashboard to see yours." : chat.gaia.conversationsLoading ? "Loading chats…" : query ? "No chats match your search." : months.active ? "Nothing matches these filters." : "Your chats with Gaia show up here."}</Nothing>
          )}
        </Panel>
      )}
      {opened.includes("plugins") && <div className={cn("mt-6", tab !== "plugins" && "hidden")}><PluginsView query={query} /></div>}
      {opened.includes("scheduled") && <div className={tab === "scheduled" ? undefined : "hidden"}><Scheduled posts={posts} query={query} /></div>}
      {files.dialogs}
    </div>
    </LibraryViewContext.Provider>
  )
}

/** One written document, on its own page. */
function OpenDocument({ record, loading, onClose }: { record?: LibraryDocument; loading: boolean; onClose: () => void }) {
  const { role, isImpersonating } = useAuth()
  const [issuer, setIssuer] = useState<BusinessProfile | null>(null)
  const own = record?.source === "gaia"
  useEffect(() => {
    // The company's own documents don't carry VisualCNS's details.
    if (!record || own) return
    let active = true
    getPublicBusinessProfile().then((profile) => { if (active) setIssuer(profile) }).catch(() => undefined)
    return () => { active = false }
  }, [record, own])

  if (!record) return loading
    ? <div className="mt-5 h-40 w-full animate-pulse rounded-lg bg-muted/50" aria-busy="true" aria-label="Loading the document" />
    : <Nothing>This document isn&apos;t available.</Nothing>
  return (
    <DocumentArtifact
      layout="page"
      artifact={{ kind: "document", id: record.id }}
      record={record}
      issuer={own ? null : issuer}
      canEdit={role === "superadmin" && !isImpersonating}
      actions={<DocumentActions title={record.title} iconOnly />}
      onClose={onClose}
    />
  )
}

function Panel({ children, className = "mt-6" }: { children: ReactNode; className?: string }) {
  return <div className={cn("@container flex flex-col gap-8", className)}>{children}</div>
}

function Nothing({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-muted-foreground">{children}</p>
}

/** Chats with something in them. Tasks have their own page. */
const isListed = (item: AgentConversation) => item.messages.length > 0 && !item.task

/** The viewer's own Gaia chats. Tasks have their own page. */
function chatRows(chat: ReturnType<typeof useOpenGaia>, query: string, sort: Sort): Row[] {
  if (!chat) return []
  const { gaia } = chat
  return gaia.conversations
    .filter((item) => isListed(item) && matchesSearch(query, item.title))
    .map((item) => ({ item, title: item.title, type: "Chat", time: item.updatedAt ?? 0 }))
    .sort(inOrder(sort))
    .map(({ item, ...row }) => ({ ...row, entry: {
      key: item.id,
      title: item.title,
      detail: ["Chat", collectionDate(item.updatedAt)].filter(Boolean).join(" · "),
      icon: <MessageCircle className="size-5" />,
      unread: item.unread,
      disabled: gaia.sending,
      onOpen: () => { gaia.selectConversation(item.id); chat.open() },
      actions: {
        noun: "chat",
        name: item.title,
        onRename: (name) => gaia.renameConversation(item.id, name),
        onDelete: async () => {
          try {
            await gaia.deleteConversations([item.id])
          } catch (error) {
            toast.error("The chat could not be deleted. Try again.")
            throw error
          }
        },
      },
    } }))
}

/** Articles, emails, posts, ads and media. Recents shows the newest of all of them, chats included; Images only the pictures. */
function Documents({ flow, posts, files, campaignMedia, written, writtenError, openDocument, query, sort, kind, tab, counted, inMonth, onMonths, openArticle, chats, conversations }: {
  flow: FlowState
  posts: CampaignCreative[]
  files: ReturnType<typeof useCompanyFiles>
  campaignMedia: ReturnType<typeof useCompanyCampaignMedia>
  /** Null until they have loaded. */
  written: LibraryDocument[] | null
  writtenError: string
  openDocument: (id: string) => void
  query: string
  sort: Sort
  kind: Kind | "chat" | "all"
  tab: "recents" | "documents" | "images"
  counted: boolean
  /** Set while a month is picked. */
  inMonth?: (time: number) => boolean
  onMonths: (months: string[]) => void
  openArticle: (id: string) => void
  chats: Row[]
  conversations?: AgentConversation[]
}) {
  const recent = tab === "recents"
  const phone = useIsMobile()
  const view = useContext(LibraryViewContext)
  const openItem = useOpenItem()
  const { company } = useCompanyPage()
  const gaia = useOptionalAgent()
  const { articles, error, change } = useArticles(flow.articles?.ids)
  const { projects, error: projectError, reload } = useProjects({ includeLibrary: true })
  const { api, set } = useFlow()
  const social = useSocialRequest()
  const [lightboxId, setLightboxId] = useState<string | null>(null)

  // Pictures Gaia made in the viewer's own chats sit with the uploaded ones.
  const chatImages = useMemo(() => {
    const byUrl = new Map<string, { title: string; time: number }>()
    for (const chat of conversations ?? []) {
      for (const message of chat.messages) {
        if (message.role !== "assistant" || typeof message.content !== "string") continue
        for (const image of splitChatImages(message.content).images) {
          byUrl.set(image.url, { title: image.alt, time: chatImageTime(image.url) || message.at || chat.updatedAt || 0 })
        }
      }
    }
    return Array.from(byUrl, ([url, { title, time }]) => ({ key: `chat-image-${url}`, title, imageUrl: url, updatedMs: time, lightbox: { url, type: "image" as const } }))
  }, [conversations])
  const media = [
    ...[...files.entries, ...campaignMedia.entries].flatMap(({ key, title, imageUrl, updatedMs, lightbox }) => lightbox ? [{ key, title, imageUrl, updatedMs, lightbox }] : []),
    ...chatImages,
  ]
  /** Changes one email or ad in the campaign it belongs to. */
  async function changeRun(projectId: string, body: Record<string, unknown>) {
    const { flow: next } = await api({ ...body, projectId })
    if (projects?.find((project) => project.id === projectId)?.flowId === company.id) set(next)
    else {
      forgetFlow(company.id, projectId)
      await reload()
    }
  }

  const savePost = (body: Record<string, unknown>) => social("posts", { method: "PATCH", body: { companyId: company.id, ...body } })

  async function renamePost(post: CampaignCreative, title: string) {
    await savePost({ creativeId: post.id, title })
    // The run that wrote it keeps its own copy.
    if (post.marketingPostId && post.marketingProjectId) await changeRun(post.marketingProjectId, { action: "social", id: post.marketingPostId, title }).catch(() => undefined)
  }

  // The first project shares the live company flow. Include it only once.
  const runs = (projects ?? []).map((project) => ({
    id: project.id,
    title: project.title,
    run: project.flowId === company.id ? flow : project.library,
  }))
  const articleProjects = new Map<string, string[]>()
  for (const { title, run } of runs) {
    for (const id of run?.articles?.ids ?? []) {
      articleProjects.set(id, [...(articleProjects.get(id) ?? []), title])
    }
  }
  const projectItems = runs.flatMap(({ id, title, run }): Item[] => {
    if (!run) return []
    const updatedMs = Date.parse(run.updatedAt ?? "") || 0
    return [
      ...(run.emails ?? []).map((email): Item => ({
        key: `email-${id}-${email.id}`, id: email.id, kind: "email", type: "Email", project: title,
        title: email.subject || "No subject", text: email.body, status: email.sent ? "Sent" : "Draft",
        updatedMs, open: () => openItem?.("outreach", email.id, id),
        // A sent email keeps the subject it went out with.
        rename: email.sent ? undefined : (name) => changeRun(id, { action: "rename", step: "emails", id: email.id, name }),
        duplicate: () => changeRun(id, { action: "duplicate", step: "emails", id: email.id }),
      })),
      ...(run.ads ?? []).map((ad): Item => ({
        key: `ad-${id}-${ad.id}`, id: ad.id, kind: "ad", type: "Ad", project: title,
        title: ad.headline || "Ad", text: ad.text, status: ad.launched ? "Launched" : "Draft",
        imageUrl: ad.image && mediaKindForUrl(ad.image) === "image" ? ad.image : undefined, updatedMs, open: () => openItem?.("ads", ad.id, id),
        rename: (name) => changeRun(id, { action: "rename", step: "ads", id: ad.id, name }),
        duplicate: () => changeRun(id, { action: "duplicate", step: "ads", id: ad.id }),
      })),
    ]
  })
  const items: Item[] = [
    ...projectItems,
    ...(articles ?? []).map((item): Item => ({ key: `article-${item.id}`, id: item.id, kind: "article", type: "Article", project: articleProjects.get(item.id)?.join(", "), title: item.title, text: articleText(item.body), status: item.status, updatedMs: Date.parse(item.updatedAt) || 0, open: () => openArticle(item.id),
      rename: (title) => change({ action: "save", id: item.id, title }), duplicate: () => change({ action: "duplicate", id: item.id }) })),
    ...posts.map((item): Item => ({ key: `post-${item.id}`, id: item.id, kind: "post", type: "Post", title: item.title || "Post", text: item.body ?? "", status: creativeStatus(item), imageUrl: item.mediaType === "image" ? item.mediaUrl : undefined, updatedMs: item.updatedAt?.toMillis() ?? item.createdAt?.toMillis() ?? 0, open: () => openItem?.("social", item.id),
      // Once it is scheduled or out, its words are fixed.
      rename: item.publish && ["scheduled", "publishing", "published", "partial"].includes(item.publish.state) ? undefined : (title) => renamePost(item, title),
      duplicate: () => savePost({ title: item.title, body: item.body ?? "", mediaUrl: item.mediaUrl ?? "", mediaType: item.mediaType, plannedAccountIds: item.plannedAccountIds ?? [], marketingProjectId: item.marketingProjectId }) })),
    ...(written ?? []).map((item): Item => ({ key: `document-${item.id}`, id: item.id, kind: "document", type: "Document", title: item.title || "Document", text: articleText(item.body ?? ""), status: "", updatedMs: item.updatedMs, open: () => openDocument(item.id) })),
    ...files.entries.filter((entry) => !entry.media).map((entry): Item => ({ key: entry.key, id: entry.key, kind: "file", type: "File", title: entry.title, text: "", status: "", updatedMs: entry.updatedMs, open: () => entry.actions?.onOpen?.(), remove: entry.actions?.onDelete })),
    ...media.map((entry): Item => ({ key: entry.key, id: entry.key, kind: "media", type: entry.lightbox.type === "video" ? "Video" : "Image", title: entry.title, text: "", status: "", imageUrl: entry.imageUrl, fileUrl: entry.lightbox.url, updatedMs: entry.updatedMs, open: () => setLightboxId(entry.key) })),
  ]
  const inTab = tab === "images" ? items.filter((item) => item.type === "Image") : items
  useSectionCount(counted ? inTab.length : null)
  const months = Array.from(new Set(inTab.map((item) => monthKey(item.updatedMs)).filter(Boolean))).sort().join()
  useEffect(() => { onMonths(months ? months.split(",") : []) }, [months, onMonths])

  const loading = (articles === null && !error) || (written === null && !writtenError) || (projects === null && !projectError)
  const rows = inTab
    .filter((item) => (kind === "all" || item.kind === kind) && (!inMonth || inMonth(item.updatedMs)) && matchesSearch(query, item.title, item.text, item.type, item.status, item.project))
    .map((item): Row => ({ title: item.title, type: item.type, time: item.updatedMs, entry: entryFor(item) }))
  // The newest are picked first, then put in the order chosen in the filter bar.
  const mixed = recent && (kind === "all" || kind === "chat") ? [...rows, ...chats] : rows
  const shown = !recent || query || kind !== "all" || inMonth ? mixed
    : mixed.sort((a, b) => b.time - a.time).slice(0, RECENT_LIMIT)
  const entries = shown.sort(inOrder(sort)).map(({ entry }) => entry)

  function entryFor(item: Item): LibraryEntry {
    const Icon = ICONS[item.kind]
    return {
      key: item.key,
      title: item.title,
      by: item.project,
      detail: [tab !== "images" && (recent || kind === "all") ? item.type : "", item.status, collectionDate(item.updatedMs || undefined)].filter(Boolean).join(" · ") || item.type,
      icon: <Icon className="size-5" />,
      imageUrl: item.imageUrl,
      onOpen: item.open,
      actions: actionsFor(item),
    }
  }

  function actionsFor(item: Item): ItemActions {
    return {
      noun: item.type.toLowerCase(),
      name: item.title,
      onOpen: item.open,
      onRename: item.rename && (async (name) => {
        try {
          await item.rename!(name)
        } catch (caught) {
          toast.error(caught instanceof Error ? caught.message : "Couldn't rename that.")
          // Keeps the dialog open.
          throw caught
        }
      }),
      onDuplicate: item.duplicate && (async () => {
        try {
          await item.duplicate!()
          toast.success(`${item.type} duplicated`)
        } catch (caught) {
          toast.error(caught instanceof Error ? caught.message : "Couldn't duplicate that.")
        }
      }),
      extra: item.fileUrl ? <DropdownMenuItem onSelect={() => void saveMedia(item.fileUrl!, item.title)}>Save</DropdownMenuItem> : item.text ? (
        <>
          {gaia && <DropdownMenuItem onSelect={() => gaia.startChat(`Read the ${item.type.toLowerCase()} "${item.title}" in our Library. I want to work from it.`)}>Use in Gaia</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => {
            const article = articles?.find((row) => item.kind === "article" && row.id === item.id)
            if (article) copyArticle(article.title, article.body)
            else copy(`${item.title}\n\n${item.text}`)
          }}>Copy</DropdownMenuItem>
        </>
      ) : undefined,
      // The rest are deleted on their own pages.
      onDelete: item.kind === "article" ? async () => {
        try {
          await change({ action: "remove", id: item.id })
        } catch (caught) {
          toast.error(caught instanceof Error ? caught.message : "Couldn't delete that.")
        }
      } : item.remove,
    }
  }

  return (
    // StepPage already leaves the gap above.
    <Panel className="mt-0">
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {writtenError && <p role="alert" className="text-destructive">{writtenError}</p>}
      {projectError && <p role="alert" className="text-destructive">{projectError}</p>}
      {/* Pictures are for looking at, so a phone shows them as cards too. */}
      <LibraryViewContext.Provider value={tab === "images" && phone ? "grid" : view}>
        <LibraryList label={{ recents: "Recents", documents: "Documents", images: "Images" }[tab]} entries={entries} />
      </LibraryViewContext.Provider>
      {loading ? <div className="h-40 w-full animate-pulse rounded-lg bg-muted/50" aria-busy="true" aria-label="Loading the Library" />
        : !entries.length && (
          <Nothing>{query ? "Nothing matches your search." : inMonth || kind !== "all" ? "Nothing matches these filters." : tab === "images" ? "Your images show up here." : "Articles, emails, posts, ads, documents, files and media show up here."}</Nothing>
        )}
      <MediaLightbox items={media.map((entry): MediaLightboxItem => ({ id: entry.key, title: entry.title, url: entry.lightbox.url, type: entry.lightbox.type }))} activeId={lightboxId} onChange={setLightboxId} />
    </Panel>
  )
}

type ScheduledTask = { id: string; chatId: string; message: string; at: number; repeat: Repeat | null }

/** What Gaia has agreed to do later, and the posts waiting to go out. */
function Scheduled({ posts, query }: { posts: CampaignCreative[]; query: string }) {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const openItem = useOpenItem()
  const chat = useOpenGaia()
  const gaia = chat?.gaia
  const busy = Boolean(gaia?.sending)
  const hasChat = Boolean(chat)
  const [tasks, setTasks] = useState<ScheduledTask[] | null>(null)
  const [error, setError] = useState("")

  // Tasks are private to each person, and Gaia may have set or stopped one, so look again when it finishes.
  useEffect(() => {
    if (!user || !hasChat || busy) return
    let active = true
    async function load() {
      try {
        const response = await fetch("/api/agent/history", {
          method: "POST",
          headers: { Authorization: `Bearer ${await user!.getIdToken()}`, "Content-Type": "application/json" },
          body: JSON.stringify({ action: "scheduled", workspace: "company", companyId: company.id }),
        })
        if (!response.ok) throw new Error("Couldn't load scheduled tasks.")
        const rows = await response.json() as ScheduledTask[]
        if (active) { setTasks(rows); setError("") }
      } catch {
        if (active) setError("Couldn't load scheduled tasks.")
      }
    }
    void load()
    return () => { active = false }
  }, [user, hasChat, busy, company.id])

  const taskEntries = useMemo(() => (tasks ?? []).flatMap((task): { at: number; entry: LibraryEntry }[] => {
    const inHome = task.chatId === HOME_CHAT_ID
    const title = (inHome ? "" : gaia?.conversations.find((item) => item.id === task.chatId)?.title) || task.message || "Task"
    if (!matchesSearch(query, title, task.message)) return []
    return [{ at: task.at, entry: {
      key: task.id,
      title,
      detail: ["Task", when(task.at), task.repeat && REPEAT_LABELS[task.repeat]].filter(Boolean).join(" · "),
      icon: <CalendarClock className="size-5" />,
      disabled: busy,
      onOpen: () => { if (inHome) gaia?.openHome(); else gaia?.selectConversation(task.chatId); chat?.open() },
    } }]
  }), [tasks, query, gaia, chat, busy])

  const postEntries = posts
    .filter((post) => post.publish?.state === "scheduled" && post.publish.scheduledAt && matchesSearch(query, post.title, post.body))
    .map((post): { at: number; entry: LibraryEntry } => ({ at: Date.parse(post.publish!.scheduledAt!), entry: {
      key: post.id,
      title: post.title || "Post",
      detail: `Post · ${when(Date.parse(post.publish!.scheduledAt!))}`,
      icon: <Share2 className="size-5" />,
      imageUrl: post.mediaType === "image" ? post.mediaUrl : undefined,
      onOpen: () => openItem?.("social", post.id),
    } }))
  // What goes out soonest comes first.
  const entries = [...taskEntries, ...postEntries].sort((a, b) => a.at - b.at).map(({ entry }) => entry)

  const loading = hasChat && tasks === null && !error
  return (
    <Panel>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <LibraryList label="Scheduled" entries={entries} />
      {loading ? <Nothing>Loading…</Nothing> : !error && !entries.length && (
        <Nothing>{query ? "Nothing scheduled matches your search." : "Nothing is scheduled. Ask Gaia to do something later, or schedule a post."}</Nothing>
      )}
    </Panel>
  )
}
