"use client"

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { GaiaMark } from "@/components/agent/ngai-mark"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { GaiaPanelToggle } from "@/components/agent/gaia-panel-frame"
import { ChevronDown, ChevronLeft, ChevronUp, LogIn, SquarePen, Trash2, X } from "lucide-react"
import { toast } from "sonner"

import { AgentChat } from "@/components/agent/agent-chat"
import { GaiaOpenItemContext } from "@/components/agent/open-item-context"
import { UnreadMark } from "@/components/agent/unread-mark"
import { AgentProvider, useAgent, useOptionalAgent } from "@/components/agent/agent-context"
import { clearGaiaStart, readGaiaStart } from "@/lib/gaia-start"
import { useAuth } from "@/components/auth-provider"
import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { ArtifactCard, artifactPageHref, type ArtifactRef } from "@/components/dashboard/document-artifact"
import { GaiaLoginDialog } from "@/components/company/ngai-login-dialog"
import { GaiaWelcomeHeading } from "@/components/agent/gaia-welcome-heading"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { worksAt } from "@/lib/company-membership"

/**
 * What Gaia is looking at. "app" uses the dashboard's shared conversation, so
 * the side panel, the phone sheet and the pages all show the same chat.
 * "company" and "campaign" keep a chat of their own, focused on that record.
 */
export type GaiaScope =
  | { kind: "app" }
  | { kind: "company" }
  | { kind: "campaign"; campaign: { id: string; title: string } }
  | { kind: "document"; document: { id: string; title: string } }
  | { kind: "invoice"; invoice: { id: string; title: string } }

/** "page" fills a page or tab; "panel" is a narrow box with a close button. */
export type GaiaLayout = "page" | "panel"

const STARTING_OPTIONS: Record<Exclude<GaiaScope["kind"], "app">, string[]> = {
  company: [
    "What's waiting on me?",
    "Show me my outstanding invoices",
    "What is VisualCNS Pass?",
  ],
  document: [
    "Make this document clearer",
    "Add a summary at the top",
    "Fix spelling and grammar",
    "Turn this into a proposal",
  ],
  invoice: [
    "Add a line item",
    "Write a friendly payment reminder",
    "Change the due date",
    "Summarise what's owed",
  ],
  campaign: [
    "What's left to do on this campaign?",
    "Draft three post ideas for it",
    "Suggest leads who fit it",
    "How is it going so far?",
  ],
}

const roundButton = "flex size-9 shrink-0 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
const titleToggleButton = "flex min-w-0 max-w-full items-center gap-1 rounded-full px-2 py-1 text-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"

