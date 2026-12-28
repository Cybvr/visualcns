"use client"

import { Fragment, useContext, useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent, type ReactNode } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HOME_CHAT_ID, JOB_STATES, timeLabel, type HomeChatLink } from "@/lib/gaia-home"
import { PLUGINS, type PluginKey } from "@/lib/plugins"
import { Camera, ChevronRight, Library, FolderKanban } from "lucide-react"
import { ArrowUp, Check, ChevronDown, CircleAlert, CircleCheck, Copy, Ellipsis, FileText, ListChecks, Loader2, Megaphone, MessageSquare, Mic, Plus, Receipt, RotateCcw, SlidersHorizontal, Square, ThumbsDown, ThumbsUp, UploadCloud, X } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import type { AgentArtifact, AgentCampaignRun, AgentChoices, AgentConversation, AgentFile, AgentForm, AgentMarketingRun, AgentMention, AgentMessage, AgentPlan } from "@/components/agent/agent-context"
import { ModelPicker } from "@/components/agent/model-picker"
import { MarketingTrail, StepSkeleton, TrailThinking } from "@/components/agent/marketing-trail"
import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { FLOW_STEPS } from "@/lib/marketing-flow"
import { CampaignsMark, ContactsMark, InsightsMark } from "@/components/brand/product-marks"
import { ArtifactCard } from "@/components/dashboard/document-artifact"
import { GaiaOpenItemContext, itemFromHref } from "@/components/agent/open-item-context"
import { uploadFileToStorage } from "@/lib/documents"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MediaLightbox } from "@/components/ui/media-lightbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/components/auth-provider"
import { cn } from "@/lib/utils"

import "./agent-chat.css"

// Mounted only while the Add menu is open. Failed checks never count as missing.
function MissingPlugins() {
  const page = useOptionalCompanyPage()
  const agent = useOptionalAgent()
  const { user } = useAuth()
  const id = page?.company.id
  const canSeeVisitors = page?.canSeeVisitors
  const [missing, setMissing] = useState<PluginKey[] | null>(null)
  useEffect(() => {
    if (!id || !user) return
    const controller = new AbortController()
    const { signal } = controller
    const query = "companyId=" + encodeURIComponent(id)
    async function check() {
      const token = await user!.getIdToken()
      async function status(path: string, params = "") {
        const response = await fetch("/api/" + path + "?" + query + params, {
          signal, cache: "no-store", headers: { Authorization: "Bearer " + token },
        })
        if (!response.ok) throw new Error("Plugin status unavailable")
        return response.json()
      }
      const checks: Promise<PluginKey[]>[] = [
        status("google/resources").then(({ connections }) =>
          connections.some((c: { service: string; connected: boolean }) => c.service === "ga4" && c.connected) ? [] : ["ga4"]),
      ]
      if (canSeeVisitors) {
        checks.push(
          status("email/google/status").then(s => s.configured === false && !s.needsReconnect ? ["gmail"] : []),
          status("google/workspace", "&service=drive").then(s => s.connected === false ? ["drive"] : []),
          status("google/workspace", "&service=calendar").then(s => s.connected === false ? ["calendar"] : []),
          status("social/accounts").then(({ accounts }) => {
            const keys: PluginKey[] = []
            if (!accounts.some((a: { platform: string }) => a.platform === "google")) keys.push("googlebusiness")
            if (!accounts.some((a: { platform: string }) => a.platform !== "google")) keys.push("social")
            return keys
          }),
          status("meta-ads").then(s => s.account === null ? ["metaads"] : []),
        )
      }
      const results = await Promise.allSettled(checks)
      if (!signal.aborted) setMissing(results.flatMap(r => r.status === "fulfilled" ? r.value : []).slice(0, 4))
    }
    void check().catch(() => { if (!signal.aborted) setMissing([]) })
    return () => controller.abort()
  }, [id, user, canSeeVisitors])
  if (!page || !user || !missing?.length) return null
  return <>
    <DropdownMenuSeparator />
    <DropdownMenuLabel className="surface-caption">Plugins</DropdownMenuLabel>
    {missing.map(key => {
      const { name, Icon, iconClassName } = PLUGINS[key]
      return <DropdownMenuItem key={key} asChild>
        <Link href={page.sectionHref("plugins", { plugin: key })} onNavigate={() => agent?.setOpen(false)}>
          <Icon className={iconClassName} />{name}
        </Link>
      </DropdownMenuItem>
    })}
  </>
}

/**
 * A link in a reply to somewhere in the dashboard. A document or invoice opens beside
 * the chat, in place, like its card; anything else is an ordinary link.
 */
function ChatLink({ href, children }: { href: string; children: ReactNode }) {
  const openInPlace = useContext(GaiaOpenItemContext)
  const page = useOptionalCompanyPage()
  const agent = useOptionalAgent()
  const item = openInPlace || page ? itemFromHref(href) : null
  if (page && !openInPlace && item?.kind === "document") {
    return (
      <Link
        href={page.sectionHref("documents", { doc: `document:${item.id}` })}
        onNavigate={() => agent?.setOpen(false)}
        className="underline underline-offset-4"
      >
        {children}
      </Link>
    )
  }
  return (
    <a
      href={href}
      onClick={(event) => {
        if (!item || !openInPlace || event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        openInPlace(item)
      }}
      className="underline underline-offset-4"
    >
      {children}
    </a>
  )
}

/** Inline markdown in one line of an agent reply: bold, italic, code, links. */
function formatInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g
  let last = 0
  let index = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const token = match[0]
    const key = `${keyPrefix}-${index++}`
 if (token.startsWith("**")) {
 nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
 } else if (token.startsWith("`")) {
      nodes.push(<code key={key} className="rounded bg-muted px-1 py-0.5">{token.slice(1, -1)}</code>)
    } else if (token.startsWith("[")) {
      const link = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(token)
      const internal = link ? link[2].startsWith("/") : false
      nodes.push(
        link ? (
          internal ? <ChatLink key={key} href={link[2]}>{link[1]}</ChatLink> : (
            <a key={key} href={link[2]} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              {link[1]}
            </a>
          )
        ) : (
          token
        ),
      )
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>)
    }
    last = match.index + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

/** The sidebar mark and description shown on each of Gaia's opening suggestions. */
const PROMPT_DETAILS: Record<string, { icon: typeof ContactsMark; detail: string }> = {
  "Find new customers": { icon: ContactsMark, detail: "Look for people who may need you" },
  "Improve AI visibility": { icon: InsightsMark, detail: "Help AI tools find and mention you" },
  "Create a campaign": { icon: CampaignsMark, detail: "Plan emails, posts and ads together" },
}

