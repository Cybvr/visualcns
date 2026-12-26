"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react"

import { useAuth } from "@/components/auth-provider"
import type { RunCard } from "@/lib/agent/marketing-trail"
import { db } from "@/lib/firebase"
import { updateTask } from "@/lib/tasks"
import { collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, setDoc, Timestamp } from "firebase/firestore"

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
  /** A change made outside the chat, e.g. in an automation's Settings, shown as a small line. */
  note?: boolean
  /** Who was writing, in a task's chat that several people share. */
  author?: { uid: string; name: string }
  /** A button under the message that opens a page, e.g. Open in Marketing. */
  link?: { label: string; href: string }
  /** Buttons under the message that open pages; `external` ones open in a new tab. */
  links?: { label: string; href: string; external?: boolean }[]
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

/** A step of a Marketing run: what it made, and what the chat needs to carry the run on. */
export type AgentRunStep = { number: number; title: string; ok: boolean; projectId?: string; card?: RunCard }

/** Answers to pick from under Gaia's question. With multiple, several are picked and then sent together. */
export type AgentChoices = { options: string[]; multiple?: boolean }

/** Matches FORM_MARKER in the agent route. */
const FORM_MARKER = "\n␞::ngai-form::"

/** Match the markers in the agent route. */
const PLAN_MARKER = "\n␞::ngai-plan::"
const CHOICES_MARKER = "\n␞::ngai-choices::"
const RUN_MARKER = "\n␞::ngai-run::"
/** What the chat sends to carry a Marketing run on to its next step. */
const CONTINUE_RUN = "Continue the Marketing run."