/** New chat, past chats and (in a panel) close. The same buttons on every Gaia. */
export function GaiaHeader({ layout, onClose, closeControl, heading, actions, onShowHistory, historyInSidebar }: { layout: GaiaLayout; onClose?: () => void; closeControl?: ReactNode; heading?: ReactNode; actions?: ReactNode; historyInSidebar?: boolean; /** Opens the Conversations screen in place of the history menu. */ onShowHistory?: () => void }) {
  const { conversations, activeConversationId, sending, reset, selectConversation, home, openHome } = useAgent()
  const chatted = conversations.filter((conversation) => conversation.messages.length > 0)
  const activeChat = chatted.find((conversation) => conversation.id === activeConversationId)
  const atHome = home?.id === activeConversationId
  const title = activeChat?.title || (home && !atHome ? "New chat" : "Gaia")
  const [deleting, setDeleting] = useState<GaiaChatRef | null>(null)

  const historyMenu = (trigger: ReactNode) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={layout === "panel" ? "center" : "end"} className="z-[110] max-h-80 w-64 overflow-y-auto">
        {chatted.length === 0 ? (
          <p className="px-2 py-1.5 text-muted-foreground">No chats yet</p>
        ) : chatted.map((conversation) => (
          <DropdownMenuItem
            key={conversation.id}
            onSelect={() => selectConversation(conversation.id)}
            className={cn("group flex items-center gap-2 pr-1", conversation.id === activeConversationId && "")}
          >
            <span className="min-w-0 flex-1 truncate">{conversation.title}</span>
            {conversation.task && <span className="shrink-0 surface-caption">Task</span>}
            {/* Shown on hover (always on touch screens); opens the confirm dialog rather than the chat. */}
            <button
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => { event.preventDefault(); event.stopPropagation(); setDeleting({ id: conversation.id, title: conversation.title }) }}
              aria-label={`Delete ${conversation.title}`}
              title="Delete chat"
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-muted hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 group-focus:opacity-100 [@media(hover:none)]:opacity-100"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  if (layout === "panel" && !heading) {
    return (
      // The same grey as the chat below, so the header has no background of its own.
      <div className="shrink-0 bg-background">
      <div className="flow-root bg-muted/50">
        {/* The grab bar belongs to the sheet you can close; the phone's Home chat can't be closed. */}
        {onClose && <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 rounded-full bg-muted-foreground/25 md:hidden" />}
        {/* Panels without a leading control start the title at the left edge. */}
        <div className="flex h-14 items-center gap-2 px-3">
          {!historyInSidebar && (closeControl || onClose) && <div className="flex flex-1 basis-0 items-center">
            {closeControl ?? (onClose ? (
              <button type="button" onClick={onClose} aria-label="Close Gaia" title="Close Gaia" className={roundButton}>
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : (
              <span className="size-9 shrink-0" aria-hidden="true" />
            ))}
          </div>}
          <div className={historyInSidebar || (!closeControl && !onClose) ? "flex min-w-0 flex-1" : "flex min-w-0 justify-center"}>
            {historyInSidebar ? (
              <span className="flex min-w-0 items-center gap-1">
                {home && !atHome && (
                  <button type="button" onClick={openHome} disabled={sending} aria-label={home.unread ? `Back to the Gaia chat, ${home.unreadCount || 1} new` : "Back to the Gaia chat"} title="Gaia chat" className={cn(roundButton, "relative -ml-1")}>
                    <ChevronLeft className="size-4" aria-hidden="true" />
                    <UnreadMark count={home.unread ? home.unreadCount || 1 : 0} className="absolute right-0 top-0" />
                  </button>
                )}
                <span className="truncate">{title}</span>
              </span>
            ) : onShowHistory ? (
              <button
                type="button"
                onClick={onShowHistory}
                aria-label="Conversations"
                title="Conversations"
                aria-expanded={false}
                className={titleToggleButton}
              >
                <span className="truncate">{title}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            ) : historyMenu(
              <button
                type="button"
                aria-label="Chat history"
                title="Chat history"
                className={titleToggleButton}
              >
                <span className="truncate">{title}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>,
            )}
          </div>
          <div className={cn("flex items-center justify-end gap-1.5", !historyInSidebar && (closeControl || onClose) && "flex-1 basis-0")}>
            {actions}
            <button type="button" onClick={reset} disabled={sending} aria-label="New chat" title="New chat" className={roundButton}>
              <SquarePen className="size-4" aria-hidden="true" />
            </button>
            <GaiaPanelToggle />
            {/* When the avatar holds the left corner, phones still get a plain close button here. */}
            {(historyInSidebar || closeControl) && onClose && (
              <button type="button" onClick={onClose} aria-label="Close Gaia" title="Close Gaia" className={cn(roundButton, "md:hidden")}>
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <DeleteChatDialog chat={deleting} onClose={() => setDeleting(null)} />
        </div>
      </div>
      </div>
    )
  }

  return (
    // A page already has its title, so the page header is just the buttons.
    <div className={cn("flex shrink-0 items-center justify-between gap-2", layout === "panel" ? "h-14 border-b border-border px-4" : "h-10 justify-end")}>
      {layout === "panel" && heading && <div className="flex min-w-0 flex-1 items-center gap-1">{closeControl}{heading}</div>}
      <div className="flex shrink-0 items-center gap-1.5">
        {actions}
        {/* Beside a document, invoice or company the heading carries its own menu, so the chat buttons step aside. */}
        {!heading && (
          <>
            {onShowHistory ? (
              <button type="button" onClick={onShowHistory} aria-label="Conversations" title="Conversations" className={titleToggleButton}>
                <span className="truncate">{title}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            ) : historyMenu(
              <button type="button" aria-label="Chat history" title="Chat history" className={titleToggleButton}>
                <span className="truncate">{title}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>,
            )}
            <button type="button" onClick={reset} disabled={sending} aria-label="New chat" title="New chat" className={roundButton}>
              <SquarePen className="size-4" aria-hidden="true" />
            </button>
          </>
        )}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close Gaia" title="Close Gaia" className={roundButton}>
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <DeleteChatDialog chat={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

/** "9m", "3h", "2d", or a date for older chats. */
export function shortAgo(time: number, now: number) {
  const minutes = Math.max(0, Math.round((now - time) / 60000))
  if (minutes < 1) return "now"
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d`
  return new Date(time).toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

/** Which heading a chat sits under: Today, Yesterday, Previous 7 days or Earlier. */
function dayGroup(time: number | undefined, now: number) {
  if (!time) return "Earlier"
  const startOfToday = new Date(now).setHours(0, 0, 0, 0)
  if (time >= startOfToday) return "Today"
  if (time >= startOfToday - 86400000) return "Yesterday"
  if (time >= startOfToday - 7 * 86400000) return "Previous 7 days"
  return "Earlier"
}

/**
 * Past chats as a screen of their own, in place of the chat: a close/back button,
 * the Conversations toggle, a new chat button, then the chats by day, newest first, with how long ago.
 */
export function GaiaConversations({ layout, onBack, onClose, closeControl }: { layout: GaiaLayout; onBack: () => void; onClose?: () => void; closeControl?: ReactNode }) {
  const { conversations, activeConversationId, reset, selectConversation } = useAgent()
  const [deleting, setDeleting] = useState<GaiaChatRef | null>(null)
  const [now] = useState(() => Date.now())
  const chats = conversations
    .filter((conversation) => conversation.messages.length > 0)
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  const groups = chats.reduce<{ label: string; chats: typeof chats }[]>((list, chat) => {
    const label = dayGroup(chat.updatedAt, now)
    const group = list.find((entry) => entry.label === label)
    if (group) group.chats.push(chat)
    else list.push({ label, chats: [chat] })
    return list
  }, [])

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", layout === "page" && "mx-auto w-full max-w-2xl")}>
      {layout === "panel" && <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 rounded-full bg-muted-foreground/25 md:hidden" />}
      {/* Laid out like GaiaHeader so the title and buttons stay put when switching screens. */}
      <div className="flex h-14 shrink-0 items-center gap-2 px-3">
        <div className="flex flex-1 basis-0 items-center">
          {closeControl ?? (onClose ? (
            <button type="button" onClick={onClose} aria-label="Close Gaia" title="Close Gaia" className={roundButton}>
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <button type="button" onClick={onBack} aria-label="Back to chat" title="Back" className={roundButton}>
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="flex min-w-0 justify-center">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chat"
            title="Back to chat"
            aria-expanded={true}
            className={titleToggleButton}
          >
            <span className="truncate">Conversations</span>
            <ChevronUp className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-1 basis-0 items-center justify-end gap-1.5">
          <button type="button" onClick={() => { reset(); onBack() }} aria-label="New chat" title="New chat" className={roundButton}>
            <SquarePen className="size-4" aria-hidden="true" />
          </button>
          {closeControl && onClose && (
            <button type="button" onClick={onClose} aria-label="Close Gaia" title="Close Gaia" className={cn(roundButton, "md:hidden")}>
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {groups.length === 0 ? (
          <p className="px-1 pt-4 text-muted-foreground">No conversations yet.</p>
        ) : groups.map((group) => (
          <section key={group.label} className="pt-4">
            <h3 className="px-1 pb-1 text-muted-foreground">{group.label}</h3>
            <ul>
              {group.chats.map((chat) => (
                <li key={chat.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => { selectConversation(chat.id); onBack() }}
                    aria-current={chat.id === activeConversationId ? "true" : undefined}
                    className={cn("flex w-full items-center gap-3 rounded-lg px-1 py-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring", chat.id === activeConversationId && "")}
                  >
                    <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                    {chat.task && <span className="shrink-0 surface-caption">Task</span>}
                    {chat.updatedAt && <span className="shrink-0 text-muted-foreground transition-opacity group-hover:opacity-0">{shortAgo(chat.updatedAt, now)}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting({ id: chat.id, title: chat.title })}
                    aria-label={`Delete ${chat.title}`}
                    title="Delete chat"
                    className="absolute right-0 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-muted hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:hidden"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <DeleteChatDialog chat={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

export { GaiaOpenItemContext } from "@/components/agent/open-item-context"

export type GaiaChatRef = { id: string; title: string }

/** Asks before deleting a past chat, from the history menu or the sidebar. */
export function DeleteChatDialog({ chat, onClose }: { chat: GaiaChatRef | null; onClose: () => void }) {
  const { deleteConversations } = useAgent()
  const [busy, setBusy] = useState(false)

  async function confirmDelete() {
    if (!chat || busy) return
    setBusy(true)
    try {
      await deleteConversations([chat.id])
      onClose()
    } catch {
      toast.error("The chat could not be deleted. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <AlertDialog open={chat !== null} onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <AlertDialogContent className="z-[120]">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this chat?</AlertDialogTitle>
          <AlertDialogDescription>&ldquo;{chat?.title}&rdquo; will be deleted for good.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={busy} onClick={(event) => { event.preventDefault(); void confirmDelete() }}>
            {busy ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function GaiaConversation({ layout, startingOptions, onOpenArtifact, activeArtifactId, minimalWelcome, welcomeContent }: { layout: GaiaLayout; startingOptions?: string[]; onOpenArtifact: (artifact: ArtifactRef) => void; activeArtifactId?: string; minimalWelcome?: boolean; welcomeContent?: ReactNode }) {
  const { messages, conversations, activeConversationId, sending, send, rateResponse, reset, selectConversation, conversationContext, firstName, setOpen, activeRun, stop } = useAgent()
  const pathname = usePathname()
  const router = useRouter()
  const isMobile = useIsMobile()
  const page = useOptionalCompanyPage()

  function startNewChat() {
    reset()
    if (/^\/admin\/chat\/[^/]+$/.test(pathname ?? "")) {
      if (isMobile) setOpen(true)
      router.push("/admin")
    }
  }

  // Items Gaia made, or the one a chat started beside, show as cards in the conversation.
  // A card opens the item in the standard layout, with this chat carried into its Gaia panel.
  // Inside the Gaia workspace the item opens right there; elsewhere it opens the workspace with this chat.
  const openInPlace = useContext(GaiaOpenItemContext)
  const openItem = useCallback((artifact: ArtifactRef) => {
    onOpenArtifact(artifact)
    if (openInPlace) openInPlace(artifact)
    else if (page && artifact.kind === "document") {
      if (isMobile) setOpen(false)
      router.push(page.sectionHref("documents", { doc: `document:${artifact.id}` }))
    }
    else router.push(artifactPageHref(artifact, activeConversationId || undefined))
  }, [activeConversationId, onOpenArtifact, openInPlace, router, page, isMobile, setOpen])

  // In the workspace, an item Gaia just made, opened or changed opens beside the chat by itself.
  // Only the reply being written now counts; items in older messages wait to be clicked.
  const streaming = useRef<string | null>(null)
  useEffect(() => {
    const last = messages.at(-1)
    if (sending) {
      if (last?.role === "assistant") streaming.current = last.id
      return
    }
    if (!last || last.id !== streaming.current) return
    streaming.current = null
    const latest = last.artifacts?.at(-1)
    if (latest && openInPlace && latest.id !== activeArtifactId) {
      onOpenArtifact(latest)
      openInPlace(latest)
    }
  }, [messages, sending, openInPlace, onOpenArtifact, activeArtifactId])

  return (
    <>
    {/* A chat started beside a document or invoice, reopened here, shows that item as a card to go back to it. */}
    {conversationContext && (conversationContext.kind === "document" || conversationContext.kind === "invoice") && messages.length > 0 && (
      <div className={cn("shrink-0 pt-2", layout === "page" ? "mx-auto w-full max-w-4xl px-4" : "px-4")}>
        <ArtifactCard artifact={{ kind: conversationContext.kind, id: conversationContext.id, title: conversationContext.title }} onOpen={() => openItem({ kind: conversationContext.kind as "document" | "invoice", id: conversationContext.id, title: conversationContext.title })} />
      </div>
    )}
    <AgentChat
      className={cn("h-0 min-h-0 flex-1", layout === "page" && "mx-auto w-full max-w-4xl")}
      messages={messages}
      conversations={conversations}
      activeConversationId={activeConversationId}
      sending={sending}
      run={activeRun}
      onStop={stop}
      onSend={send}
      onFeedback={rateResponse}
      onSelectConversation={selectConversation}
      onNewChat={startNewChat}
      startingOptions={startingOptions}
      onOpenArtifact={openItem}
      activeArtifactId={activeArtifactId}
      compact={layout === "panel"}
      minimalWelcome={minimalWelcome}
      welcomeContent={welcomeContent}
      firstName={firstName}
    />
    </>
  )
}

/** Who may chat on a company page: its own people and the platform superadmin. */
function useCompanyAccess() {
  const page = useOptionalCompanyPage()
  const { user, appUser, role, loading } = useAuth()
  if (!page) return { allowed: true, page: null, user, appUser, loading, surface: "platform_dashboard" as const }
  const { company, canManageTeam } = page
  // `appUser` can be the client an admin is viewing as, so use the signed-in
  // role for authority, so only a superadmin gets the platform-wide view.
  const isPlatformAdmin = role === "superadmin"
  const isMember = worksAt(appUser, company.id)
  return {
    allowed: isMember || canManageTeam || isPlatformAdmin,
    page,
    user,
    appUser,
    loading,
    surface: isPlatformAdmin ? "platform_dashboard" as const : "client_portal" as const,
  }
}

function GaiaSignIn({ companyName }: { companyName: string }) {
  const { user, appUser, loading } = useAuth()
  const [loginOpen, setLoginOpen] = useState(false)
  return (
    <div className="m-auto max-w-xs px-6 py-10 text-center">
      <GaiaMark className="mx-auto size-10" />
      {loading ? null : user && appUser ? (
        <>
          <p className="mt-4">Gaia is for members of {companyName}</p>
          <p className="mt-2 text-muted-foreground">You&apos;re signed in with an account that isn&apos;t part of this company.</p>
        </>
      ) : (
        <>
          <p className="mt-4">Sign in to use Gaia</p>
          <Button type="button" className="mt-5" onClick={() => setLoginOpen(true)}>
            <LogIn className="size-4" aria-hidden="true" />
            Sign in
          </Button>
        </>
      )}
      <GaiaLoginDialog open={loginOpen} onOpenChange={setLoginOpen} onSignedIn={() => setLoginOpen(false)} companyName={companyName} />
    </div>
  )
}

/**
 * Gaia, wherever it appears. It brings its own conversation (or uses the
 * dashboard's), the New and History buttons, the @ campaign picker, the sign-in
 * gate on company pages and its own sizing. The parent only gives it room:
 * a page or tab of fixed height, or a panel.
 */
/** True inside CompanyGaiaProvider: the company chat is already provided, so a company Gaia joins it. */
const CompanyGaiaContext = createContext(false)
/** Whether the company chat is showing its Conversations screen, shared so Home's Recents can open it in the panel. */
const GaiaHistoryContext = createContext<[boolean, (show: boolean) => void] | null>(null)

/** Show or hide the company chat's Conversations screen from outside it. */
export function useGaiaHistory() {
  return useContext(GaiaHistoryContext)
}

/** Whether the company dashboard's shared Gaia chat is available here (the viewer may chat on this company). */
export function useHasCompanyGaia() {
  return useContext(CompanyGaiaContext)
}

/** Straight after signing up at /gaia: opens the first chat with what they said there. */
function SignupStart({ slug }: { slug?: string }) {
  const { startChat, sending } = useAgent()
  // On mount, before past chats load, so the first chat opens instead of the Gaia chat.
  useEffect(() => {
    const message = slug && readGaiaStart(slug)
    if (message) startChat(message)
  }, [slug, startChat])
  // Kept until it is really sent, so a reload on the way in doesn't lose it.
  useEffect(() => { if (sending) clearGaiaStart() }, [sending])
  return null
}

/**
 * The company dashboard's one Gaia chat, shared by the docked panel, the Home
 * composer and the full Gaia page, so a chat carries on wherever it is opened.
 * Lives in the shell, which stays mounted from page to page.
 */
export function CompanyGaiaProvider({ children }: { children: ReactNode }) {
  const access = useCompanyAccess()
  const history = useState(false)
  if (!access.page || !access.allowed) return <>{children}</>
  const { company } = access.page
  return (
    <AgentProvider key={`company-${company.id}`} hasHome surface={access.surface} companyContext={{ id: company.id, name: company.name }}>
      <CompanyGaiaContext.Provider value={true}>
        <GaiaHistoryContext.Provider value={history}>{children}</GaiaHistoryContext.Provider>
        <SignupStart slug={company.slug} />
      </CompanyGaiaContext.Provider>
    </AgentProvider>
  )
}

export function Gaia({ scope, layout = "page", onClose, closeControl, menuInSidebar = false, className, heading, headerActions, fitToWindow = false }: {
  scope: GaiaScope
  layout?: GaiaLayout
  onClose?: () => void
  closeControl?: ReactNode
  /** New chat and past chats are in the sidebar, so the page drops its own buttons for them. */
  menuInSidebar?: boolean
  className?: string
  /** Replaces the Gaia name in a panel's header, e.g. the open document's title. */
  heading?: ReactNode
  /** Extra buttons before New chat and history. */
  headerActions?: ReactNode
  /** A panel placed in a page (the phone's Home) runs down to the window's bottom, as a page does. */
  fitToWindow?: boolean
}) {
  const access = useCompanyAccess()
  const sharedCompanyChat = useContext(CompanyGaiaContext)
  const sharedHistory = useContext(GaiaHistoryContext)
  const localHistory = useState(false)
  // The company chat's screen is shared (Home can open it); every other Gaia keeps its own.
  const [showHistory, setShowHistory] = scope.kind === "company" && sharedCompanyChat && sharedHistory ? sharedHistory : localHistory
  const pageRef = useRef<HTMLDivElement>(null)

  // A page runs from where it starts down to the bottom of the window, measured
  // rather than guessed, so the composer always sits at the bottom edge.
  useLayoutEffect(() => {
    const element = pageRef.current
    if ((layout !== "page" && !fitToWindow) || !element) return
    const scroller = element.closest("[data-slot=sidebar-inset]")
    const fit = () => {
      const top = element.getBoundingClientRect().top + (scroller?.scrollTop ?? window.scrollY)
      // The page's own bottom margin and padding sit below the frame.
      const main = element.closest("main:not([data-slot])")
      const below = (main ? parseFloat(getComputedStyle(main).paddingBottom) + parseFloat(getComputedStyle(main).marginBottom) : 0)
        // Room the page keeps below itself, e.g. for the phone's bottom bar.
        + (parseFloat(getComputedStyle(element).marginBottom) || 0)
      // Never taller than the room left, however short the window.
      element.style.height = `${Math.max(200, Math.floor(window.innerHeight - top - below - 4))}px`
    }
    fit()
    // Headers, fonts and covers above can settle after the first paint, so fit again whenever the layout moves.
    const frameId = requestAnimationFrame(fit)
    const observer = new ResizeObserver(fit)
    observer.observe(document.body)
    if (element.parentElement) observer.observe(element.parentElement)
    window.addEventListener("resize", fit)
    return () => {
      cancelAnimationFrame(frameId)
      observer.disconnect()
      window.removeEventListener("resize", fit)
    }
  }, [layout, fitToWindow, access.allowed])

  // A chat opened from a card elsewhere (?chat=) carries on in this item's Gaia panel.
  const chatParam = useSearchParams().get("chat") ?? undefined
  // Items open in the standard layout (Gaia beside the item), so the chat only remembers which one it last opened.
  const [artifactId, setArtifactId] = useState<string>()

  const frame = (body: ReactNode) => (
    // A page takes the colour of the page it sits on; a panel is its own card.
    <div ref={pageRef} data-gaia-page={layout === "page" || fitToWindow ? "" : undefined} className={cn("flex min-h-0 flex-col overflow-hidden", layout === "panel" && !fitToWindow && "h-full", layout === "panel" && "bg-card", className)}>
      {body}
    </div>
  )

  // A company's new chat is blank. The greeting is in the Gaia chat.
  const welcomeContent = scope.kind === "company" ? <div /> : layout === "panel" && (
    scope.kind === "app" ? (
      <section className="mx-auto w-full max-w-xl"><GaiaWelcomeHeading detail="How can I help?" /></section>
    ) : null
  )

  // The phone's Home page is the Gaia chat, with no header until another chat is open there.
  const agent = useOptionalAgent()
  const awayFromHome = Boolean(fitToWindow && agent?.home && agent.activeConversationId !== agent.home.id)
  const unseen = Boolean(fitToWindow && agent?.home?.unread && !awayFromHome)
  const openHome = agent?.openHome
  // Other chats open over Home. Closing one shows the Gaia chat again.
  const comeBack = awayFromHome && !agent?.open && !agent?.sending
  useEffect(() => { if (unseen || comeBack) openHome?.() }, [unseen, comeBack, openHome])

  // The chat on its own. Items it makes show as cards that open them in the standard layout.
  const chat = (startingOptions?: string[], chatsInSidebar = menuInSidebar) => showHistory ? (
    <GaiaConversations layout={layout} onBack={() => setShowHistory(false)} onClose={onClose} closeControl={closeControl} />
  ) : (
    <div className="flex min-h-0 flex-1 flex-col">
      {(!chatsInSidebar || awayFromHome) && <GaiaHeader layout={layout} historyInSidebar={scope.kind === "company" && !!sharedCompanyChat} onClose={onClose} closeControl={closeControl} heading={heading} actions={headerActions} onShowHistory={heading ? undefined : () => setShowHistory(true)} />}
      <GaiaConversation layout={layout} startingOptions={startingOptions} onOpenArtifact={(item) => setArtifactId(item.id)} activeArtifactId={artifactId} minimalWelcome={scope.kind === "document" || scope.kind === "invoice"} welcomeContent={welcomeContent} />
    </div>
  )

  if (scope.kind === "app") return frame(chat())

  // Beside an open document: Gaia knows which one it is and can edit it in place.
  if (scope.kind === "document") {
    return (
      <AgentProvider platform={!access.page} companyContext={access.page ? { id: access.page.company.id, name: access.page.company.name } : undefined} key={`document-${scope.document.id}`} documentContext={scope.document} initialConversationId={chatParam}>
        {frame(chat(STARTING_OPTIONS.document))}
      </AgentProvider>
    )
  }

  // Beside an open invoice: Gaia knows which one it is and can edit it in place.
  if (scope.kind === "invoice") {
    return (
      <AgentProvider platform={!access.page} companyContext={access.page ? { id: access.page.company.id, name: access.page.company.name } : undefined} key={`invoice-${scope.invoice.id}`} invoiceContext={scope.invoice} initialConversationId={chatParam}>
        {frame(chat(STARTING_OPTIONS.invoice))}
      </AgentProvider>
    )
  }

  if (!access.page) throw new Error("A company or campaign Gaia needs a company page around it.")
  const { company } = access.page
  if (!access.allowed) {
    return frame(
      <>
        {onClose && <GaiaHeaderStatic onClose={onClose} />}
        <GaiaSignIn companyName={company.name} />
      </>,
    )
  }

  // In the company dashboard the chat is already provided by the shell: join it.
  if (scope.kind === "company" && sharedCompanyChat) return frame(chat(STARTING_OPTIONS.company))

  return (
    <AgentProvider
      key={scope.kind === "campaign" ? `campaign-${scope.campaign.id}` : `company-${company.id}`}
      surface={access.surface}
      companyContext={{ id: company.id, name: company.name }}
      campaignContext={scope.kind === "campaign" ? scope.campaign : undefined}
    >
      {frame(chat(STARTING_OPTIONS[scope.kind]))}
    </AgentProvider>
  )
}

/** The header for a signed-out panel, which has no chats to list. */
function GaiaHeaderStatic({ onClose }: { onClose: () => void }) {
  return (
    <div className="shrink-0">
      <div aria-hidden="true" className="mx-auto mt-2 h-1 w-9 rounded-full bg-muted-foreground/25 md:hidden" />
      <div className="flex h-14 items-center justify-between gap-2 px-3">
        <button type="button" onClick={onClose} aria-label="Close Gaia" title="Close Gaia" className={roundButton}>
          <X className="size-4" aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
          Gaia
        </div>
        <span className="size-9 shrink-0" aria-hidden="true" />
      </div>
    </div>
  )
}
