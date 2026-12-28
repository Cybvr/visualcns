"use client"

import type { ChatModel } from "@/lib/agent/models"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react"

import { useAuth } from "@/components/auth-provider"
import { toast } from "sonner"
import { FLOW_STEPS } from "@/lib/marketing-flow"
import { keepNotificationsOn } from "@/lib/gaia-reply-notification"
import { withLaterMessages } from "@/lib/gaia-later"
import { notifyGaiaReply } from "@/lib/gaia-reply-notification"


/** One field in an inline form the agent asks the user to fill in. */
export type AgentFormField = {
  id: string
  label: string
  type: "text" | "textarea" | "number" | "date" | "select"
  options?: string[] | null
  placeholder?: string | null
  required?: boolean | null
}

export type AgentForm = {
  title: string
  fields: AgentFormField[]
}

/** A non-image file the user attached: PDFs the model can read, plus other docs it can only file. */
export type AgentFile = {
  name: string
  url: string
  mimeType?: string
}

/** A record explicitly selected from the composer with an @ mention. */
export type AgentMention = {
  type: "campaign"
  id: string
  label: string
  companyId: string
}

export type AgentMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  /** The user's rating of an assistant response. */
  feedback?: "positive" | "negative"
  /** Storage URLs of images the user attached to this message. */
  images?: string[]
  /** Non-image files (PDFs, Word, Excel…) attached to this message. */
  files?: AgentFile[]
  /** Exact workspace records selected in the composer, kept separate from display text. */
  mentions?: AgentMention[]
  /** Present when the agent answered and then asked for details as a form. */
  form?: AgentForm
  /** A checklist the agent wants approved before it does a big job. */
  plan?: AgentPlan
  /** Buttons under the question, for answering with a click. */
  choices?: AgentChoices
  /** The Marketing step this reply ran, shown as a small label above it. */
  runStep?: AgentRunStep
  /** Sent by the chat itself, e.g. to carry a Marketing run on. Kept in the history, not shown. */
  hidden?: boolean
  /** A Marketing run the agent wants confirmed; Start opens the Marketing page and runs it there. */
  marketingRun?: AgentMarketingRun
  /** What the agent did while working, e.g. "Reading Falcon's records". */
  steps?: string[]
  /** A Marketing run in order: what Gaia said and what it did. Shown in full instead of `steps`. */
  trail?: AgentTrailItem[]
  /** Documents the agent made in this reply, opened beside the chat. */
  artifacts?: AgentArtifact[]
  /** A change made outside the chat, shown as a small line. */
  note?: boolean
  /** Who was writing, in a task's chat that several people share. */
  author?: { uid: string; name: string }
  /** A button under the message that opens a page, e.g. Open in Marketing. */
  link?: { label: string; href: string }
  /** Buttons under the message that open pages; `external` ones open in a new tab. */
  links?: { label: string; href: string; external?: boolean }[]
  prompts?: string[]
  /** Gaia's opening message, which starts the chat: no rating or retry under it. */
  intro?: boolean
}

/** A document Gaia made, which opens beside the chat like an artifact. */
export type AgentArtifact = { kind: "document" | "invoice" | "contract"; id: string; title: string }

export type AgentPlan = {
  title: string
  steps: string[]
}

export type AgentMarketingRun = { website: string }

/** A line of a Marketing run: what Gaia says, or something it is doing, did, or couldn't do. */
export type AgentTrailItem = { kind: "say" | "doing" | "did" | "failed"; text: string }

/** A step of a Marketing run. Its results are read from the campaign. `more` means the run went on to the next step. */
export type AgentRunStep = { number: number; title: string; ok: boolean; projectId?: string; more?: boolean }

/** Answers to pick from under Gaia's question. With multiple, several are picked and then sent together. */
export type AgentChoices = { options: string[]; multiple?: boolean }

/** Matches FORM_MARKER in the agent route. */
const FORM_MARKER = "\n␞::ngai-form::"

/** Match the markers in the agent route. */
const PLAN_MARKER = "\n␞::ngai-plan::"
const CHOICES_MARKER = "\n␞::ngai-choices::"
const RUN_MARKER = "\n␞::ngai-run::"

/** A campaign being run on the server from this chat, and what it is doing now. */
export type AgentCampaignRun = { id: string; label: string; /** Its results are cards with pictures. */ cards?: boolean; /** The cards are up, and their pictures are being made. */ pictures?: boolean }