/** Takes the Marketing step this reply ran off the end, and whether the run goes on. */
function splitRun(raw: string): { rest: string; runStep?: AgentRunStep; more?: boolean; next?: string } {
  const at = raw.indexOf(RUN_MARKER)
  if (at === -1) return { rest: raw }
  try {
    const spec = JSON.parse(raw.slice(at + RUN_MARKER.length))
    if (spec && typeof spec.number === "number" && spec.number > 0 && typeof spec.title === "string") {
      return {
        rest: raw.slice(0, at),
        runStep: {
          number: spec.number, title: spec.title, ok: spec.ok !== false,
          ...(typeof spec.projectId === "string" && spec.projectId ? { projectId: spec.projectId } : {}),
          ...(spec.card && typeof spec.card.title === "string" ? { card: spec.card as RunCard } : {}),
        },
        more: spec.more === true,
        next: typeof spec.next === "string" ? spec.next : "",
      }
    }
  } catch {
    // Still streaming, or cut short.
  }
  return { rest: raw.slice(0, at) }
}
const STEP_MARKER = "␞::ngai-step::"
const SAY_MARKER = "␞::ngai-say::"
const DID_MARKER = "␞::ngai-did::"
const ANSWER_MARKER = "␞::ngai-answer::"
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
  if (!head.includes(SAY_MARKER) && !head.includes(DID_MARKER)) return undefined
  const trail: AgentTrailItem[] = []
  const settle = () => { const last = trail[trail.length - 1]; if (last?.kind === "doing") last.kind = "did" }
  for (const [, kind, text] of head.matchAll(/␞::ngai-(step|say|did)::([^\n]*)\n/g)) {
    if (!text) continue
    if (kind === "did") {
      try {
        const { ok, labels } = JSON.parse(text) as { ok: boolean; labels: string[] }
        // What the step turned out to do takes the place of the line that was spinning.
        if (trail[trail.length - 1]?.kind === "doing") trail.pop()
        for (const label of labels) trail.push({ kind: ok ? "did" : "failed", text: label })
      } catch {
        settle()
      }
      continue
    }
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
export type AgentChatContext = { kind: "document" | "invoice" | "automation" | "marketing"; id: string; title: string }

/** The automation a chat is open inside: what it can work on, and how it is set up now. */
export type AgentAutomationContext = {
  id: string
  title: string
  setup: string
  contentLabel: string
  items: { id: string; title: string }[]
}

function validChatContext(value: unknown): AgentChatContext | undefined {
  if (!value || typeof value !== "object") return undefined
  const { kind, id, title } = value as Record<string, unknown>
  if ((kind !== "document" && kind !== "invoice" && kind !== "automation" && kind !== "marketing") || typeof id !== "string" || !id) return undefined
  return { kind, id, title: typeof title === "string" ? title : "" }
}

export type AgentConversation = {
  id: string
  title: string
  messages: AgentMessage[]
  updatedAt?: number
  context?: AgentChatContext
}

interface AgentContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
  messages: AgentMessage[]
  conversations: AgentConversation[]
  conversationsLoading: boolean
  activeConversationId: string
  sending: boolean
  firstName: string
  send: (text: string, images?: string[], files?: AgentFile[], mentions?: AgentMention[], options?: { hidden?: boolean; skipOpening?: boolean }) => void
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
  /** Adds lines to the open chat without asking the model, e.g. a change made in Settings and what it means now. */
  addNotes: (lines: Pick<AgentMessage, "role" | "content" | "note">[]) => void
  /** Adds messages to a chat by id without asking the model, making the chat if it is new. A Marketing run writes itself down this way. */
  appendToConversation: (id: string, title: string, lines: Omit<AgentMessage, "id">[], context?: AgentChatContext) => void
  /** Keeps a task's setup current, for whenever the open chat is that task's. */
  setTaskContext: (context: AgentAutomationContext) => void
  /** Opens a new chat about a task and sends its first message, e.g. a template's prompt. */
  startTaskChat: (context: AgentAutomationContext, text: string) => void
  /** Opens a new chat and sends its first message, e.g. the Marketing page's Start. */
  startChat: (text: string) => void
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

/** A task's own chat: one shared record rather than one of the person's chats. */
export type AgentTaskChat = {
  id: string
  title: string
  /** What is saved, or null while it loads. */
  messages: AgentMessage[] | null
  /** Called when Gaia has answered, since it may have changed the task's settings. */
  onAnswered: () => void
}

/** `surface` picks which Gaia the server runs; context keeps a company-page chat focused on that company. */
export function AgentProvider({
  children,
  surface = "platform_dashboard",
  companyContext,
  campaignContext,
  documentContext: documentContextProp,
  invoiceContext: invoiceContextProp,
  automationContext: automationContextProp,
  taskChat,
  initialConversationId,
}: {
  /** Open on a task, so this chat is the task's own. */
  taskChat?: AgentTaskChat
  /** Open inside an automation, so Gaia sets that automation up. */
  automationContext?: AgentAutomationContext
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
  const { appUser, user } = useAuth()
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
  const nextId = useRef(1)
  // A task talked about in the shared chat: its latest setup, and the task a new chat was just started for.
  const [taskContext, setTaskContext] = useState<AgentAutomationContext | null>(null)
  const [startingTask, setStartingTask] = useState<{ id: string; text: string } | null>(null)
  const [queuedText, setQueuedText] = useState("")
  const [carryOn, setCarryOn] = useState<{ conversationId: string; text: string } | null>(null)
  const activeChatContext = conversations.find((conversation) => conversation.id === activeConversationId)?.context
  const automationContext = useMemo(() => {
    if (automationContextProp) return automationContextProp
    if (!taskContext) return undefined
    const isTaskChat = activeChatContext?.kind === "automation" && activeChatContext.id === taskContext.id
    const isStarting = !activeConversationId && startingTask?.id === taskContext.id
    return isTaskChat || isStarting ? taskContext : undefined
  }, [automationContextProp, taskContext, activeChatContext, activeConversationId, startingTask])
  const taskId = taskChat?.id
  const taskMessages = taskChat?.messages
  const taskTitle = taskChat?.title
  /** What the task's chat holds on the server, by message, so only new or changed ones are sent. */
  const savedMessages = useRef(new Map<string, string>())

  // A task's chat follows its record: what a run or someone else writes shows up here too.
  useEffect(() => {
    if (!taskId || !taskMessages || sending) return
    savedMessages.current = new Map(taskMessages.map((message) => [message.id, JSON.stringify(message)]))
    // Lines written here that haven't been saved yet stay at the end.
    const merge = (current: AgentMessage[]) => [...taskMessages, ...current.filter((message) => !savedMessages.current.has(message.id))].slice(-MAX_HISTORY_MESSAGES)
    setMessages(merge)
    setConversations((current) => [{ id: taskId, title: taskTitle || NEW_CHAT_TITLE, messages: merge(current[0]?.messages ?? []) }])
    setActiveConversationId(taskId)
    setConversationsLoading(false)
  }, [taskId, taskTitle, taskMessages, sending])

  useEffect(() => {
    if (taskId) return
    let active = true
    if (!user?.uid) {
      setMessages([])
      setConversations([])
      setActiveConversationId("")
      setConversationsLoading(false)
      return () => { active = false }
    }

    setConversationsLoading(true)
    setMessages([])
    setConversations([])
    setActiveConversationId("")
    void getDocs(query(collection(db, "agentConversations", user.uid, "chats"), orderBy("updatedAt", "desc")))
      .then(async (snapshot) => {
        if (!active) return
        let restored: AgentConversation[] = snapshot.docs.map((chat) => {
          const stored = chat.data().messages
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
          const updatedAt = chat.data().updatedAt
          const context = validChatContext(chat.data().context)
          return {
            id: chat.id,
            title: String(chat.data().title || NEW_CHAT_TITLE),
            messages: chatMessages,
            ...(updatedAt instanceof Timestamp ? { updatedAt: updatedAt.toMillis() } : {}),
            ...(context ? { context } : {}),
          }
        })

        // Migrate the single-transcript format used by the first version.
        if (!restored.length) {
          const legacy = await getDoc(doc(db, "agentConversations", user.uid))
          const stored = legacy.data()?.messages
          const legacyMessages = Array.isArray(stored)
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
          if (legacyMessages.length) restored = [{ id: "previous-chat", title: "Previous chat", messages: legacyMessages }]
        }

        if (!active) return
        setConversations(restored)
        setConversationsLoading(false)
      })
      .catch((error) => {
        console.error("Agent history load failed", error)
        if (active) setConversationsLoading(false)
      })

    return () => { active = false }
  }, [user?.uid, taskId])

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
      if (taskId) {
        const changed = conversation.messages.slice(-MAX_HISTORY_MESSAGES).filter((message) => savedMessages.current.get(message.id) !== JSON.stringify(message))
        if (!changed.length) return
        void updateTask(taskId, { messages: changed })
          .then(() => { for (const message of changed) savedMessages.current.set(message.id, JSON.stringify(message)) })
          .catch((error) => console.error("Task chat save failed", error))
        return
      }
      void setDoc(
        doc(db, "agentConversations", user.uid, "chats", conversation.id),
        { title: conversation.title || NEW_CHAT_TITLE, messages: conversation.messages.slice(-MAX_HISTORY_MESSAGES), updatedAt: Timestamp.now(), ...(conversation.context ? { context: conversation.context } : {}) },
        { merge: true },
      ).catch((error) => console.error("Agent history save failed", error))
    },
    [user?.uid, taskId],
  )

  const rememberConversation = useCallback(
    (conversation: AgentConversation) => {
      const updated = { ...conversation, updatedAt: Date.now() }
      setConversations((current) => [updated, ...current.filter((item) => item.id !== conversation.id)])
      persistConversation(updated)
    },
    [persistConversation],
  )

  const onAnsweredRef = useRef(taskChat?.onAnswered)
  onAnsweredRef.current = taskChat?.onAnswered

  const send = useCallback(
    (text: string, images?: string[], files?: AgentFile[], mentions?: AgentMention[], options?: { hidden?: boolean; skipOpening?: boolean }) => {
      const content = text.trim()
      const attachments = (images ?? []).filter((url) => typeof url === "string" && url)
      const fileAttachments = (files ?? []).filter((file) => file && typeof file.url === "string" && file.url && typeof file.name === "string")
      const selectedMentions = validMentions(mentions)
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
      const context: AgentChatContext | undefined = automationContext
        ? { kind: "automation", id: automationContext.id, title: automationContext.title }
        : documentContext
        ? { kind: "document", ...documentContext }
        : invoiceContext
          ? { kind: "invoice", ...invoiceContext }
          : existing?.context
      const sentDocumentContext = documentContext ?? (context?.kind === "document" ? { id: context.id, title: context.title } : undefined)
      const sentInvoiceContext = invoiceContext ?? (context?.kind === "invoice" ? { id: context.id, title: context.title } : undefined)
      const remember = (list: AgentMessage[]) => rememberConversation({ id: conversationId, title, messages: list, ...(context ? { context } : {}) })

      setActiveConversationId(conversationId)
      setMessages(pending)
      remember(history)
      setSending(true)

      // A plan lives outside the text, so spell it out for the model to follow on "go ahead".
      // Documents it made are named too, so "change that document" finds the right one.
      const payload = history.map(({ id, role, content: c, images: im, files: fl, mentions: mn, plan, marketingRun, artifacts: made, note, links }) => ({
        role,
        content: [
          note ? (id.startsWith("run-") ? c : `Settings change: ${c}`) : plan ? `${c}\n\nProposed plan: ${plan.title}\n${plan.steps.map((item, index) => `${index + 1}. ${item}`).join("\n")}` : c,
          marketingRun ? `Offered a Marketing run for ${marketingRun.website}, with a Start button that opens the Marketing page to run it.` : "",
          made?.length ? `Created: ${made.map((item) => `${item.kind} "${item.title}" (id ${item.id})`).join(", ")}` : "",
          links?.length ? `Buttons under this message: ${links.map((item) => item.label).join(", ")}.` : "",
        ].filter(Boolean).join("\n\n"),
        ...(im?.length ? { images: im } : {}),
        ...(fl?.length ? { files: fl } : {}),
        ...(mn?.length ? { mentions: mn } : {}),
      }))

      void (async () => {
        try {
          const response = await fetch("/api/agent", {
            method: "POST",
            headers: { "content-type": "application/json", Authorization: `Bearer ${await currentUser.getIdToken()}` },
            body: JSON.stringify({ messages: payload, firstName, surface, companyContext, campaignContext, documentContext: sentDocumentContext, invoiceContext: sentInvoiceContext, automationContext, conversationId }),
          })

          if (!response.ok || !response.body) {
            const message =
              response.status === 503
                ? "Gaia is not set up yet. Add an OpenAI API key to enable it."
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
            setMessages((current) =>
              current.map((m) => (m.id === assistantId ? { ...m, content: visible, steps: live.steps, ...(live.trail ? { trail: live.trail } : {}) } : m)),
            )
          }
          const { steps, trail, answer } = splitStream(acc)
          const { rest: withoutArtifacts, artifacts } = splitArtifacts(answer)
          const { rest: withoutRun, runStep, more, next } = splitRun(withoutArtifacts)
          const { rest, marketingRun } = splitMarketingRun(withoutRun)
          const { text, form, plan, choices } = splitForm(rest)
          acc = text.trim() ? text : plan ? "Here's what I'll do." : marketingRun ? "Ready when you are." : "I did not catch that. Could you rephrase?"
          const completed = [...history, { id: assistantId, role: "assistant" as const, content: acc, ...(trail ? { trail } : steps.length ? { steps } : {}), ...(form ? { form } : {}), ...(plan ? { plan } : {}), ...(choices ? { choices } : {}), ...(runStep ? { runStep } : {}), ...(marketingRun ? { marketingRun } : {}), ...(artifacts ? { artifacts } : {}) }]
          setMessages(completed)
          remember(completed)
          // A Marketing step with more after it: the chat asks for the next one by itself.
          if (more) setCarryOn({ conversationId, text: `${CONTINUE_RUN}${next ? ` The next step is ${next}.` : ""}${runStep?.projectId ? ` It is marketing project ${runStep.projectId}.` : ""}` })
        } catch {
          const failed = [...history, { id: assistantId, role: "assistant" as const, content: "Something went wrong reaching the assistant." }]
          setMessages(failed)
          remember(failed)
        } finally {
          setSending(false)
          onAnsweredRef.current?.()
        }
      })()
    },
    [messages, opening, sending, firstName, activeConversationId, conversations, rememberConversation, user, surface, companyContext, campaignContext, documentContext, invoiceContext, automationContext, trackEvent],
  )

  const addNotes = useCallback((lines: Pick<AgentMessage, "role" | "content" | "note">[]) => {
    if (!lines.length || !user?.uid) return
    const conversationId = activeConversationId || messageId(nextId)
    const existing = conversations.find((conversation) => conversation.id === conversationId)
    const next = [...messages, ...lines.map((item) => ({ id: messageId(nextId), role: item.role, content: item.content, ...(item.note ? { note: true } : {}) }))]
    const context: AgentChatContext | undefined = automationContext ? { kind: "automation", id: automationContext.id, title: automationContext.title } : existing?.context
    setActiveConversationId(conversationId)
    setMessages(next)
    rememberConversation({ id: conversationId, title: existing?.title ?? automationContext?.title ?? NEW_CHAT_TITLE, messages: next, ...(context ? { context } : {}) })
  }, [activeConversationId, conversations, messages, rememberConversation, user?.uid, automationContext])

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
    // A task is one chat for good.
    if (taskId) return
    // A new chat is only persisted once the user sends the first message.
    // Keeping the id empty preserves the welcome state without creating a blank record.
    setActiveConversationId("")
    setMessages([])
  }, [taskId])
  const selectConversation = useCallback((id: string) => {
    const conversation = conversations.find((item) => item.id === id)
    if (!conversation) return
    setActiveConversationId(id)
    setMessages(conversation.messages)
  }, [conversations])
  const deleteConversations = useCallback(async (ids: string[]) => {
    if (!user?.uid || ids.length === 0) return
    if (sending && ids.includes(activeConversationId)) {
      throw new Error("Wait for the current response to finish before deleting this chat.")
    }

    const results = await Promise.allSettled(ids.map((id) =>
      deleteDoc(id === "previous-chat" && !conversations.find((chat) => chat.id === id)?.updatedAt
        ? doc(db, "agentConversations", user.uid)
        : doc(db, "agentConversations", user.uid, "chats", id)),
    ))
    const deleted = new Set(ids.filter((_, index) => results[index].status === "fulfilled"))
    if (deleted.size > 0) {
      setConversations((current) => current.filter((chat) => !deleted.has(chat.id)))
      if (deleted.has(activeConversationId)) reset()
    }
    if (results.some((result) => result.status === "rejected")) {
      throw new Error("Some chats could not be deleted. Please try again.")
    }
  }, [user?.uid, sending, activeConversationId, conversations, reset])
  const startChat = useCallback((text: string) => {
    setStartingTask(null)
    setActiveConversationId("")
    setMessages([])
    setOpen(true)
    setQueuedText(text)
  }, [])
  useEffect(() => {
    if (!queuedText || sending || conversationsLoading || activeConversationId) return
    setQueuedText("")
    send(queuedText, undefined, undefined, undefined, { skipOpening: true })
  }, [queuedText, sending, conversationsLoading, activeConversationId, send])
  // Carries a Marketing run on, while its chat is still the open one.
  useEffect(() => {
    if (!carryOn || sending) return
    setCarryOn(null)
    if (carryOn.conversationId === activeConversationId) send(carryOn.text, undefined, undefined, undefined, { hidden: true })
  }, [carryOn, sending, activeConversationId, send])
  const startTaskChat = useCallback((context: AgentAutomationContext, text: string) => {
    setTaskContext(context)
    setStartingTask({ id: context.id, text })
    setActiveConversationId("")
    setMessages([])
    setOpen(true)
  }, [])
  // The first message goes once the new chat is about the task, so Gaia is told how it is set up.
  useEffect(() => {
    if (!startingTask?.text || sending || conversationsLoading || automationContext?.id !== startingTask.id) return
    setStartingTask({ id: startingTask.id, text: "" })
    send(startingTask.text, undefined, undefined, undefined, { skipOpening: true })
  }, [startingTask, sending, conversationsLoading, automationContext, send])
  const toggle = useCallback(() => setOpen((current) => !current), [])
  const renameConversation = useCallback((id: string, title: string) => {
    const conversation = conversations.find((item) => item.id === id)
    if (conversation) rememberConversation({ ...conversation, title })
  }, [conversations, rememberConversation])

  // Beside a document or invoice, carry on the chat you came from, or else the latest one about this item.
  const picked = useRef(false)
  useEffect(() => {
    if (taskId || picked.current || conversationsLoading) return
    picked.current = true
    const item = automationContext ?? documentContext ?? invoiceContext
    const kind = automationContext ? "automation" : documentContext ? "document" : "invoice"
    const target = (initialConversationId && conversations.find((chat) => chat.id === initialConversationId))
      || (item ? conversations.find((chat) => chat.context?.kind === kind && chat.context.id === item.id && chat.messages.length > 0) : undefined)
    if (target) selectConversation(target.id)
  }, [taskId, conversationsLoading, conversations, initialConversationId, automationContext, documentContext, invoiceContext, selectConversation])

  // Only when this chat isn't already open beside its document or invoice.
  const conversationContext = useMemo(() => {
    if (automationContext || documentContext || invoiceContext) return null
    return conversations.find((item) => item.id === activeConversationId)?.context ?? null
  }, [automationContext, documentContext, invoiceContext, conversations, activeConversationId])

  const value = useMemo(
    () => ({ open, setOpen, toggle, messages, conversations, conversationsLoading, activeConversationId, sending, firstName, send, opening, setOpening, rateResponse, reset, selectConversation, deleteConversations, conversationContext, setItemContext, renameConversation, addNotes, appendToConversation, setTaskContext, startTaskChat, startChat }),
    [open, toggle, messages, conversations, conversationsLoading, activeConversationId, sending, firstName, send, opening, rateResponse, reset, selectConversation, deleteConversations, conversationContext, renameConversation, addNotes, appendToConversation, startTaskChat, startChat],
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