function PromptCard({ prompt, disabled, onSelect }: { prompt: string; disabled: boolean; onSelect: () => void }) {
  const details = PROMPT_DETAILS[prompt]
  const Icon = details?.icon
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className="flex w-full items-center gap-3 rounded-[1.25rem] border border-border bg-card p-3 pr-4 text-left text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
    >
      {Icon && (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted">
          <Icon className="size-6" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block">{prompt}</span>
        {details && <span className="block surface-caption">{details.detail}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  )
}

/** The day and time between messages in the Gaia chat, which goes on for weeks. */
function TimeDivider({ at, before }: { at?: number; before?: number }) {
  const label = timeLabel(at, before, Date.now())
  return label ? <p className="py-2 text-center surface-caption text-muted-foreground">{label}</p> : null
}

/** A chat the Gaia chat opened, how it is going, and the way into it. */
function LinkedChatCard({ link }: { link: HomeChatLink }) {
  const agent = useOptionalAgent()
  const router = useRouter()
  const page = useOptionalCompanyPage()
  const job = agent?.home?.jobs?.[link.id]
  const open = () => {
    if (page?.company.id === link.companyId) agent?.openLinkedChat(link.id)
    else router.push(`/dashboard/${encodeURIComponent(link.slug)}?gaia=${encodeURIComponent(link.id)}`)
  }
  return (
    <button
      type="button"
      onClick={open}
      disabled={!agent || agent.sending}
      className="flex w-full items-center gap-3 rounded-[1.25rem] border border-border bg-card py-3 pl-5 pr-4 text-left text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate">{job?.title || link.title}</span>
        <span className="flex items-center gap-1.5 surface-caption">
          {job?.state === "working" && <Loader2 className="size-3 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {job && <span className={cn("shrink-0", job.state === "needs" && "text-amber-700 dark:text-amber-400", job.state === "done" && "text-emerald-700 dark:text-emerald-400")}>{JOB_STATES[job.state]}</span>}
          {job && <span aria-hidden="true">·</span>}
          <span className="min-w-0 truncate">{link.company}</span>
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  )
}

/** A picture Gaia made. Only our own storage is shown, so a reply can't load an image from anywhere else. */
function chatImage(line: string) {
  const match = /^!\[([^\]]*)\]\((https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/([^/]+)\/o\/chat-images%2F[^)\s]+)\)$/.exec(line.trim())
  const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
  return match && (!bucket || match[3] === bucket) ? { alt: match[1] || "Image", url: match[2] } : null
}

/** The pictures in a reply, and the words without them. */
function splitImages(content: string) {
  const images: { alt: string; url: string }[] = []
  const words = content.split("\n").filter((line) => {
    const image = chatImage(line)
    if (image) images.push(image)
    return !image
  })
  return { text: words.join("\n").trim(), images }
}

/** Pictures Gaia made, on their own under the reply. A tap opens them in the same viewer as the Library. */
function ChatImages({ images }: { images: { alt: string; url: string }[] }) {
  const [openUrl, setOpenUrl] = useState<string | null>(null)
  return (
    <div className="mt-2 flex max-w-sm flex-col gap-2">
      {images.map((image) => (
        <button key={image.url} type="button" onClick={() => setOpenUrl(image.url)} aria-label={`Open ${image.alt}`} className="block w-full overflow-hidden rounded-[1.5rem] outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt={image.alt} width={1024} height={1024} className="h-auto w-full bg-muted" />
        </button>
      ))}
      <MediaLightbox items={images.map((image) => ({ id: image.url, title: image.alt, url: image.url, type: "image" }))} activeId={openUrl} onChange={setOpenUrl} />
    </div>
  )
}

/** One reply from Gaia: the words in their bubble, then any pictures. */
function AgentReply({ content, tight, className }: { content: string; tight?: boolean; className: string }) {
  const { text, images } = splitImages(content)
  return (
    <>
      {(text || !images.length) && <div className={className}><AgentMarkdown content={text} tight={tight} /></div>}
      {images.length > 0 && <ChatImages images={images} />}
    </>
  )
}

/** The markdown the agent actually returns: paragraphs, bullet and numbered lists. */
function AgentMarkdown({ content, tight = false }: { content: string; tight?: boolean }) {
  const blocks: ReactNode[] = []
  let bullets: string[] = []
  let numbers: string[] = []

  function flushBullets() {
    if (!bullets.length) return
    const items = bullets
    const at = blocks.length
    bullets = []
    blocks.push(
      <ul key={`ul-${at}`} className="list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{formatInline(item, `ul-${at}-${i}`)}</li>
        ))}
      </ul>,
    )
  }

  function flushNumbers() {
    if (!numbers.length) return
    const items = numbers
    const at = blocks.length
    numbers = []
    blocks.push(
      <ol key={`ol-${at}`} className="list-decimal space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{formatInline(item, `ol-${at}-${i}`)}</li>
        ))}
      </ol>,
    )
  }

  for (const line of content.split("\n")) {
    const heading = /^(#{1,6})\s+(.*)$/.exec(line.trim())
    if (heading) {
      flushBullets()
      flushNumbers()
      const level = Math.min(6, heading[1].length)
      const Heading = level === 1 ? "h1" : level === 2 ? "h2" : level === 3 ? "h3" : level === 4 ? "h4" : level === 5 ? "h5" : "h6"
      blocks.push(
        <Heading key={`heading-${blocks.length}`} className={cn("", level <= 2 ? "" : "")}>
          {formatInline(heading[2], `heading-${blocks.length}`)}
        </Heading>,
      )
      continue
    }
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)
    const numbered = /^\s*\d+\.\s+(.*)$/.exec(line)
    if (bullet) {
      flushNumbers()
      bullets.push(bullet[1])
      continue
    }
    if (numbered) {
      flushBullets()
      numbers.push(numbered[1])
      continue
    }
    flushBullets()
    flushNumbers()
    if (line.trim()) blocks.push(<p key={`p-${blocks.length}`}>{formatInline(line, `p-${blocks.length}`)}</p>)
  }
  flushBullets()
  flushNumbers()

  return <div className={tight ? undefined : "space-y-3"}>{blocks}</div>
}

/**
 * The inline form the agent sends instead of listing required fields in prose.
 * Submitting sends the answers back as the user's next message.
 */
/**
 * Gaia's question answered with a click. The pick is sent as the user's reply;
 * once answered, the buttons stay with the picked ones marked.
 */