/** Takes the campaign run this reply started off the end. */
function splitRun(raw: string): { rest: string; run?: AgentCampaignRun } {
  const at = raw.indexOf(RUN_MARKER)
  if (at === -1) return { rest: raw }
  const rest = raw.slice(0, at)
  try {
    const spec = JSON.parse(raw.slice(at + RUN_MARKER.length))
    if (spec && typeof spec.id === "string" && typeof spec.label === "string") return { rest, run: { id: spec.id, label: spec.label, ...(spec.cards === true ? { cards: true } : {}), ...(spec.pictures === true ? { pictures: true } : {}) } }
  } catch {
    // Still streaming, or cut short.
  }
  return { rest }
}
const STEP_MARKER = "␞::ngai-step::"
const SAY_MARKER = "␞::ngai-say::"
const ANSWER_MARKER = "␞::ngai-answer::"
/** Gaia labelled the chat a task, because it will write there later. */
const TASK_MARKER = "␞::ngai-task::"
const ARTIFACT_MARKER = "\n␞::ngai-artifacts::"
const MARKETING_MARKER = "\n␞::ngai-marketing::"

/** Takes a Marketing run to confirm off the end of the reply. */
function splitMarketingRun(raw: string): { rest: string; marketingRun?: AgentMarketingRun } {
  const at = raw.indexOf(MARKETING_MARKER)
  if (at === -1) return { rest: raw }
  try {
    const spec = JSON.parse(raw.slice(at + MARKETING_MARKER.length))
    if (spec && typeof spec.website === "string" && spec.website) return { rest: raw.slice(0, at), marketingRun: { website: spec.website } }
  } catch {
    // Still streaming, or cut short: hide it until it is whole.
  }
  return { rest: raw.slice(0, at) }
}
const ARTIFACT_KINDS = ["document", "invoice", "contract"]

/** Takes the list of documents made this turn off the end of the reply. */
function splitArtifacts(raw: string): { rest: string; artifacts?: AgentArtifact[] } {
  const at = raw.indexOf(ARTIFACT_MARKER)
  if (at === -1) return { rest: raw }
  try {
    const list: unknown = JSON.parse(raw.slice(at + ARTIFACT_MARKER.length))
    const artifacts = Array.isArray(list)
      ? list.filter((item): item is AgentArtifact => Boolean(item) && ARTIFACT_KINDS.includes(item.kind) && typeof item.id === "string")
      : []
    return { rest: raw.slice(0, at), artifacts: artifacts.length ? artifacts : undefined }
  } catch {
    // Still streaming, or cut short: hide the list until it is whole.
    return { rest: raw.slice(0, at) }
  }
}

/** Splits the assistant's reply into its visible text and any trailing form, plan or choices spec. */
function splitForm(raw: string): { text: string; form?: AgentForm; plan?: AgentPlan; choices?: AgentChoices } {
  const found = ([FORM_MARKER, PLAN_MARKER, CHOICES_MARKER] as const)
    .map((marker) => ({ marker, at: raw.indexOf(marker) }))
    .filter((item) => item.at !== -1)
    .sort((a, b) => a.at - b.at)[0]
  if (!found) return { text: raw }
  const { marker, at } = found
  const text = raw.slice(0, at)
  try {
    const spec = JSON.parse(raw.slice(at + marker.length))
    if (marker === FORM_MARKER && spec && Array.isArray(spec.fields) && spec.fields.length) return { text, form: spec as AgentForm }
    if (marker === PLAN_MARKER && spec && Array.isArray(spec.steps) && spec.steps.length) return { text, plan: spec as AgentPlan }
    if (marker === CHOICES_MARKER && spec && Array.isArray(spec.options)) {
      const options = spec.options.filter((option: unknown): option is string => typeof option === "string" && Boolean(option.trim())).slice(0, 12)
      if (options.length) return { text, choices: { options, ...(spec.multiple ? { multiple: true } : {}) } }
    }
  } catch {
    // A truncated or malformed spec just leaves the text on its own.
  }
  return { text }
}

/** A Marketing run's lines, in the order they came. Undefined for any other reply. */
function readTrail(head: string): AgentTrailItem[] | undefined {
  if (!head.includes(SAY_MARKER)) return undefined
  const trail: AgentTrailItem[] = []
  const settle = () => { const last = trail[trail.length - 1]; if (last?.kind === "doing") last.kind = "did" }
  for (const [, kind, text] of head.matchAll(/␞::ngai-(step|say)::([^\n]*)\n/g)) {
    if (!text) continue
    settle()
    trail.push({ kind: kind === "say" ? "say" : "doing", text })
  }
  return trail
}

/** Pulls the progress lines out of the stream, and the answer once it starts. */
function splitStream(raw: string): { steps: string[]; trail?: AgentTrailItem[]; answer: string } {
  const at = raw.indexOf(ANSWER_MARKER)
  const head = at === -1 ? raw : raw.slice(0, at)
  const steps = [...head.matchAll(/␞::ngai-step::([^\n]*)\n/g)].map((match) => match[1]).filter(Boolean)
  const trail = readTrail(head)
  if (at !== -1) return { steps, trail: trail?.map((item) => item.kind === "doing" ? { ...item, kind: "did" as const } : item), answer: raw.slice(at + ANSWER_MARKER.length) }
  // An older server sends the answer on its own, with no markers.
  return { steps, trail, answer: head.includes("␞::ngai-") ? "" : raw }
}

/** The document or invoice a chat was started beside. It travels with the chat. */
/** What a chat is about. "marketing" is a Marketing run: its id is the company's, its title the website. */
export type AgentChatContext = { kind: "document" | "invoice" | "marketing"; id: string; title: string }

function validChatContext(value: unknown): AgentChatContext | undefined {
  if (!value || typeof value !== "object") return undefined
  const { kind, id, title } = value as Record<string, unknown>
  if ((kind !== "document" && kind !== "invoice" && kind !== "marketing") || typeof id !== "string" || !id) return undefined
  return { kind, id, title: typeof title === "string" ? title : "" }
}

export type AgentConversation = {
  id: string
  title: string
  messages: AgentMessage[]
  updatedAt?: number
  context?: AgentChatContext
  /** You asked Gaia to do something here, now or later. Listed on the Tasks page rather than with the chats. */
  task?: boolean
  /** Gaia wrote here by itself and you haven't opened it since. */
  unread?: boolean
  /** A campaign Gaia is running from here now. */
  run?: AgentCampaignRun
}

type SendOptions = { hidden?: boolean; skipOpening?: boolean; task?: boolean }

interface AgentContextValue {
  model: ChatModel
  setModel: (model: ChatModel) => void
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
  messages: AgentMessage[]
  conversations: AgentConversation[]
  conversationsLoading: boolean
  activeConversationId: string
  sending: boolean
  firstName: string
  send: (text: string, images?: string[], files?: AgentFile[], mentions?: AgentMention[], options?: SendOptions) => void
  /** Gaia's first message for a new chat. Shown while the chat is empty, and saved as the chat's first message once you reply. */
  opening: AgentMessage | null
  setOpening: (message: AgentMessage | null) => void
  rateResponse: (messageId: string, feedback: AgentMessage["feedback"] | null) => void
  reset: () => void
  selectConversation: (id: string) => void
  deleteConversations: (ids: string[]) => Promise<void>
  /** The open chat's document or invoice, when this chat isn't already beside it. */
  conversationContext: AgentChatContext | null
  /** Tells the chat which document or invoice is open beside it, or null when none is. */
  setItemContext: (context: AgentChatContext | null) => void
  renameConversation: (id: string, title: string) => void
  /** Adds messages to a chat by id without asking the model, making the chat if it is new. A Marketing run writes itself down this way. */
  appendToConversation: (id: string, title: string, lines: Omit<AgentMessage, "id">[], context?: AgentChatContext) => void
  /** The campaign running from the open chat, if any. */
  activeRun: AgentCampaignRun | null
  /** Stops the reply being written, or the campaign once the step being done now is saved. */
  stop: () => Promise<void>
  /** Opens a new chat and sends its first message, e.g. the Marketing page's Start. With task, the chat is labelled a task. */
  startChat: (text: string, options?: { task?: boolean }) => void
}

const AgentContext = createContext<AgentContextValue | null>(null)
const MAX_HISTORY_MESSAGES = 100
const NEW_CHAT_TITLE = "New chat"

function messageId(nextId: MutableRefObject<number>): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `${Date.now()}-${nextId.current++}`
}

function validMentions(value: unknown): AgentMention[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((mention): mention is AgentMention => Boolean(
      mention
      && mention.type === "campaign"
      && typeof mention.id === "string"
      && typeof mention.label === "string"
      && typeof mention.companyId === "string",
    ))
    .map((mention) => ({
      type: "campaign",
      id: mention.id.slice(0, 200),
      label: mention.label.slice(0, 200),
      companyId: mention.companyId.slice(0, 200),
    }))
}