function AgentChoiceButtons({ choices, answer, disabled, onSubmit }: { choices: AgentChoices; answer?: string; disabled: boolean; onSubmit: (text: string) => void }) {
  const [picked, setPicked] = useState<string[]>([])
  const answered = answer !== undefined
  const chosen = (option: string) => answered
    ? answer.split(/,\s*|\s+and\s+/).some((part) => part.trim().toLowerCase() === option.toLowerCase())
    : picked.includes(option)
  const chip = "inline-flex h-8 items-center rounded-full border px-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
  return (
    <div className="mt-2 flex max-w-md flex-wrap gap-1.5">
      {choices.options.map((option) => (
        <button
          key={option}
          type="button"
          disabled={answered || disabled}
          aria-pressed={choices.multiple ? chosen(option) : undefined}
          onClick={() => choices.multiple
            ? setPicked((current) => current.includes(option) ? current.filter((item) => item !== option) : [...current, option])
            : onSubmit(option)}
          className={cn(chip, chosen(option) ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground enabled:hover:bg-muted")}
        >
          {option}
        </button>
      ))}
      {choices.multiple && !answered && (
        <button
          type="button"
          disabled={disabled || !picked.length}
          onClick={() => onSubmit(choices.options.filter((option) => picked.includes(option)).join(", "))}
          className={cn(chip, "border-foreground bg-foreground text-background enabled:hover:opacity-90 disabled:opacity-50")}
        >
          Done
        </button>
      )}
    </div>
  )
}

function AgentFormCard({ form, disabled, onSubmit }: { form: AgentForm; disabled: boolean; onSubmit: (text: string) => void }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(false)

  const field = form.fields[step]
  const total = form.fields.length
  const value = field ? values[field.id] ?? "" : ""
  const answered = value.trim().length > 0

  function commit(nextValues: Record<string, string>) {
    if (step + 1 < total) {
      setStep(step + 1)
      return
    }
    setDone(true)
    const lines = form.fields
      .map((item) => ({ item, answer: nextValues[item.id]?.trim() }))
      .filter((entry) => entry.answer)
      .map((entry) => `${entry.item.label}: ${entry.answer}`)
    onSubmit(lines.length ? lines.join("\n") : "Skip the questions, I'll say it in my own words.")
  }

  function answer(next: string) {
    const nextValues = { ...values, [field.id]: next }
    setValues(nextValues)
    commit(nextValues)
  }

  if (done || !field) return null

  return (
    <div className="mt-3 w-full rounded-[16px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0">{field.label}</p>
        {total > 1 && (
          <span className="shrink-0 pt-0.5 surface-caption tabular-nums text-muted-foreground">
            {step + 1} of {total}
          </span>
        )}
      </div>

      <div className="mt-3">
        {field.type === "select" && field.options?.length ? (
          <Select value={value} onValueChange={(next) => answer(next)} disabled={disabled}>
            <SelectTrigger className="h-9 w-full">
              <SelectValue placeholder={field.placeholder ?? `Choose ${field.label.toLowerCase()}`} />
            </SelectTrigger>
            <SelectContent>
              {field.options.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : field.type === "textarea" ? (
          <Textarea
            autoFocus
            value={value}
            onChange={(event) => setValues({ ...values, [field.id]: event.target.value })}
            placeholder={field.placeholder ?? undefined}
            disabled={disabled}
            className="min-h-16"
          />
        ) : (
          <Input
            autoFocus
            type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
            value={value}
            onChange={(event) => setValues({ ...values, [field.id]: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === "Enter" && answered) {
                event.preventDefault()
                commit(values)
              }
            }}
            placeholder={field.placeholder ?? undefined}
            disabled={disabled}
            className="h-9"
          />
        )}
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => commit(values)}>
          Skip
        </Button>
        {field.type !== "select" && (
          <Button type="button" size="sm" disabled={disabled || !answered} onClick={() => commit(values)}>
            {step + 1 < total ? "Next" : "Done"}
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * What Gaia did while working. Live, the last line spins; afterwards the list
 * folds into one line the user can open.
 */
/** What a campaign is doing now. */
function CampaignProgress({ run }: { run: AgentCampaignRun }) {
  return (
    <div className="w-full max-w-lg space-y-2.5">
      <div className="flex items-start gap-2 text-muted-foreground" role="status">
        <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {run.label}
      </div>
      {!run.pictures && <StepSkeleton cards={run.cards} />}
    </div>
  )
}

const StepResults = dynamic(() => import("@/components/agent/step-results"), { loading: () => <StepSkeleton /> })

function AgentSteps({ steps, live }: { steps: string[]; live: boolean }) {
  const [open, setOpen] = useState(false)
  if (!steps.length) return null

  if (live) {
    return (
      <ol className="space-y-1.5 pt-1 text-muted-foreground" role="status" aria-live="polite">
        {steps.map((label, index) => (
          <li key={`${index}-${label}`} className="flex items-center gap-2">
            {index === steps.length - 1 ? (
              <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
            )}
            <span className="min-w-0 truncate">{label}</span>
          </li>
        ))}
      </ol>
    )
  }

  return (
    <div className="mb-2 surface-caption text-muted-foreground">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {steps.length} step{steps.length === 1 ? "" : "s"}
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <ol className="mt-1.5 space-y-1">
          {steps.map((label, index) => (
            <li key={`${index}-${label}`} className="flex items-center gap-2">
              <Check className="size-3 shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="min-w-0 truncate">{label}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** A checklist Gaia wants approved before a big job. Go sends the approval back. */
function AgentPlanCard({ plan, active, disabled, onSubmit }: { plan: AgentPlan; active: boolean; disabled: boolean; onSubmit: (text: string) => void }) {
  return (
    <div className="mt-3 w-full rounded-[16px] border border-border bg-card p-4">
      <p className="flex items-center gap-2">
        <ListChecks className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">{plan.title}</span>
      </p>
      <ol className="mt-3 space-y-2">
        {plan.steps.map((item, index) => (
          <li key={`${index}-${item}`} className="flex gap-2.5">
            <span className="mt-px inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-background surface-caption tabular-nums text-muted-foreground">{index + 1}</span>
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ol>
      {active && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto surface-caption text-muted-foreground">Or type what to change.</span>
          <Button type="button" size="sm" disabled={disabled} onClick={() => onSubmit("Go ahead with the plan.")}>
            Go ahead
          </Button>
        </div>
      )}
    </div>
  )
}

/**
 * A Marketing run to confirm. Start opens the company's Marketing page, which
 * runs every step there while the user watches; the chat stays open beside it.
 */
function MarketingRunCard({ run, active }: { run: AgentMarketingRun; active: boolean }) {
  const page = useOptionalCompanyPage()
  // The run writes its steps into this chat.
  const chat = useOptionalAgent()?.activeConversationId
  const host = run.website.replace(/^https?:\/\//, "").replace(/\/.*$/, "")
  return (
    <div className="mt-3 w-full rounded-[16px] border border-border bg-card p-4">
      <p className="flex items-center gap-2">
        <Megaphone className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 truncate">Market {host}</span>
      </p>
      <ol className="mt-3 space-y-2">
        {FLOW_STEPS.map((step, index) => (
          <li key={step.key} className="flex gap-2.5">
            <span className="mt-px inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-background surface-caption tabular-nums text-muted-foreground">{index + 1}</span>
            <span className="min-w-0">{step.title}</span>
          </li>
        ))}
      </ol>
      {active && page && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto surface-caption text-muted-foreground">Uses one Marketing run. Or type a different website.</span>
          <Button asChild size="sm">
            <Link href={page.sectionHref("marketing", chat ? { run: run.website, chat } : { run: run.website })}>Start</Link>
          </Button>
        </div>
      )}
    </div>
  )
}

/** One attachment held in the composer before the message is sent. */
type ComposerAttachment = { name: string; url: string; mimeType: string }

/** Types the picker offers and a drop is allowed to add. */
const ACCEPT_ATTR = ".pdf,image/*,.doc,.docx,.xls,.xlsx,.csv,.txt"
const ALLOWED_EXTENSION = /\.(pdf|png|jpe?g|gif|webp|heic|heif|svg|doc|docx|xls|xlsx|csv|txt)$/i

/** The slice of the Web Speech API the composer's voice button uses. */
type SpeechRecognitionLike = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

function isAllowedFile(file: File): boolean {
  return file.type.startsWith("image/") || file.type === "application/pdf" || ALLOWED_EXTENSION.test(file.name)
}

/** Chips shown once a file is attached; each prefills the composer, the user adds the client and sends. */
const QUICK_ACTIONS: { label: string; prompt: string }[] = [
  { label: "Add to Drive", prompt: "File this into the client's documents." },
  { label: "Make invoice", prompt: "Turn this into a draft invoice for the client." },
  { label: "Make contract", prompt: "Turn this into a draft contract for the client." },
]

/** "Good evening, Jide": by the viewer's own clock, with their first name when it's known. */
function greeting(firstName?: string) {
  const hour = new Date().getHours()
  const part = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  return firstName && firstName !== "there" ? `${part}, ${firstName}` : part
}

function timeAgo(ms?: number) {
  if (!ms) return ""
  const minutes = Math.round((Date.now() - ms) / 60000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  return days < 7 ? `${days}d ago` : new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

/** A recent chat as a card, like a document card: a tinted tile, the title, and what it was about. */
function RecentChatCard({ conversation, onOpen }: { conversation: AgentConversation; onOpen: () => void }) {
  const kind = conversation.context?.kind
  const Icon = kind === "invoice" ? Receipt : kind === "document" ? FileText : kind === "marketing" ? Megaphone : MessageSquare
  const label = kind === "invoice" ? "Invoice" : kind === "document" ? "Document" : kind === "marketing" ? "Marketing" : "Chat"
  const tile = kind === "invoice" ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400" : kind === "document" ? "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400" : "bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400"
  const when = timeAgo(conversation.updatedAt)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-64 shrink-0 items-center gap-3 rounded-2xl bg-muted/50 px-3.5 py-3 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tile)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-foreground">{conversation.title}</span>
        <span className="block truncate surface-caption text-muted-foreground">{when ? `${label} · ${when}` : label}</span>
      </span>
    </button>
  )
}

const responseActionClass ="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"

function ResponseActions({
  message,
  latest,
  sending,
  onFeedback,
  onRetry,
  onNewChat,
}: {
  message: AgentMessage
  latest: boolean
  sending: boolean
  onFeedback?: (messageId: string, feedback: AgentMessage["feedback"] | null) => void
  onRetry: () => void
  onNewChat: () => void
}) {
  const [localFeedback, setLocalFeedback] = useState<AgentMessage["feedback"] | null>(null)
  const feedback = onFeedback ? message.feedback ?? null : localFeedback

  function rate(next: NonNullable<AgentMessage["feedback"]>) {
    const value = feedback === next ? null : next
    if (onFeedback) onFeedback(message.id, value)
    else setLocalFeedback(value)
  }

  async function copyResponse() {
    try {
      await navigator.clipboard.writeText(message.content)
      toast.success("Response copied")
    } catch {
      toast.error("Could not copy the response")
    }
  }

  return (
    <div className="mt-2 flex items-center gap-1" role="group" aria-label="Response actions">
      <button type="button" aria-label="Good response" title="Good response" aria-pressed={feedback === "positive"} disabled={sending} onClick={() => rate("positive")} className={cn(responseActionClass, feedback === "positive" && "text-primary")}>
        <ThumbsUp className="size-[18px]" aria-hidden="true" />
      </button>
      <button type="button" aria-label="Poor response" title="Poor response" aria-pressed={feedback === "negative"} disabled={sending} onClick={() => rate("negative")} className={cn(responseActionClass, feedback === "negative" && "text-primary")}>
        <ThumbsDown className="size-[18px]" aria-hidden="true" />
      </button>
      <button type="button" aria-label="Try another response" title={latest ? "Try another response" : "Only the latest response can be retried"} disabled={sending || !latest} onClick={onRetry} className={responseActionClass}>
        <RotateCcw className="size-[18px]" aria-hidden="true" />
      </button>
      <button type="button" aria-label="Copy response" title="Copy response" onClick={() => void copyResponse()} className={responseActionClass}>
        <Copy className="size-[18px]" aria-hidden="true" />
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="More response actions" title="More response actions" className={responseActionClass}>
            <Ellipsis className="size-[18px]" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => void copyResponse()}>Copy response</DropdownMenuItem>
          {latest && <DropdownMenuItem disabled={sending} onSelect={onRetry}>Try another response</DropdownMenuItem>}
          <DropdownMenuItem disabled={sending} onSelect={onNewChat}>New chat</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

type MentionTrigger = { start: number; end: number; query: string }

function campaignMentionAt(value: string, cursor: number): MentionTrigger | null {
  const beforeCursor = value.slice(0, cursor)
  const match = /(^|\s)@([^@\n]*)$/.exec(beforeCursor)
  if (!match) return null
  const query = match[2]
  // Once another sentence boundary is reached this is ordinary text, not a campaign search.
  if (query.length > 80 || /[.,!?;:]\s/.test(query)) return null
  const start = match.index + match[1].length
  return { start, end: cursor, query: query.trimStart() }
}

/**
 * The agent conversation surface, shared by the full-page route and the
 * dashboard dock. `compact` tightens spacing for the narrow docked panel.
 */
/** Typing "/" in the message box offers these. Picking one starts the message; you finish it and send. */
const SLASH_COMMANDS = [
  { label: "Create campaign", description: "Plan a campaign with a goal and posts", text: "Create a campaign for " },
  { label: "Start task", description: "Set up a task I run for you", text: "Start a task to " },
  { label: "Draft ad", description: "Write an ad for a product or offer", text: "Draft an ad for " },
  { label: "Draft email", description: "Write an email to a person or a list", text: "Draft an email to " },
  { label: "Draft articles", description: "Write articles for your website", text: "Draft articles about " },
  { label: "Draft social media posts", description: "Write posts for your social accounts", text: "Draft social media posts about " },
]

export function AgentChat({
  messages,
  conversations,
  activeConversationId,
  sending,
  run = null,
  onStop,
  onSend,
  onFeedback,
  onSelectConversation,
  onNewChat,
  compact = false,
  className,
  allowAttachments = true,
  welcome,
  firstName,
  campaignMentions,
  onOpenArtifact,
  activeArtifactId,
  minimalWelcome = false,
  welcomeContent,
}: {
  messages: AgentMessage[]
  conversations: AgentConversation[]
  activeConversationId: string
  sending: boolean
  /** A campaign running on the server from this chat. */
  run?: AgentCampaignRun | null
  /** Stops the reply being written, or the campaign. */
  onStop?: () => Promise<void>
  onSend: (text: string, images?: string[], files?: AgentFile[], mentions?: AgentMention[]) => void
  onFeedback?: (messageId: string, feedback: AgentMessage["feedback"] | null) => void
  onSelectConversation: (id: string) => void
  onNewChat: () => void
  compact?: boolean
  className?: string
  /** The suggestion buttons on a new chat. */
  startingOptions?: string[]
  /** Off for signed-out visitors, who can't upload files. */
  allowAttachments?: boolean
  /** Heading on a new chat. */
  welcome?: string
  /** For the greeting on a new chat: "Good evening, Jide". */
  firstName?: string
  /** Campaigns available to the @ mention picker. Omit to disable campaign mentions. */
  campaignMentions?: AgentMention[]
  /** Opens a document Gaia made, beside the chat. Omit to hide the cards. */
  onOpenArtifact?: (artifact: AgentArtifact) => void
  /** The document open now, so its card shows as open. */
  activeArtifactId?: string
  /** A new chat shows only a short line: no logo, suggestions or recent chats. */
  minimalWelcome?: boolean
  welcomeContent?: ReactNode
}) {
  const recentChats = conversations.filter((conversation) => conversation.messages.length > 0).slice(0, 6)
  const [input, setInput] = useState("")
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([])
  const [uploading, setUploading] = useState(false)
  const [attachError, setAttachError] = useState("")
  const [dragging, setDragging] = useState(false)
  const [selectedMentions, setSelectedMentions] = useState<AgentMention[]>([])
  const { user } = useAuth()
  const agent = useOptionalAgent()
  const [mentionTrigger, setMentionTrigger] = useState<MentionTrigger | null>(null)
  const [activeMentionIndex, setActiveMentionIndex] = useState(0)
  // "/" on its own (or "/dra") opens the command list; Escape closes it until the text changes.
  const [slashIndex, setSlashIndex] = useState(0)
  const [slashClosed, setSlashClosed] = useState(false)
  const slashQuery = /^\/(\S*)$/.exec(input)?.[1]
  const slashMatches = slashQuery === undefined || slashClosed ? [] : SLASH_COMMANDS.filter((command) => command.label.toLowerCase().replace(/\s+/g, "").includes(slashQuery.toLowerCase()))
  const fileInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const workspace = useOptionalCompanyPage()
  // People who can open Plugins can choose the AI their chats run on.
  const canPickModel = Boolean(workspace?.canSeeVisitors)
  const shortcuts = [
    { label: "Library", icon: Library, href: workspace?.sectionHref("library") ?? "/admin/artifacts" },
    { label: "Tasks", icon: ListChecks, href: workspace?.sectionHref("projects") },
    { label: "Projects", icon: FolderKanban, href: workspace?.sectionHref("marketing-projects") ?? "/admin/projects" },
  ]
  const textInput = useRef<HTMLTextAreaElement>(null)
  const dragDepth = useRef(0)
  const transcriptEnd = useRef<HTMLDivElement>(null)
  // The last assistant message is empty while its stream is still arriving.
  const streaming = sending && messages[messages.length - 1]?.content === ""
  const latestRunStep = messages.findLast((message) => message.runStep)?.id
  const canSend = (input.trim().length > 0 || attachments.length > 0) && !uploading && !streaming
  // While Gaia works, the send button stops it. With something typed, it sends again.
  const canStop = Boolean(onStop) && !canSend && !uploading && (streaming || Boolean(run))
  const matchingCampaigns = mentionTrigger
    ? (campaignMentions ?? [])
        .filter((campaign) => !selectedMentions.some((selected) => selected.id === campaign.id))
        .filter((campaign) => campaign.label.toLowerCase().includes(mentionTrigger.query.toLowerCase()))
        .slice(0, 8)
    : []

  useEffect(() => {
    transcriptEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, sending, run?.label])

  const [listening, setListening] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(false)
  const recognition = useRef<SpeechRecognitionLike | null>(null)

  useEffect(() => {
    setVoiceSupported(Boolean(getSpeechRecognition()))
    return () => recognition.current?.abort()
  }, [])

  function toggleVoice() {
    if (listening) {
      recognition.current?.stop()
      return
    }
    const Recognition = getSpeechRecognition()
    if (!Recognition) return
    const instance = new Recognition()
    const base = input.trim()
    instance.lang = navigator.language || "en-US"
    instance.interimResults = true
    instance.continuous = true
    instance.onresult = (event) => {
      let spoken = ""
      for (let i = 0; i < event.results.length; i++) spoken += event.results[i][0].transcript
      setInput([base, spoken.trim()].filter(Boolean).join(" "))
    }
    instance.onend = () => {
      setListening(false)
      recognition.current = null
      textInput.current?.focus()
    }
    instance.onerror = () => setListening(false)
    recognition.current = instance
    setListening(true)
    instance.start()
  }

  async function uploadFiles(fileList: File[]) {
    const files = fileList.filter(isAllowedFile)
    if (!files.length) {
      if (fileList.length) setAttachError("That file type isn’t supported.")
      return
    }
    setAttachError("")
    setUploading(true)
    try {
      const uploaded = await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          url: await uploadFileToStorage(file),
          mimeType: file.type || "application/octet-stream",
        })),
      )
      setAttachments((current) => [...current, ...uploaded])
    } catch {
      setAttachError("Couldn’t upload that file. Try again.")
    } finally {
      setUploading(false)
    }
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ""
    void uploadFiles(files)
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    if (streaming || uploading) return

    const files = Array.from(event.clipboardData?.items ?? [])
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file))
      .map((file, index) => {
        if (file.name) return file
        const extension = file.type.split("/")[1]?.split("+")[0] || "png"
        return new File([file], `pasted-image-${Date.now()}-${index}.${extension}`, { type: file.type })
      })

    if (!files.length) return
    event.preventDefault()
    void uploadFiles(files)
  }

  function hasFiles(event: DragEvent<HTMLDivElement>) {
    return Array.from(event.dataTransfer?.types ?? []).includes("Files")
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    if (!hasFiles(event) || streaming) return
    event.preventDefault()
    dragDepth.current += 1
    setDragging(true)
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!hasFiles(event) || streaming) return
    event.preventDefault()
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!hasFiles(event)) return
    dragDepth.current -= 1
    if (dragDepth.current <= 0) {
      dragDepth.current = 0
      setDragging(false)
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (!hasFiles(event)) return
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    if (streaming) return
    const files = Array.from(event.dataTransfer?.files ?? [])
    if (files.length) void uploadFiles(files)
  }

  function applyQuickAction(prompt: string) {
    setInput(prompt)
    setSelectedMentions([])
    setMentionTrigger(null)
    requestAnimationFrame(() => textInput.current?.focus())
  }

  function availableMentionTrigger(value: string, cursor: number, mentions = selectedMentions) {
    const trigger = campaignMentions ? campaignMentionAt(value, cursor) : null
    if (!trigger) return null
    const followsSelectedMention = mentions.some((mention) => {
      const token = `@${mention.label}`
      return value.slice(trigger.start, trigger.start + token.length) === token
    })
    return followsSelectedMention ? null : trigger
  }

  function updateInput(value: string, cursor: number) {
    setInput(value)
    const remainingMentions = selectedMentions.filter((mention) => value.includes(`@${mention.label}`))
    setSelectedMentions(remainingMentions)
    setMentionTrigger(availableMentionTrigger(value, cursor, remainingMentions))
    setActiveMentionIndex(0)
  }

  function selectSlashCommand(command: (typeof SLASH_COMMANDS)[number]) {
    setInput(command.text)
    setSlashIndex(0)
    requestAnimationFrame(() => {
      textInput.current?.focus()
      textInput.current?.setSelectionRange(command.text.length, command.text.length)
    })
  }

  function selectCampaignMention(campaign: AgentMention) {
    if (!mentionTrigger) return
    const token = `@${campaign.label}`
    const before = input.slice(0, mentionTrigger.start)
    const after = input.slice(mentionTrigger.end)
    const separator = after.startsWith(" ") || after.length === 0 ? "" : " "
    const next = `${before}${token}${separator}${after}`
    const cursor = before.length + token.length + (after.length === 0 ? 1 : separator.length)
    setInput(after.length === 0 ? `${next} ` : next)
    setSelectedMentions((current) => current.some((item) => item.id === campaign.id) ? current : [...current, campaign])
    setMentionTrigger(null)
    setActiveMentionIndex(0)
    requestAnimationFrame(() => {
      textInput.current?.focus()
      textInput.current?.setSelectionRange(cursor, cursor)
    })
  }

  function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const content = input.trim()
    if ((!content && !attachments.length) || sending || uploading) return
    const images = attachments.filter((item) => item.mimeType.startsWith("image/")).map((item) => item.url)
    const files: AgentFile[] = attachments
      .filter((item) => !item.mimeType.startsWith("image/"))
      .map(({ name, url, mimeType }) => ({ name, url, mimeType }))
    const mentions = selectedMentions.filter((mention) => content.includes(`@${mention.label}`))
    onSend(content, images, files, mentions)
    setInput("")
    setSelectedMentions([])
    setMentionTrigger(null)
    setAttachments([])
    setAttachError("")
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (slashMatches.length > 0) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault()
        setSlashIndex((current) => (current + (event.key === "ArrowDown" ? 1 : -1) + slashMatches.length) % slashMatches.length)
        return
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault()
        selectSlashCommand(slashMatches[slashIndex] ?? slashMatches[0])
        return
      }
      if (event.key === "Escape") {
        event.preventDefault()
        setSlashClosed(true)
        return
      }
    }
    if (mentionTrigger && matchingCampaigns.length > 0) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault()
        setActiveMentionIndex((current) => {
          const direction = event.key === "ArrowDown" ? 1 : -1
          return (current + direction + matchingCampaigns.length) % matchingCampaigns.length
        })
        return
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault()
        selectCampaignMention(matchingCampaigns[activeMentionIndex] ?? matchingCampaigns[0])
        return
      }
    }
    if (mentionTrigger && event.key === "Escape") {
      event.preventDefault()
      setMentionTrigger(null)
      return
    }
    if (event.nativeEvent.isComposing) return
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  // The message box: under the greeting on a new chat, under the messages once there are some.
  const composer = (
      <div className={cn(compact ? "z-10 shrink-0 bg-muted/50 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2" : "sticky bottom-0 z-10 shrink-0 px-2 pb-[calc(0.25rem+env(safe-area-inset-bottom))] pt-1 sm:px-3")}>
        <form
          onSubmit={submit}
          className={cn(
            "pointer-events-auto mx-auto flex w-full flex-col gap-2",
            !compact && "max-w-3xl",
          )}
        >
          {(attachments.length > 0 || uploading) && (
            <div className="flex flex-wrap gap-2 px-1 pt-1">
              {attachments.map((item, index) => (
                <div key={`${item.url}-${index}`} className="relative">
                  {item.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.url} alt={item.name} className="size-16 rounded-[10px] border border-border object-cover" />
                  ) : (
                    <div className="flex h-16 w-40 items-center gap-2 rounded-[10px] border border-border bg-card px-3">
                      <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="truncate surface-caption">{item.name}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => setAttachments((current) => current.filter((_, i) => i !== index))}
                    className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background shadow-sm hover:opacity-80"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {uploading && (
                <div className="flex size-16 items-center justify-center rounded-[10px] border border-dashed border-border text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                </div>
              )}
            </div>
          )}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-1">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => applyQuickAction(action.prompt)}
                  disabled={streaming}
                  className="rounded-full border border-border px-2.5 py-1 surface-caption text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
          <div className="relative flex items-end gap-2">
            <input ref={fileInput} type="file" accept={ACCEPT_ATTR} multiple onChange={handleFiles} className="hidden" />
            <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={handleFiles} className="hidden" />
            {slashMatches.length > 0 && (
              <div
                id="gaia-commands"
                role="listbox"
                aria-label="Commands"
                className="absolute inset-x-0 bottom-full z-20 mb-2 max-h-72 overflow-y-auto rounded-[1.5rem] border border-border bg-popover p-1.5 text-popover-foreground shadow-[0_12px_32px_rgba(15,23,42,0.16)]"
              >
                {slashMatches.map((command, index) => (
                  <button
                    key={command.label}
                    id={`gaia-command-${index}`}
                    type="button"
                    role="option"
                    aria-selected={index === slashIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectSlashCommand(command)}
                    onMouseEnter={() => setSlashIndex(index)}
                    className={cn("flex w-full min-w-0 flex-col rounded-[1rem] px-4 py-2.5 text-left outline-none", index === slashIndex && "bg-muted")}
                  >
                    <span className="text-foreground">/{command.label}</span>
                    <span className="surface-caption">{command.description}</span>
                  </button>
                ))}
              </div>
            )}
            {mentionTrigger && campaignMentions && (
              <div
                id="gaia-campaign-mentions"
                role="listbox"
                aria-label="Campaigns"
                className="absolute inset-x-0 bottom-full z-20 mb-2 max-h-64 overflow-y-auto rounded-[14px] bg-popover p-1.5 text-popover-foreground shadow-[0_12px_32px_rgba(15,23,42,0.16)]"
              >
                {matchingCampaigns.length > 0 ? matchingCampaigns.map((campaign, index) => (
                  <button
                    key={campaign.id}
                    id={`gaia-campaign-${campaign.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === activeMentionIndex}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectCampaignMention(campaign)}
                    onMouseEnter={() => setActiveMentionIndex(index)}
                    className={cn(
                      "flex w-full min-w-0 items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-foreground outline-none",
                      index === activeMentionIndex && "bg-muted",
                    )}
                  >
                    <Megaphone className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{campaign.label}</span>
                    <span className="shrink-0 surface-caption text-muted-foreground">Campaign</span>
                  </button>
                )) : (
                  <p className="px-3 py-2.5 text-muted-foreground">No campaigns match “{mentionTrigger.query}”.</p>
                )}
              </div>
            )}
            {/* The message field: a rounded pill with attach, voice and send inside. */}
            <div className={cn("flex min-h-10 min-w-0 flex-1 items-end gap-1 rounded-[1.5rem] border border-border bg-card px-1 py-[3px] max-md:min-h-13 max-md:rounded-[1.625rem] max-md:px-2 max-md:py-[9px]", compact && "shadow-sm", canPickModel && "flex-wrap items-center gap-y-1.5 py-1.5")}>
            {allowAttachments ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" size="icon" variant="ghost" aria-label="Add to Gaia" disabled={uploading || streaming}
                    className="size-8 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                    <Plus className="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" sideOffset={12} collisionPadding={12} className="z-[120] w-60 max-h-[min(320px,var(--radix-dropdown-menu-content-available-height,100dvh))] overflow-y-auto overscroll-contain rounded-xl p-1 [&_[role=menuitem]]:min-h-8 [&_[role=menuitem]]:py-1 max-md:[&_[role=menuitem]]:min-h-9">
                  <DropdownMenuItem className="md:hidden" onSelect={() => cameraInput.current?.click()}><Camera />Camera</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => fileInput.current?.click()}><UploadCloud />Upload</DropdownMenuItem>
                  {shortcuts.map(({ label, icon: Icon, href }) => href ? (
                    <DropdownMenuItem key={label} asChild>
                      <Link href={href} onNavigate={() => agent?.setOpen(false)}><Icon />{label}</Link>
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem key={label} onSelect={() => applyQuickAction([input.trim(), "Show me my tasks."].filter(Boolean).join("\n"))}><Icon />{label}</DropdownMenuItem>
                  ))}
                  {workspace && <MissingPlugins key={workspace.company.id} />}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            <Textarea
              ref={textInput}
              value={input}
              onChange={(event) => { setSlashClosed(false); setSlashIndex(0); updateInput(event.target.value, event.target.selectionStart ?? event.target.value.length) }}
              onKeyDown={handleKeyDown}
              onClick={(event) => setMentionTrigger(availableMentionTrigger(event.currentTarget.value, event.currentTarget.selectionStart ?? event.currentTarget.value.length))}
              onBlur={() => setMentionTrigger(null)}
              onPaste={allowAttachments ? handlePaste : undefined}
              rows={1}
              placeholder="Type / for commands"
              aria-label="Message Gaia"
              aria-autocomplete={campaignMentions ? "list" : undefined}
              aria-expanded={campaignMentions ? Boolean(mentionTrigger) : undefined}
              aria-controls={mentionTrigger ? "gaia-campaign-mentions" : undefined}
              aria-activedescendant={mentionTrigger && matchingCampaigns[activeMentionIndex] ? `gaia-campaign-${matchingCampaigns[activeMentionIndex].id}` : undefined}
              className={cn("agent-composer-input h-auto min-h-0 max-h-40 min-w-0 flex-1 resize-none overflow-y-auto rounded-none border-0 bg-transparent! px-2 py-1 !text-foreground placeholder:!text-muted-foreground shadow-none outline-none focus:border-transparent focus-visible:border-transparent focus:ring-0 focus-visible:ring-0", canPickModel && "order-first basis-full")}
            />
            {canPickModel && <div className="mr-auto flex min-w-0 flex-1"><ModelPicker disabled={streaming} /></div>}
            {voiceSupported && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={listening ? "Stop voice input" : "Voice input"}
                aria-pressed={listening}
                disabled={streaming}
                onClick={toggleVoice}
                className={cn(
                  "size-8 shrink-0 rounded-full hover:bg-muted hover:text-foreground",
                  listening ? "text-destructive" : "text-muted-foreground",
                )}
              >
                <Mic className={cn("size-4", listening && "animate-pulse")} aria-hidden="true" />
              </Button>
            )}
            <Button
              // Its own button, so a tap meant for one never lands on the other.
              key={canStop ? "stop" : "send"}
              type={canStop ? "button" : "submit"}
              size="icon"
              aria-label={canStop ? "Stop" : "Send message"}
              disabled={!canSend && !canStop}
              onClick={canStop ? () => void onStop?.().catch(() => toast.error("Couldn't stop it. Please try again.")) : undefined}
              className="size-8 shrink-0 rounded-full bg-foreground text-background hover:bg-foreground/90 disabled:opacity-40"
            >
              {canStop ? <Square className="size-3 fill-current" aria-hidden="true" /> : <ArrowUp className="size-4" aria-hidden="true" />}
            </Button>
            </div>
          </div>
          {attachError && <p role="alert" className="px-1 surface-caption text-destructive">{attachError}</p>}
        </form>
      </div>
  )

  return (
    <div
      className={cn("dashboard-body agent-chat-root relative flex h-full min-h-0 flex-col md:overflow-hidden", compact ? "bg-background" : "agent-surface", className)}
      onDragEnter={allowAttachments ? handleDragEnter : undefined}
      onDragOver={allowAttachments ? handleDragOver : undefined}
      onDragLeave={allowAttachments ? handleDragLeave : undefined}
      onDrop={allowAttachments ? handleDrop : undefined}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-background/85 p-4 backdrop-blur-sm">
          <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-[16px] border-2 border-dashed border-accent px-6 py-10 text-center">
            <UploadCloud className="size-8 text-accent" aria-hidden="true" />
            <p>Drop files or paste an image</p>
          </div>
        </div>
      )}
      {messages.length === 0 && welcomeContent ? (
        // Opening messages sit on the same grey transcript as the chat itself.
        <div className={cn("scrollbar-none flex w-full min-h-0 flex-1 flex-col overflow-y-auto bg-muted/50", compact ? "px-4 py-5" : "px-4 py-8 sm:px-[max(1.5rem,calc((100%-48rem)/2))]")}>{welcomeContent}</div>
      ) : messages.length === 0 && minimalWelcome ? (
        <div className="flex min-h-0 flex-1 items-center justify-center px-4 py-6">
          <p className="text-muted-foreground">{welcome ?? "How can I help?"}</p>
        </div>
      ) : messages.length === 0 ? (
        <div className={cn("scrollbar-none flex min-h-0 flex-1 flex-col overflow-y-auto text-center", compact ? "px-4 py-6" : "px-4 py-6 sm:px-6 sm:pb-16")}>
          <div className="m-auto flex w-full min-w-0 max-w-3xl flex-col items-center">
            <h1 className={cn("", compact ? "" : "")}>
              {welcome ?? greeting(firstName)}
            </h1>
            {/* The message box sits right under the greeting until the chat starts. */}
            <div className="mt-6 w-full text-left">{composer}</div>
            {recentChats.length > 0 && (
              <div className="mt-8 w-full min-w-0 text-left">
                <p className="agent-recent-label px-1 text-muted-foreground">Recent</p>
                <div className="scrollbar-none -mx-1 mt-2 flex gap-3 overflow-x-auto px-1 pb-1">
                  {recentChats.map((conversation) => (
                    <RecentChatCard key={conversation.id} conversation={conversation} onOpen={() => onSelectConversation(conversation.id)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "scrollbar-none flex w-full min-h-0 flex-1 flex-col overflow-y-auto bg-muted/50",
            compact ? "gap-4 px-4 py-5" : "gap-5 px-4 py-8 sm:px-[max(1.5rem,calc((100%-48rem)/2))]",
          )}
        >
          {messages.map((message, messageIndex) => message.hidden ? null : <Fragment key={message.id}>
            {activeConversationId === HOME_CHAT_ID && <TimeDivider at={message.at} before={messages.slice(0, messageIndex).findLast((item) => item.at)?.at} />}
            {message.note ? (
            // A change made outside the chat, e.g. in Settings.
            <p className="flex items-center justify-center gap-2 text-center text-muted-foreground">
              <SlidersHorizontal className="size-4 shrink-0" aria-hidden="true" />
              {message.content}
            </p>
          ) : (
            <div
              className={cn("flex w-full", message.role === "user" ? "flex-col items-end" : "items-start")}
            >
              {message.role === "user" && message.author && message.author.uid !== user?.uid && (
                <p className="mb-1 px-2 surface-caption text-muted-foreground">{message.author.name}</p>
              )}
              {message.role === "assistant" && !message.content ? (
                message.trail?.length ? (
                  <div className="w-full max-w-lg"><MarketingTrail trail={message.trail} live /></div>
                ) : !message.steps?.length && messages[messageIndex - 1]?.hidden ? (
                  // The chat is carrying a run on: no new bubble for each step.
                  <TrailThinking />
                ) : message.steps?.length ? (
                  <AgentSteps steps={message.steps} live />
                ) : (
                  <span className="flex items-center gap-2 rounded-[1.5rem] border border-border bg-card px-5 py-3 text-muted-foreground" role="status" aria-live="polite">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Thinking
                  </span>
                )
              ) : (
                <div
                  className={cn(
                    "",
                    message.runStep ? "w-full max-w-lg" : compact ? "max-w-[88%]" : "max-w-[85%]",
                    message.role === "user"
                      ? "whitespace-pre-wrap rounded-[1.5rem] bg-foreground px-5 py-3 text-background"
                      : "text-foreground",
                  )}
                >
                  {message.role === "user" ? (
                    <>
                      {message.images && message.images.length > 0 && (
                        <div className={cn("flex flex-wrap gap-2", message.content || message.files?.length ? "mb-2" : "")}>
                          {message.images.map((src, index) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={`${message.id}-img-${index}`} src={src} alt="Attachment" className="max-h-40 w-auto rounded-[10px] border border-border object-cover" />
                          ))}
                        </div>
                      )}
                      {message.files && message.files.length > 0 && (
                        <div className={cn("flex flex-wrap gap-2", message.content ? "mb-2" : "")}>
                          {message.files.map((file, index) => (
                            <a
                              key={`${message.id}-file-${index}`}
                              href={file.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex max-w-[14rem] items-center gap-2 rounded-[10px] border border-border bg-background px-3 py-2 text-left text-foreground transition-colors hover:bg-muted"
                            >
                              <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                              <span className="truncate surface-caption">{file.name}</span>
                            </a>
                          ))}
                        </div>
                      )}
                      {message.content}
                    </>
                  ) : (
                    <>
                      {message.runStep && !message.trail && (
                        <p className="mb-1.5 flex items-center gap-1.5 surface-caption text-muted-foreground">
                          {message.runStep.ok ? <CircleCheck className="size-3.5" aria-hidden="true" /> : <CircleAlert className="size-3.5" aria-hidden="true" />}
                          Step {message.runStep.number} of {FLOW_STEPS.length} · {message.runStep.title}
                        </p>
                      )}
                      {message.steps && message.steps.length > 0 && <AgentSteps steps={message.steps} live={false} />}
                      {message.trail && <MarketingTrail trail={message.trail} live={false} />}
                      {message.runStep?.ok && FLOW_STEPS[message.runStep.number - 1] && (
                        <div className="mt-2.5">
                          <StepResults
                            step={FLOW_STEPS[message.runStep.number - 1].key}
                            projectId={message.runStep.projectId}
                            refresh={message.id === latestRunStep && !sending}
                            drawing={message.id === latestRunStep && Boolean(run?.pictures)}
                            onReady={message.id === latestRunStep ? () => transcriptEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" }) : undefined}
                          />
                        </div>
                      )}
                      {/* Gaia's reply sits in a white bubble on the grey transcript. A Marketing run reads as one long reply, so it has none. */}
                      {/* While a run goes on, the cards say what each step found. */}
                      {!(message.runStep?.ok && (message.runStep.more || messages[messageIndex + 1]?.hidden)) && <AgentReply content={message.content} tight={message.intro} className={message.trail ? "mt-4" : cn("w-fit max-w-full border border-border bg-card", message.intro ? "rounded-[1.25rem] rounded-tl-md px-4 py-3" : "rounded-[1.5rem] px-5 py-3")} />}
                    </>
                  )}
                  {message.form && (
                    <AgentFormCard form={message.form} disabled={sending} onSubmit={onSend} />
                  )}
                  {message.choices && (
                    <AgentChoiceButtons
                      choices={message.choices}
                      answer={messages[messageIndex + 1]?.role === "user" ? messages[messageIndex + 1].content : undefined}
                      disabled={sending}
                      onSubmit={onSend}
                    />
                  )}
                  {message.plan && (
                    <AgentPlanCard plan={message.plan} active={messageIndex === messages.length - 1} disabled={sending} onSubmit={onSend} />
                  )}
                  {message.marketingRun && (
                    <MarketingRunCard run={message.marketingRun} active={messageIndex === messages.length - 1} />
                  )}
                  {message.prompts && message.prompts.length > 0 && (
                    <div className="mt-2 flex flex-col gap-2">
                      {message.prompts.map((prompt) => (
                        <PromptCard key={prompt} prompt={prompt} disabled={sending} onSelect={() => onSend(prompt)} />
                      ))}
                    </div>
                  )}
                  {message.chats && message.chats.length > 0 && (
                    <div className="mt-2 flex w-72 max-w-full flex-col gap-2">
                      {message.chats.map((link) => <LinkedChatCard key={link.id} link={link} />)}
                    </div>
                  )}
                  {message.links && message.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {message.links.map((item) => (
                        <Button key={item.label} asChild size="sm">
                          {item.external
                            ? <a href={item.href} target="_blank" rel="noreferrer">{item.label}</a>
                            // On a phone the chat covers the page, so it closes to show where the button went.
                            : <Link href={item.href} onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) agent?.setOpen(false) }}>{item.label}</Link>}
                        </Button>
                      ))}
                    </div>
                  )}
                  {message.link && (
                    <Link href={message.link.href} className="mt-2 inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                      {message.link.label}
                    </Link>
                  )}
                  {message.artifacts?.length && onOpenArtifact ? (
                    <div className="mt-3 flex flex-col gap-2">
                      {message.artifacts.map((artifact) => (
                        <ArtifactCard
                          key={`${artifact.kind}-${artifact.id}`}
                          artifact={artifact}
                          active={activeArtifactId === artifact.id}
                          onOpen={() => onOpenArtifact(artifact)}
                        />
                      ))}
                    </div>
                  ) : null}
                  {message.role === "assistant" && message.content && !message.intro && !(sending && messageIndex === messages.length - 1) && !(message.trail && messages[messageIndex + 1]?.hidden) && !message.runStep?.more && (
                    <ResponseActions
                      message={message}
                      latest={messageIndex === messages.length - 1}
                      sending={sending}
                      onFeedback={onFeedback}
                      onRetry={() => onSend("Please give me a different response to my last request without repeating any actions already completed.")}
                      onNewChat={onNewChat}
                    />
                  )}
                </div>
              )}
            </div>
          )}</Fragment>)}
          {run && !(sending && !messages[messages.length - 1]?.content) && <CampaignProgress run={run} />}
          <div ref={transcriptEnd} />
        </div>
      )}

      {(messages.length > 0 || minimalWelcome || welcomeContent) && composer}
    </div>
  )
}