function restoreChat(chat: AgentConversation): AgentConversation {
  const stored: unknown = chat.messages
  const chatMessages = Array.isArray(stored)
    ? stored
        .filter((message): message is { id: string | number; role: "user" | "assistant"; content: string; images?: string[]; files?: AgentFile[]; mentions?: AgentMention[] } =>
          Boolean(message) &&
          (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string" &&
          !(message.role === "assistant" && !message.content.trim()),
        )
        .slice(-MAX_HISTORY_MESSAGES)
        .map((message) => ({ ...message, id: String(message.id), ...(Array.isArray(message.images) ? { images: message.images.filter((url): url is string => typeof url === "string") } : {}), ...(Array.isArray(message.files) ? { files: message.files.filter((file): file is AgentFile => Boolean(file) && typeof file.url === "string" && typeof file.name === "string") } : {}), ...(validMentions(message.mentions).length ? { mentions: validMentions(message.mentions) } : {}) }))
    : []
  return { id: chat.id, title: chat.title || NEW_CHAT_TITLE, messages: chatMessages, updatedAt: chat.updatedAt, context: validChatContext(chat.context), ...(chat.task ? { task: true } : {}), ...(chat.unread ? { unread: true } : {}), ...(chat.run ? { run: chat.run } : {}) }
}

/** `surface` picks which Gaia the server runs; context keeps a company-page chat focused on that company. */
export function AgentProvider(props: Parameters<typeof WorkspaceAgent>[0]) {
  const { user, isViewingAs, isAdmin } = useAuth()
  const key = JSON.stringify([user?.uid, isAdmin, isViewingAs, props.companyContext?.id])
  return <WorkspaceAgent key={key} {...props} />
}

function WorkspaceAgent({
  platform = false,
  children,
  surface = "platform_dashboard",
  companyContext,
  campaignContext,
  documentContext: documentContextProp,
  invoiceContext: invoiceContextProp,
  initialConversationId,
}: {
  platform?: boolean
  /** Opens this chat once the chats load, e.g. one carried over from the main chat. */
  initialConversationId?: string
  children: ReactNode
  surface?: "platform_dashboard" | "client_portal"
  companyContext?: { id: string; name: string }
  /** Opened inside one campaign, so "this campaign" means that one. */
  campaignContext?: { id: string; title: string }
  /** Open beside a document, so "this document" means that one. */
  documentContext?: { id: string; title: string }
  /** Open beside an invoice, so "this invoice" means that one. */
  invoiceContext?: { id: string; title: string }
}) {
  const { appUser, user, isAdmin, isViewingAs } = useAuth()
  const [model, setModel] = useState<ChatModel>("gaia")
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<AgentMessage[]>([])
  const [opening, setOpening] = useState<AgentMessage | null>(null)
  const [conversations, setConversations] = useState<AgentConversation[]>([])
  const [conversationsLoading, setConversationsLoading] = useState(true)
  const [activeConversationId, setActiveConversationId] = useState("")
  const [sending, setSending] = useState(false)
  // The item open beside the shared chat (in the Gaia workspace). A provider made for one item passes it as a prop instead.
  const [itemContext, setItemContext] = useState<AgentChatContext | null>(null)
  const documentContext = useMemo(() => documentContextProp ?? (itemContext?.kind === "document" ? { id: itemContext.id, title: itemContext.title } : undefined), [documentContextProp, itemContext])
  const invoiceContext = useMemo(() => invoiceContextProp ?? (itemContext?.kind === "invoice" ? { id: itemContext.id, title: itemContext.title } : undefined), [invoiceContextProp, itemContext])
  // Read when a reply ends, so a change made while Gaia works still counts.
  const notifyReplies = useRef(false)
  notifyReplies.current = !isViewingAs && appUser?.gaiaNotifications?.replies?.inApp === true
  const nextId = useRef(1)
  const [queued, setQueued] = useState<{ text: string; task: boolean } | null>(null)
  const companyId = companyContext?.id
  const canUsePlatform = platform && isAdmin && !companyContext
  const enabled = !!user && !isViewingAs && (!!companyId || canUsePlatform)
  const requestHistory = useCallback(async (action: string, fields: Record<string, unknown> = {}) => {
    if (!user || !enabled) throw new Error("Chat history unavailable")
    const response = await fetch("/api/agent/history", {
      method: "POST",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...fields, action, workspace: canUsePlatform ? "platform" : "company", companyId }),
    })
    if (!response.ok) throw new Error("Unable to access chat history")
    return response.json()
  }, [enabled, user, canUsePlatform, companyId])

  /** The newest change seen from the server, by its clock, so a look for news asks only for what came after. */
  const seenUntil = useRef(0)
  useEffect(() => {
    if (!enabled) { setConversationsLoading(false); return }
    let active = true
    void requestHistory("list").then((rows: AgentConversation[]) => {
      if (!active) return
      const restored = rows.map(restoreChat)
      seenUntil.current = Math.max(1, ...restored.map(row => row.updatedAt ?? 0))
      setConversations(current => [...current, ...restored.filter(row => !current.some(chat => chat.id === row.id))])
    }).catch(() => {
      if (active) toast.error("Couldn't load Gaia conversations.")
    }).finally(() => { if (active) setConversationsLoading(false) })
    return () => { active = false }
  }, [enabled, requestHistory])

  // Serialize saves so the pending message cannot overwrite a completed reply.
  const writes = useRef(Promise.resolve())
  const displayName = appUser?.displayName || appUser?.company || user?.displayName || "there"
  const firstName = displayName.split(" ")[0]

  const trackEvent = useCallback((type: "agent_opened" | "message_sent" | "record_opened" | "human_handoff", metadata?: Record<string, unknown>) => {
    if (!user) return
    void user.getIdToken().then((token) => fetch("/api/agent/events", {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ type, surface, metadata }),
    })).catch(() => undefined)
  }, [surface, user])

  useEffect(() => {
    if (open) trackEvent("agent_opened")
  }, [open, trackEvent])

  const persistConversation = useCallback(
    (conversation: AgentConversation) => {
      if (!user?.uid) return
      if (!enabled) return
      writes.current = writes.current.then(async () => {
        await requestHistory("save", { ...conversation, messages: conversation.messages.slice(-MAX_HISTORY_MESSAGES) })
      }).catch(() => { toast.error("Couldn't save this conversation.") })
    },
    [user?.uid, enabled, requestHistory],
  )

  const rememberConversation = useCallback(
    (conversation: AgentConversation) => {
      const updated = { ...conversation, updatedAt: Date.now() }
      setConversations((current) => {
        // The labels stay, whoever is saving, and so does a message Gaia sent in the meantime.
        const known = current.find((item) => item.id === conversation.id)
        const next = known ? { ...updated, messages: withLaterMessages(updated.messages, known.messages), ...(known.task ? { task: true } : {}), ...(known.unread ? { unread: true } : {}), run: known.run } : updated
        return [next, ...current.filter((item) => item.id !== conversation.id)]
      })
      persistConversation(updated)
    },
    [persistConversation],
  )

  /** The reply being written, so it can be stopped. */
  const reply = useRef<AbortController | null>(null)
  const send = useCallback(
    (text: string, images?: string[], files?: AgentFile[], mentions?: AgentMention[], options?: SendOptions) => {
      const content = text.trim()
      const attachments = (images ?? []).filter((url) => typeof url === "string" && url)
      const fileAttachments = (files ?? []).filter((file) => file && typeof file.url === "string" && file.url && typeof file.name === "string")
      const selectedMentions = validMentions(mentions).filter(item => !companyId || item.companyId === companyId)
      const currentUser = user
      if ((!content && !attachments.length && !fileAttachments.length) || sending || !currentUser) return
      trackEvent("message_sent", { hasAttachments: attachments.length > 0 || fileAttachments.length > 0 })

      const userMessage: AgentMessage = {
        id: messageId(nextId),
        role: "user",
        content,
        ...(attachments.length ? { images: attachments } : {}),
        ...(fileAttachments.length ? { files: fileAttachments } : {}),
        ...(selectedMentions.length ? { mentions: selectedMentions } : {}),
        ...(options?.hidden ? { hidden: true } : {}),
      }
      const assistantId = messageId(nextId)
      // A new chat starts with Gaia's opening message, so it stays at the top and Gaia knows what it said.
      const lead = !messages.length && opening && !options?.hidden && !options?.skipOpening ? [opening] : []
      const history = [...lead, ...messages, userMessage]
      const conversationId = activeConversationId || messageId(nextId)
      const existing = conversations.find((conversation) => conversation.id === conversationId)
      const fallbackTitle = content.slice(0, 56) || (fileAttachments.length ? fileAttachments[0].name : "Shared a file")
      const title = existing?.title && existing.title !== NEW_CHAT_TITLE ? existing.title : fallbackTitle
      const pending = [...history, { id: assistantId, role: "assistant" as const, content: "" }]
      // Beside a document or invoice, the chat remembers it; reopened elsewhere, it still points there.
      const context: AgentChatContext | undefined = documentContext
        ? { kind: "document", ...documentContext }
        : invoiceContext
          ? { kind: "invoice", ...invoiceContext }
          : existing?.context
      const sentDocumentContext = documentContext ?? (context?.kind === "document" ? { id: context.id, title: context.title } : undefined)
      const sentInvoiceContext = invoiceContext ?? (context?.kind === "invoice" ? { id: context.id, title: context.title } : undefined)
      const remember = (list: AgentMessage[]) => rememberConversation({ id: conversationId, title, messages: list, ...(context ? { context } : {}), ...(options?.task ? { task: true } : {}) })

      setActiveConversationId(conversationId)
      setMessages(pending)
      remember(history)
      setSending(true)

      // A plan lives outside the text, so spell it out for the model to follow on "go ahead".
      // Documents it made are named too, so "change that document" finds the right one.
      const payload = history.map(({ id, role, content: c, images: im, files: fl, mentions: mn, plan, marketingRun, runStep, artifacts: made, note, links, prompts }) => ({
        role,
        content: [
          note ? (id.startsWith("run-") ? c : `Settings change: ${c}`) : plan ? `${c}\n\nProposed plan: ${plan.title}\n${plan.steps.map((item, index) => `${index + 1}. ${item}`).join("\n")}` : c,
          runStep && FLOW_STEPS[runStep.number - 1] ? `Campaign step "${FLOW_STEPS[runStep.number - 1].key}" ${runStep.ok ? "done" : "not done"}${runStep.projectId ? `, campaign id ${runStep.projectId}` : ""}.` : "",
          marketingRun ? `Offered a Marketing run for ${marketingRun.website}, with a Start button that opens the Marketing page to run it.` : "",
          made?.length ? `Created: ${made.map((item) => `${item.kind} "${item.title}" (id ${item.id})`).join(", ")}` : "",
          prompts?.length ? `Suggested replies: ${prompts.join(", ")}.` : "",
          links?.length ? `Buttons under this message: ${links.map((item) => item.label).join(", ")}.` : "",
        ].filter(Boolean).join("\n\n"),
        ...(im?.length ? { images: im } : {}),
        ...(fl?.length ? { files: fl } : {}),
        ...(mn?.length ? { mentions: mn } : {}),
      }))

      void (async () => {
        // A Marketing run that carries on by itself notifies once, at its end.
        let carriesOn = false
        let written = ""
        const abort = new AbortController()
        reply.current = abort
        try {
          const response = await fetch("/api/agent", {
            method: "POST",
            signal: abort.signal,
            headers: { "content-type": "application/json", Authorization: `Bearer ${await currentUser.getIdToken()}` },
            body: JSON.stringify({ model, messages: payload, firstName, surface, companyContext, campaignContext, documentContext: sentDocumentContext, invoiceContext: sentInvoiceContext, ...(enabled ? { conversationId } : {}), page: window.location.pathname, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
          })

          if (!response.ok || !response.body) {
            // Out of credits, or an email address still to verify: the server says which.
            const problem = response.status === 402 ? ((await response.json().catch(() => ({}))) as { error?: string }).error : ""
            const message = problem ? problem
              : response.status === 503
                ? "Gaia is unavailable. Please contact support."
                : "Sorry, I could not respond just now. Please try again."
            const failed = [...history, { id: assistantId, role: "assistant" as const, content: message }]
            setMessages(failed)
            remember(failed)
            return
          }

          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let acc = ""
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            acc += decoder.decode(value, { stream: true })
            // Show progress lines as they land, and hide any trailing form or plan spec.
            const live = splitStream(acc)
            const visible = splitForm(splitMarketingRun(splitRun(splitArtifacts(live.answer).rest).rest).rest).text
            written = visible
            setMessages((current) =>
              current.map((m) => (m.id === assistantId ? { ...m, content: visible, steps: live.steps, ...(live.trail ? { trail: live.trail } : {}) } : m)),
            )
          }
          const { steps, trail, answer } = splitStream(acc)
          const labelled = acc.slice(0, Math.max(0, acc.indexOf(ANSWER_MARKER))).includes(TASK_MARKER)
          const { rest: withoutArtifacts, artifacts } = splitArtifacts(answer)
          const { rest: withoutRun, run } = splitRun(withoutArtifacts)
          const { rest, marketingRun } = splitMarketingRun(withoutRun)
          const { text, form, plan, choices } = splitForm(rest)
          acc = text.trim() ? text : plan ? "Here's what I'll do." : marketingRun ? "Ready when you are." : "I did not catch that. Could you rephrase?"
          const completed = [...history, { id: assistantId, role: "assistant" as const, content: acc, ...(trail ? { trail } : steps.length ? { steps } : {}), ...(form ? { form } : {}), ...(plan ? { plan } : {}), ...(choices ? { choices } : {}), ...(marketingRun ? { marketingRun } : {}), ...(artifacts ? { artifacts } : {}) }]
          setMessages(completed)
          remember(completed)
          // The server labelled it already; this shows it at once.
          if (labelled) setConversations((current) => current.map((chat) => chat.id === conversationId ? { ...chat, task: true } : chat))
          if (run) {
            // It says when it's done itself.
            carriesOn = true
            setConversations((current) => current.map((chat) => chat.id === conversationId ? { ...chat, run } : chat))
          }
        } catch {
          const failed = [...history, { id: assistantId, role: "assistant" as const, content: abort.signal.aborted ? written.trim() || "Stopped." : "Something went wrong reaching the assistant." }]
          if (abort.signal.aborted) carriesOn = true
          setMessages(failed)
          remember(failed)
        } finally {
          setSending(false)
          if (!carriesOn && notifyReplies.current) void notifyGaiaReply(conversationId, title)
        }
      })()
    },
    [model, messages, opening, sending, firstName, activeConversationId, conversations, rememberConversation, user, surface, companyContext, campaignContext, documentContext, invoiceContext, trackEvent, enabled],
  )

  // The latest chats and open chat, for writes that land while a step is still running.
  const conversationsRef = useRef(conversations)
  conversationsRef.current = conversations
  const activeIdRef = useRef(activeConversationId)
  activeIdRef.current = activeConversationId
  const loadingRef = useRef(conversationsLoading)
  loadingRef.current = conversationsLoading

  const appendToConversation = useCallback((id: string, title: string, lines: Omit<AgentMessage, "id">[], context?: AgentChatContext) => {
    if (!id || !lines.length || !user?.uid) return
    const existing = conversationsRef.current.find((conversation) => conversation.id === id)
    // An older chat that hasn't loaded yet would be overwritten; only a new chat (with its context) can start before then.
    if (!existing && loadingRef.current && !context) return
    const chatContext = context ?? existing?.context
    const updated: AgentConversation = {
      id,
      title: existing?.title ?? title,
      messages: [...(existing?.messages ?? []), ...lines.map((line) => ({ ...line, id: messageId(nextId) }))],
      ...(chatContext ? { context: chatContext } : {}),
    }
    conversationsRef.current = [updated, ...conversationsRef.current.filter((conversation) => conversation.id !== id)]
    if (activeIdRef.current === id) setMessages(updated.messages)
    rememberConversation(updated)
  }, [rememberConversation, user?.uid])

  const rateResponse = useCallback((messageId: string, feedback: AgentMessage["feedback"] | null) => {
    if (!activeConversationId || sending) return
    const conversation = conversations.find((item) => item.id === activeConversationId)
    if (!conversation) return
    const updated = messages.map((message) => {
      if (message.id !== messageId || message.role !== "assistant") return message
      const next = { ...message }
      if (feedback) next.feedback = feedback
      else delete next.feedback
      return next
    })
    setMessages(updated)
    rememberConversation({ ...conversation, messages: updated })
  }, [activeConversationId, conversations, messages, rememberConversation, sending])

  const reset = useCallback(() => {
    // A new chat is only persisted once the user sends the first message.
    // Keeping the id empty preserves the welcome state without creating a blank record.
    setActiveConversationId("")
    setMessages([])
  }, [])

  /** Clears the unread mark, here and on the server. */
  const markRead = useCallback((id: string) => {
    setConversations((current) => current.map((chat) => chat.id === id && chat.unread ? { ...chat, unread: false } : chat))
    void requestHistory("read", { id }).catch(() => undefined)
  }, [requestHistory])

  // Every minute while the page is in view, and on coming back to it: anything Gaia sent by itself.
  const sendingRef = useRef(sending)
  sendingRef.current = sending
  const looking = useRef(false)
  const watches = enabled && !!companyId && !campaignContext && !documentContextProp && !invoiceContextProp
  const lookForNews = useCallback(async () => {
    if (document.visibilityState !== "visible" || sendingRef.current || looking.current || !seenUntil.current) return
    looking.current = true
    try {
      const rows = (await requestHistory("updates", { since: seenUntil.current }) as AgentConversation[]).map(restoreChat)
      // A reply started meanwhile; the same news comes at the next look.
      if (!rows.length || sendingRef.current) return
      seenUntil.current = Math.max(seenUntil.current, ...rows.map((row) => row.updatedAt ?? 0))
      setConversations((current) => {
        const known = new Map(current.map((chat) => [chat.id, chat]))
        const changed = rows.map((row) => {
          const mine = known.get(row.id)
          // What was written here is kept; only what Gaia added by itself is taken in.
          return mine ? { ...mine, updatedAt: row.updatedAt, messages: withLaterMessages(mine.messages, row.messages), task: mine.task || row.task, unread: row.unread, run: row.run } : row
        })
        const ids = new Set(changed.map((chat) => chat.id))
        return [...changed, ...current.filter((chat) => !ids.has(chat.id))]
      })
      const open = rows.find((row) => row.id === activeIdRef.current)
      if (open) setMessages((current) => withLaterMessages(current, open.messages))
    } catch {
      // Tried again at the next look.
    } finally {
      looking.current = false
    }
  }, [requestHistory])
  // Closer together while a campaign runs, so its results show as they land.
  const running = enabled && !!companyId && conversations.some((chat) => chat.run)
  useEffect(() => {
    if (!watches && !running) return
    const look = () => void lookForNews()
    const timer = window.setInterval(look, running ? 5_000 : 60_000)
    document.addEventListener("visibilitychange", look)
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", look) }
  }, [watches, running, lookForNews])
  // A message that lands in the chat you have open is read already.
  const openChatUnread = (open || sending) && conversations.some((chat) => chat.id === activeConversationId && chat.unread)
  useEffect(() => { if (openChatUnread) markRead(activeConversationId) }, [openChatUnread, activeConversationId, markRead])

  const selectConversation = useCallback((id: string) => {
    const conversation = conversations.find((item) => item.id === id)
    if (!conversation) return
    setActiveConversationId(id)
    setMessages(conversation.messages)
    if (conversation.unread) markRead(id)
  }, [conversations, markRead])
  const activeRun = conversations.find((chat) => chat.id === activeConversationId)?.run ?? null
  const stop = useCallback(async () => {
    if (sendingRef.current) {
      reply.current?.abort()
      return
    }
    const id = activeIdRef.current
    await requestHistory("stop-run", { id })
    setConversations((current) => current.map((chat) => chat.id === id ? { ...chat, run: undefined } : chat))
    void lookForNews()
  }, [requestHistory, lookForNews])

  // This browser is signed up again on each visit, as browsers drop it now and then.
  useEffect(() => { if (user && notifyReplies.current) void keepNotificationsOn(user) }, [user, appUser?.gaiaNotifications?.replies?.inApp])

  // A notification opens the chat it is about: by message when the app is open, by ?gaia= when it isn't.
  const [toOpen, setToOpen] = useState("")
  useEffect(() => {
    const url = new URL(window.location.href)
    const linked = url.searchParams.get("gaia")
    if (linked) {
      setToOpen(linked)
      url.searchParams.delete("gaia")
      window.history.replaceState(window.history.state, "", url)
    }
    if (!("serviceWorker" in navigator)) return
    const hear = (event: MessageEvent) => { if (event.data?.kind === "open-chat" && typeof event.data.chatId === "string") setToOpen(event.data.chatId) }
    navigator.serviceWorker.addEventListener("message", hear)
    return () => navigator.serviceWorker.removeEventListener("message", hear)
  }, [])
  useEffect(() => {
    if (!toOpen || conversationsLoading || sending) return
    setToOpen("")
    if (!conversations.some((chat) => chat.id === toOpen)) return
    selectConversation(toOpen)
    setOpen(true)
    void lookForNews()
  }, [toOpen, conversationsLoading, sending, conversations, selectConversation, lookForNews])

  const deleteConversations = useCallback(async (ids: string[]) => {
    if (!user?.uid || ids.length === 0) return
    if (sending && ids.includes(activeConversationId)) {
      throw new Error("Wait for the current response to finish before deleting this chat.")
    }

    await writes.current
    const results = await Promise.allSettled(ids.map(id => requestHistory("delete", { id })))
    const deleted = new Set(ids.filter((_, index) => results[index].status === "fulfilled"))
    if (deleted.size > 0) {
      setConversations((current) => current.filter((chat) => !deleted.has(chat.id)))
      if (deleted.has(activeConversationId)) reset()
    }
    if (results.some((result) => result.status === "rejected")) {
      throw new Error("Some chats could not be deleted. Please try again.")
    }
  }, [user?.uid, sending, activeConversationId, requestHistory, reset])
  const startChat = useCallback((text: string, options?: { task?: boolean }) => {
    setActiveConversationId("")
    setMessages([])
    setOpen(true)
    setQueued({ text, task: options?.task === true })
  }, [])
  useEffect(() => {
    if (!queued || sending || conversationsLoading || activeConversationId) return
    setQueued(null)
    send(queued.text, undefined, undefined, undefined, { skipOpening: true, task: queued.task })
  }, [queued, sending, conversationsLoading, activeConversationId, send])
  const toggle = useCallback(() => setOpen((current) => !current), [])
  const renameConversation = useCallback((id: string, title: string) => {
    const conversation = conversations.find((item) => item.id === id)
    if (conversation) rememberConversation({ ...conversation, title })
  }, [conversations, rememberConversation])

  // Beside a document or invoice, carry on the chat you came from, or else the latest one about this item.
  const picked = useRef(false)
  useEffect(() => {
    if (picked.current || conversationsLoading) return
    picked.current = true
    const item = documentContext ?? invoiceContext
    const kind = documentContext ? "document" : "invoice"
    const target = (initialConversationId && conversations.find((chat) => chat.id === initialConversationId))
      || (item ? conversations.find((chat) => chat.context?.kind === kind && chat.context.id === item.id && chat.messages.length > 0) : undefined)
    if (target) selectConversation(target.id)
  }, [conversationsLoading, conversations, initialConversationId, documentContext, invoiceContext, selectConversation])

  // Only when this chat isn't already open beside its document or invoice.
  const conversationContext = useMemo(() => {
    if (documentContext || invoiceContext) return null
    return conversations.find((item) => item.id === activeConversationId)?.context ?? null
  }, [documentContext, invoiceContext, conversations, activeConversationId])

  const value = useMemo(
    () => ({ model, setModel, open, setOpen, toggle, messages, conversations, conversationsLoading, activeConversationId, sending, firstName, send, opening, setOpening, rateResponse, reset, selectConversation, deleteConversations, conversationContext, setItemContext, renameConversation, appendToConversation, startChat, activeRun, stop }),
    [model, open, toggle, messages, conversations, conversationsLoading, activeConversationId, sending, firstName, send, opening, rateResponse, reset, selectConversation, deleteConversations, conversationContext, renameConversation, appendToConversation, startChat, activeRun, stop],
  )

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
}

export function useAgent(): AgentContextValue {
  const context = useContext(AgentContext)
  if (!context) throw new Error("useAgent must be used inside an AgentProvider")
  return context
}

/** The nearest chat, or null where there is none (e.g. a viewer who may not chat on this company). */
export function useOptionalAgent(): AgentContextValue | null {
  return useContext(AgentContext)
}
