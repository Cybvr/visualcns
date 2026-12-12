"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type DragEvent, type FormEvent, type ReactNode } from "react"
import { ArrowRight, ArrowUp, ArrowUpRight, Check, ChevronDown, Copy, Download, ImageIcon, Loader2, Mail, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Sparkles, Swords, Tag, Trash2, Upload, Users, X } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { CompanyPageContext, useSectionCount } from "@/components/company/company-page-context"
import { SocialIcon } from "@/components/company/social-icon"
import { NgaiMark } from "@/components/agent/ngai-mark"
import { CollectionView, type CollectionColumn } from "@/components/dashboard/collection-view"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { CLIENT_FILE_MAX_BYTES, uploadFileToStorage } from "@/lib/documents"
import { FLOW_STEPS, hostOf, type Ad, type Audience, type Customer, type Email, type FlowState, type FlowStep, type Person } from "@/lib/marketing-flow"
import { cn } from "@/lib/utils"

/*
 * Marketing Home: the company enters its website, then each step runs in turn
 * and ticks off. Home shows the research, competitors and audiences; what the
 * later steps find lives on its own page: Leads, Outreach, Social Media and Ads.
 */

function useFlowApi(companyId: string) {
  const { user } = useAuth()
  const userRef = useRef(user)
  userRef.current = user
  return useCallback(async (body?: Record<string, unknown>): Promise<{ flow: FlowState }> => {
    const current = userRef.current
    if (!current) throw new Error("Please sign in to use Marketing.")
    const token = await current.getIdToken()
    const response = await fetch(body ? "/api/marketing" : `/api/marketing?companyId=${encodeURIComponent(companyId)}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify({ companyId, ...body }) } : {}),
    })
    const data = await response.json().catch(() => ({}))
    // `detail` is sent only outside production, so the raw cause surfaces while debugging.
    const problem = data?.detail ? `${data.error || "That step didn't finish."} — ${data.detail}` : data?.error
    if (!response.ok) throw Object.assign(new Error(problem || "Something went wrong. Please try again."), { status: response.status })
    return data
  }, [companyId])
}

type FlowApi = (body?: Record<string, unknown>) => Promise<{ flow: FlowState }>

/**
 * Where the flow lives when it isn't a company's: the public Marketing page runs the
 * first steps for a visitor, and `onGate` asks them to sign up for the rest.
 */
export type FlowSource = { key: string; api: FlowApi; onGate: () => void }
export const FlowSourceContext = createContext<FlowSource | null>(null)

/** A visitor's run from the public Marketing page, kept in their browser until they have a company. */
const GUEST_RUN_KEY = "visualcns:marketing-guest"
export function readGuestRun(): FlowState | null {
  try {
    const value = JSON.parse(localStorage.getItem(GUEST_RUN_KEY) || "null") as FlowState | null
    return value && typeof value.website === "string" ? value : null
  } catch {
    return null
  }
}
export function saveGuestRun(flow: FlowState | null) {
  try {
    if (flow) localStorage.setItem(GUEST_RUN_KEY, JSON.stringify(flow))
    else localStorage.removeItem(GUEST_RUN_KEY)
  } catch {
    // Private browsing: the run just isn't remembered.
  }
}

/** Thrown by a guest source when a step needs an account; the sign-up box is already open. */
export const GATED = "gated"
const isGated = (error: unknown) => (error as { code?: string })?.code === GATED

/**
 * Done means it found something, the company skipped it, or the run already went past it.
 * An empty list with nothing after it is where the run stopped.
 */
const has = (flow: FlowState | null, step: FlowStep): boolean => {
  const value = flow?.[step]
  if (!value) return false
  if (!Array.isArray(value) || value.length > 0 || flow?.skipped?.includes(step)) return true
  const index = FLOW_STEPS.findIndex((item) => item.key === step)
  return FLOW_STEPS.slice(index + 1).some((item) => Boolean(flow?.[item.key]))
}
const NOTHING_FOUND: Partial<Record<FlowStep, string>> = { customers: "No companies found." }

// One copy of each company's flow, shared by Home, Leads, Outreach, Social and Ads,
// so a run keeps updating every page while you move between them.
const flows = new Map<string, FlowState>()
const listeners = new Set<() => void>()
const loading = new Map<string, Promise<void>>()
function setStored(companyId: string, flow: FlowState) {
  flows.set(companyId, flow)
  listeners.forEach((listener) => listener())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** The company's saved flow, loaded once and shared across the Marketing pages. */
function useFlow() {
  const source = useContext(FlowSourceContext)
  const company = useContext(CompanyPageContext)?.company
  const { user, loading: authLoading } = useAuth()
  const companyApi = useFlowApi(company?.id ?? "")
  const api = source?.api ?? companyApi
  const key = source?.key ?? company?.id ?? ""
  const flow = useSyncExternalStore(subscribe, () => flows.get(key) ?? null, () => null)
  const [error, setError] = useState("")
  const ready = Boolean(source) || Boolean(user)

  useEffect(() => {
    if (!ready || !key || flows.has(key)) return
    if (!loading.has(key)) {
      loading.set(key, api().then(({ flow: loaded }) => setStored(key, loaded)).finally(() => loading.delete(key)))
    }
    loading.get(key)!.catch((caught) => setError(caught instanceof Error ? caught.message : "Couldn't load Marketing."))
  }, [api, key, ready])

  const set = useCallback((next: FlowState) => setStored(key, next), [key])
  const act = useCallback(async (body: Record<string, unknown>) => {
    try {
      set((await api(body)).flow)
    } catch (caught) {
      if (isGated(caught)) return
      toast.error(caught instanceof Error ? caught.message : "Couldn't save that.")
    }
  }, [api, set])

  return { flow, error, signedOut: !source && !authLoading && !user, api, set, act, source, website: company?.website ?? "" }
}

export function MarketingFlowSection() {
  const { flow, error: loadError, signedOut, api, set: setFlow, act, source, website: companyWebsite } = useFlow()
  const [running, setRunning] = useState<FlowStep | null>(null)
  const [failed, setFailed] = useState<{ step: FlowStep; message: string; gated?: boolean } | null>(null)
  const [open, setOpen] = useState<FlowStep | null>(null)
  const [website, setWebsite] = useState(companyWebsite)
  // Ngai's Start button opens this page with ?run=<website>: the run starts here, where its steps show.
  const runParam = useSearchParams().get("run")?.trim() ?? ""
  const router = useRouter()
  const pathname = usePathname()
  const startedFromChat = useRef("")

  // Once loaded: the saved website, and the step to show open.
  const loaded = Boolean(flow)
  useEffect(() => {
    if (!flow || runParam) return
    // A company that hasn't run yet picks up the run its owner started before signing up.
    const guestRun = source ? null : readGuestRun()
    if (guestRun?.research && !flow.research) {
      saveGuestRun(null)
      setWebsite(guestRun.website)
      void api({ action: "import", website: guestRun.website }).then(({ flow: imported }) => {
        setFlow(imported)
        if (!imported.research) return
        setOpen("competitors")
        const next = FLOW_STEPS.find((step) => !has(imported, step.key))
        if (next) void runFrom(next.key)
      }).catch(() => undefined)
      return
    }
    if (flow.website) setWebsite(flow.website)
    setOpen((current) => current ?? ([...FLOW_STEPS].reverse().find((step) => flow[step.key])?.key ?? null))
    // A run that stopped part way picks up where it left off.
    const next = FLOW_STEPS.find((step) => !has(flow, step.key))
    if (!flow.research || !next) return
    // A step that ran and found nothing waits on that step for Try again or Skip.
    if (flow[next.key]) setFailed({ step: next.key, message: NOTHING_FOUND[next.key] ?? "Nothing found." })
    else void runFrom(next.key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])

  useEffect(() => {
    if (!flow || !runParam || running || startedFromChat.current === runParam) return
    startedFromChat.current = runParam
    // Drop ?run= so a reload doesn't start it again.
    router.replace(pathname, { scroll: false })
    setWebsite(runParam)
    setOpen(null)
    void runFrom("research", runParam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, runParam])

  /** Runs from one step to the end, saving and ticking off each one. */
  async function runFrom(start: FlowStep, site?: string) {
    setFailed(null)
    const startIndex = FLOW_STEPS.findIndex((step) => step.key === start)
    for (const { key } of FLOW_STEPS.slice(startIndex)) {
      setRunning(key)
      // Two tries. Plan, setup and input problems (4xx, 503) don't get better with a second try.
      for (let attempt = 1; ; attempt++) {
        try {
          const { flow: next } = await api({ action: "run", step: key, ...(key === "research" && site ? { website: site } : {}) })
          setFlow(next)
          setOpen(key)
          break
        } catch (error) {
          if (isGated(error)) {
            setFailed({ step: key, message: "", gated: true })
            setRunning(null)
            return
          }
          const status = (error as { status?: number }).status
          const retry = attempt < 2 && (status === undefined || status === 502)
          if (retry) continue
          setFailed({ step: key, message: status === undefined ? "Network error." : error instanceof Error ? error.message : "That step didn't finish." })
          setRunning(null)
          return
        }
      }
    }
    setRunning(null)
  }

  /** Skips a step, then carries on with the rest. */
  async function skip(step: FlowStep) {
    setFailed(null)
    try {
      setFlow((await api({ action: "skip", step })).flow)
    } catch (error) {
      if (isGated(error)) return
      setFailed({ step, message: error instanceof Error ? error.message : "Couldn't skip that step." })
      return
    }
    const next = FLOW_STEPS[FLOW_STEPS.findIndex((item) => item.key === step) + 1]
    if (next) void runFrom(next.key)
  }

  function start(event: FormEvent) {
    event.preventDefault()
    if (!website.trim() || running) return
    void runFrom("research", website.trim())
  }

  if (signedOut) return <p className="mt-6 text-sm text-muted-foreground">Please sign in to use Marketing.</p>
  if (loadError) return <p className="mt-6 text-sm text-destructive">{loadError}</p>
  if (!flow) {
    return (
      <div className="mt-6 space-y-3" aria-busy="true">
        {FLOW_STEPS.map((step) => <div key={step.key} className="h-14 animate-pulse rounded-lg bg-muted/50" />)}
      </div>
    )
  }

  const started = has(flow, "research") || running !== null
  const done = FLOW_STEPS.filter((step) => has(flow, step.key)).length

  return (
    <div className="mx-auto mt-5 w-full max-w-3xl min-w-0">
      {!started ? (
        <form onSubmit={start} className="mx-auto flex w-full max-w-xl flex-col items-center py-10 text-center sm:py-16">
          <h2 className="text-xl font-medium leading-snug tracking-[-0.02em] sm:text-2xl">
            Turn your website into customers
          </h2>
          <p className="mt-4 text-base text-muted-foreground">Learns what you sell, finds who buys it, and writes your emails, posts and ads.</p>
          {/* The same card as the dashboard's "Work with Ngai" box: a quiet field with a round send button. */}
          <div className="mt-8 flex w-full flex-col rounded-3xl border border-border bg-card p-4 text-left shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
            <Input
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
              placeholder="Paste your website, e.g. yourcompany.com"
              aria-label="Your website"
              inputMode="url"
              autoComplete="url"
              className="h-10 border-0 bg-transparent px-1 text-base shadow-none focus-visible:ring-0 md:text-base"
            />
            <div className="mt-2 flex items-center gap-1">
              <NgaiMark className="size-6 shrink-0" />
              <button
                type="submit"
                disabled={!website.trim() || Boolean(running)}
                aria-label="Start"
                className="ml-auto flex size-8 items-center justify-center rounded-full bg-foreground text-background outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
              >
                <ArrowUp className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <HowItWorks />
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{hostOf(flow.website)}</span>
            {" · "}
            {running ? `Step ${FLOW_STEPS.findIndex((step) => step.key === running) + 1} of ${FLOW_STEPS.length}` : `${done}/${FLOW_STEPS.length}`}
          </p>
        </div>
      )}

      {started && (
        <ol className="mt-5 divide-y divide-border">
          {FLOW_STEPS.map((step, index) => {
            const isDone = has(flow, step.key)
            const isRunning = running === step.key
            const isFailed = failed?.step === step.key
            const isOpen = open === step.key && isDone
            const isSkipped = flow.skipped?.includes(step.key)
            // Found nothing but the run went on past it (so it reads as done): offer a retry.
            const value = flow[step.key]
            const isEmptyDone = isDone && !isSkipped && Boolean(NOTHING_FOUND[step.key]) && Array.isArray(value) && value.length === 0
            return (
              <li key={step.key}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 py-3 text-left disabled:cursor-default"
                  disabled={!isDone}
                  aria-expanded={isDone ? isOpen : undefined}
                  onClick={() => setOpen(isOpen ? null : step.key)}
                >
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      isDone ? "bg-foreground text-background" : isFailed ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground",
                    )}
                    aria-hidden="true"
                  >
                    {isRunning ? <Loader2 className="size-4 animate-spin" /> : isDone ? <Check className="size-4" /> : index + 1}
                  </span>
                  <span className={cn("flex-1 text-base font-semibold sm:text-lg", !isDone && !isRunning && "text-muted-foreground")}>{index + 1}. {step.title}</span>
                  {isDone && !isSkipped && !isEmptyDone && <StepCounts flow={flow} step={step.key} className="hidden shrink-0 text-xs text-muted-foreground sm:inline" />}
                  {isSkipped && <span className="shrink-0 text-sm text-muted-foreground">Skipped</span>}
                  {isDone && !isSkipped && <ChevronDown className={cn("size-5 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} aria-hidden="true" />}
                </button>
                {isFailed && failed.gated && (
                  <div className="mb-4 ml-10 flex flex-col items-start gap-3 rounded-2xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-center">
                    <p className="min-w-0 flex-1 text-sm text-muted-foreground">Create a free account to find who buys from you and get your emails, posts and ads written.</p>
                    <Button type="button" className="shrink-0" onClick={() => source?.onGate()}>Continue <ArrowRight className="size-4" aria-hidden="true" /></Button>
                  </div>
                )}
                {isFailed && !failed.gated && (
                  <div className="mb-3 ml-10 flex items-center gap-2 text-sm">
                    <p className="min-w-0 flex-1 text-destructive">{failed.message}</p>
                    <Button type="button" size="icon" variant="outline" className="size-8 shrink-0" aria-label="Try again" title="Try again" onClick={() => void runFrom(step.key)}><RotateCcw className="size-4" aria-hidden="true" /></Button>
                    {step.key !== "research" && <Button type="button" size="sm" className="shrink-0" onClick={() => void skip(step.key)}>Skip</Button>}
                  </div>
                )}
                {isOpen && !isSkipped && (
                  <div className="pb-5">
                    {isEmptyDone ? (
                      <Card className="flex items-center gap-3">
                        <p className="min-w-0 flex-1 text-muted-foreground">{NOTHING_FOUND[step.key]}</p>
                        <Button type="button" size="icon" variant="outline" className="size-8 shrink-0" aria-label="Try again" title="Try again" onClick={() => void runFrom(step.key)}><RotateCcw className="size-4" aria-hidden="true" /></Button>
                      </Card>
                    ) : (
                      <StepBody step={step.key} flow={flow} act={act} />
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

/** Example cards under Start, one per stage of the run. */
const HOW_IT_WORKS: { title: string; head?: [string, string]; rows: [string, string][] }[] = [
  { title: "Learns what you sell", rows: [["freshcrumb.com", "Wholesale bread for cafes and hotels"]] },
  { title: "Finds your competitors", head: ["Competitor", "Website"], rows: [["Daily Loaf", "dailyloaf.com"], ["Bakehouse Supply", "bakehouse.co"], ["Crust & Co", "crustco.com"]] },
  { title: "Figures out who buys it", head: ["Audience", "Pain"], rows: [["Cafes", "Stale stock"], ["Boutique hotels", "Breakfast costs"], ["Caterers", "Late deliveries"]] },
  { title: "Finds the companies and who decides", head: ["Company", "Contact"], rows: [["Bean There Cafe", "Ada Obi, Owner"], ["The Linden Hotel", "Tom Reyes, GM"], ["Plate Catering", "Sara Lin, Founder"]] },
  { title: "Writes your emails, posts and ads", head: ["Ready", "Count"], rows: [["Emails", "12"], ["Posts", "3"], ["Ads", "3"]] },
]

function HowItWorks() {
  return (
    <div className="mt-14 w-full text-left">
      {HOW_IT_WORKS.map((card, index) => (
        // Each card sticks a little lower than the last, so they stack like a deck as you scroll.
        <section
          key={card.title}
          style={{ top: `${72 + index * 14}px` }}
          className="sticky mb-6 min-h-[22rem] rounded-3xl border border-border bg-card p-6 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] sm:p-8"
        >
          <h3 className="text-3xl font-normal leading-tight tracking-tight sm:text-4xl">{card.title}</h3>
          <div className="mt-6 overflow-hidden rounded-2xl border border-border">
            {card.head && (
              <div className="flex justify-between bg-muted/60 px-5 py-4 text-sm uppercase tracking-wider text-muted-foreground">
                <span>{card.head[0]}</span>
                <span>{card.head[1]}</span>
              </div>
            )}
            <ul className="divide-y divide-border">
              {card.rows.map(([left, right]) => (
                <li key={left} className={cn("flex px-5 py-4 text-lg", card.head ? "items-center justify-between gap-4" : "flex-col gap-3 bg-muted/60 py-6")}>
                  <span className="font-medium">{left}</span>
                  <span className={cn("text-muted-foreground", card.head && "shrink-0 text-right")}>{right}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  )
}

type Act = (body: Record<string, unknown>) => Promise<void>

function StepBody({ step, flow, act }: { step: FlowStep; flow: FlowState; act: Act }) {
  switch (step) {
    case "research": return <ResearchStep flow={flow} />
    case "competitors": return <CompetitorsStep flow={flow} act={act} />
    case "audiences": return <AudiencesStep flow={flow} />
    case "customers": return <CustomersStep flow={flow} act={act} />
    case "emails": return <EmailsStep flow={flow} act={act} />
    case "social": return <SocialStep flow={flow} act={act} />
    case "ads": return <AdsStep flow={flow} act={act} />
  }
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border border-border bg-card p-5 shadow-sm", className)}>{children}</div>
}

function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-xs font-medium uppercase tracking-wider text-muted-foreground", className)}>{children}</p>
}

const BADGE = "inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground"

function Chips({ items, icon }: { items: string[]; icon?: ReactNode }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item} className={BADGE}>{icon}{item}</li>
      ))}
    </ul>
  )
}

function Favicon({ url, name, large }: { url: string; name: string; large?: boolean }) {
  const host = hostOf(url)
  if (!host) return <span className={cn("flex shrink-0 items-center justify-center bg-muted font-semibold text-muted-foreground", large ? "size-10 rounded-lg text-sm" : "size-6 rounded text-[10px]")} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`} alt="" className={cn("shrink-0", large ? "size-10 rounded-lg" : "size-6 rounded")} loading="lazy" />
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
      <X className="size-4" aria-hidden="true" />
    </button>
  )
}

function copy(text: string) {
  void navigator.clipboard.writeText(text).then(() => toast.success("Copied."), () => toast.error("Couldn't copy."))
}

function FoundPill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
      <Check className="size-3.5" aria-hidden="true" />{children}
    </span>
  )
}

function ResearchStep({ flow }: { flow: FlowState }) {
  const research = flow.research!
  return (
    <Card>
      <div className="flex items-center gap-4">
        <Favicon url={research.website} name={research.name} large />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{research.name}</p>
          <a href={research.website} target="_blank" rel="noreferrer" className="text-sm text-muted-foreground hover:underline">{hostOf(research.website)}</a>
        </div>
        <FoundPill>Found</FoundPill>
      </div>
      <p className="mt-4 text-[15px] leading-relaxed">{research.summary}</p>
      <Label className="mt-5">Keywords</Label>
      <Chips items={research.keywords} />
    </Card>
  )
}

function CompetitorsStep({ flow }: { flow: FlowState; act: Act }) {
  const data = flow.competitors!
  return (
    <Card>
      <Label>Your product</Label>
      <p className="mt-1 text-lg font-semibold">{data.product}</p>
      <ul className="mt-3 space-y-2">
        {data.points.map((point) => (
          <li key={point} className="flex gap-2 text-[15px]"><Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{point}</li>
        ))}
      </ul>
      <Label className="mt-6">How buyers search</Label>
      <ul className="mt-2 flex flex-wrap gap-2">
        {data.searches.map((item) => (
          <li key={item} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
            <Search className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{item}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-center gap-2">
        <Label>Competitors</Label>
        <FoundPill>{data.competitors.length} found</FoundPill>
      </div>
      {data.competitors.length > 0 && (
        <ul className="mt-2 grid grid-cols-2 gap-2">
          {data.competitors.map((item) => (
            <li key={item.url}>
              <a href={item.url} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 hover:bg-muted">
                <Favicon url={item.url} name={item.name} />
                <span className="min-w-0 truncate text-sm font-medium">{hostOf(item.url)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function keywordsOf(flow: FlowState) {
  const seen = new Set<string>()
  const words: string[] = []
  for (const word of [...(flow.myKeywords ?? []), ...(flow.research?.keywords ?? [])]) {
    const key = word.toLowerCase()
    if (key && !seen.has(key)) { seen.add(key); words.push(word) }
  }
  return words
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

function StepCounts({ flow, step, className }: { flow: FlowState; step: FlowStep; className?: string }) {
  if (step === "customers") return <LeadsCounts flow={flow} className={className} />
  const text = (() => {
    switch (step) {
      case "research": {
        const n = keywordsOf(flow).length
        return n ? plural(n, "keyword", "keywords") : ""
      }
      case "competitors":
        return plural(flow.competitors?.competitors.length ?? 0, "competitor", "competitors")
      case "audiences":
        return plural(flow.audiences?.length ?? 0, "audience", "audiences")
      case "emails": {
        const emails = flow.emails ?? []
        const sent = emails.filter((email) => email.sent).length
        return sent ? `${plural(emails.length, "email", "emails")} · ${sent} sent` : plural(emails.length, "email", "emails")
      }
      case "social": {
        const posts = flow.social?.posts ?? []
        return plural(posts.length, "post", "posts")
      }
      case "ads": {
        const ads = flow.ads ?? []
        return plural(ads.length, "ad", "ads")
      }
    }
  })()
  return text ? <span className={className}>{text}</span> : null
}

function LeadsCounts({ flow, className }: { flow: FlowState; className?: string }) {
  const customers = flow.customers ?? []
  const contacts = customers.filter((item) => flow.people?.some((person) => person.customerId === item.id)).length
  const emails = customers.filter((item) => flow.people?.some((person) => person.customerId === item.id && person.email)).length
  return (
    <span className={className}>
      {plural(customers.length, "company", "companies")} · {plural(contacts, "contact", "contacts")} · {plural(emails, "email", "emails")}
    </span>
  )
}

/** Step 4 on Home: every company found, each with its decision maker and email. */
function CustomersStep({ flow, act }: { flow: FlowState; act: Act }) {
  const customers = flow.customers!
  if (!customers.length) return <Card><p className="text-muted-foreground">No companies found.</p></Card>
  const contactFor = (customerId: string) => flow.people?.find((person) => person.customerId === customerId)
  const cols = "md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_11.5rem_1.75rem] md:items-center md:gap-4"
  return (
    <div className="space-y-4">
      <LeadsCounts flow={flow} className="block text-xs text-muted-foreground sm:hidden" />
      <div>
        <div className={cn("hidden border-b border-border pb-2.5 text-xs font-medium uppercase tracking-wider text-muted-foreground md:grid", cols)}>
          <span>Company</span>
          <span>Contact</span>
          <span>Email</span>
          <span className="sr-only">Remove</span>
        </div>
        <ul className="divide-y divide-border">
          {customers.map((item) => {
            const contact = contactFor(item.id)
            return (
              <li key={item.id} className={cn("grid grid-cols-1 gap-3 py-5", cols)}>
                <div className="flex min-w-0 items-start gap-3">
                  <Favicon url={item.url} name={item.name} large />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold leading-snug">{item.name}</p>
                      {[item.country, item.industry].filter(Boolean).map((tag) => (
                        <span key={tag} className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{tag}</span>
                      ))}
                    </div>
                    {item.url && hostOf(item.url) && (
                      <a href={item.url} target="_blank" rel="noreferrer" className="mt-0.5 block truncate text-xs text-muted-foreground hover:underline">{hostOf(item.url)}</a>
                    )}
                    {item.description && <p className="mt-1 line-clamp-2 text-sm leading-snug text-muted-foreground">{item.description}</p>}
                  </div>
                </div>

                <div className="min-w-0">
                  {contact ? (
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground" aria-hidden="true">{initials(contact.name)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-sm font-semibold">
                          <span className="truncate">{contact.name}</span>
                          {contact.linkedin && <a href={contact.linkedin} target="_blank" rel="noreferrer" aria-label={`${contact.name} on LinkedIn`} className="shrink-0"><SocialIcon platform="linkedin" /></a>}
                        </p>
                        {contact.title && <p className="truncate text-xs text-muted-foreground">{contact.title}</p>}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No contact yet</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 md:block">
                  {contact ? <PersonEmail person={contact} act={act} /> : <FindContactsButton act={act} customerId={item.id} />}
                  <div className="md:hidden">
                    <RemoveButton label={`Remove ${item.name}`} onClick={() => void act({ action: "remove", step: "customers", id: item.id })} />
                  </div>
                </div>

                <div className="hidden justify-end md:flex">
                  <RemoveButton label={`Remove ${item.name}`} onClick={() => void act({ action: "remove", step: "customers", id: item.id })} />
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      <FindMoreButton act={act} />
    </div>
  )
}

/** Searches for more leads and adds the new companies to the list, keeping what's there. */
function FindMoreButton({ act }: { act: Act }) {
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    await act({ action: "find-more", step: "customers" })
    setBusy(false)
  }
  return (
    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void run()}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />} {busy ? "Finding more..." : "Find more leads"}
    </Button>
  )
}

/** Generate an image for a post or ad; running it again retries. */
function GenerateImageButton({ act, step, id, hasImage, variant = "outline", className }: { act: Act; step: "social" | "ads"; id: string; hasImage: boolean; variant?: "outline" | "default"; className?: string }) {
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    await act({ action: "generate-image", step, id })
    setBusy(false)
  }
  return (
    <Button type="button" variant={variant} size="sm" className={className} disabled={busy} onClick={() => void run()}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />} {busy ? "Generating..." : hasImage ? "Regenerate" : "Generate image"}
    </Button>
  )
}

function AudiencesStep({ flow }: { flow: FlowState }) {
  return (
    <Card className="p-0">
      <ul className="divide-y divide-border">
        {flow.audiences!.map((audience) => (
          <li key={audience.id} className="px-5 py-4 text-[15px] font-medium">{audience.name}</li>
        ))}
      </ul>
    </Card>
  )
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")

/** A step's own page: what the run found, plus what the company adds. Works before any run. */
function StepPage({ render }: { render: (flow: FlowState, act: Act) => ReactNode }) {
  const { flow, error, signedOut, act } = useFlow()
  if (signedOut) return <p className="mt-6 text-sm text-muted-foreground">Please sign in to use Marketing.</p>
  if (error) return <p className="mt-6 text-sm text-destructive">{error}</p>
  if (!flow) return <div className="mt-6 h-40 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />
  return <div className="mt-5 w-full min-w-0">{render(flow, act)}</div>
}

type Field = { name: string; placeholder: string; required?: boolean; type?: string; multiline?: boolean; options?: { value: string; label: string }[] }

/** A small window of fields, used to add or edit one item. */
function FieldsDialog({ open, onOpenChange, title, fields, initial, submitLabel, onSubmit }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  fields: Field[]
  initial?: Record<string, string>
  submitLabel: string
  onSubmit: (values: Record<string, string>) => Promise<void>
}) {
  const start = () => Object.fromEntries(fields.map((field) => [field.name, initial?.[field.name] ?? ""]))
  const [values, setValues] = useState<Record<string, string>>(start)
  const [busy, setBusy] = useState(false)
  const ready = fields.every((field) => !field.required || (values[field.name] ?? "").trim())
  const set = (name: string, value: string) => setValues((current) => ({ ...current, [name]: value }))
  useEffect(() => {
    if (open) setValues(start())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    await onSubmit(values)
    setBusy(false)
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">{title}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          {fields.map((field) => field.options ? (
            <Select key={field.name} value={values[field.name] || NONE} onValueChange={(value) => set(field.name, value === NONE ? "" : value)}>
              <SelectTrigger aria-label={field.placeholder} className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{field.placeholder}</SelectItem>
                {field.options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : field.multiline ? (
            <Textarea key={field.name} value={values[field.name]} onChange={(event) => set(field.name, event.target.value)} placeholder={field.placeholder} aria-label={field.placeholder} rows={6} />
          ) : (
            <Input key={field.name} type={field.type} value={values[field.name]} onChange={(event) => set(field.name, event.target.value)} placeholder={field.placeholder} aria-label={field.placeholder} maxLength={300} />
          ))}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!ready || busy}>{busy ? "Saving..." : submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const NONE = "__none"

export function KeywordsSection() {
  return <StepPage render={(flow, act) => <KeywordsList flow={flow} act={act} />} />
}

export function CompetitorsSection() {
  return <StepPage render={(flow, act) => <CompetitorsList flow={flow} act={act} />} />
}

function CompetitorsList({ flow, act }: { flow: FlowState; act: Act }) {
  const [open, setOpen] = useState(false)
  const competitors = flow.competitors?.competitors ?? []
  useSectionCount(competitors.length)
  const nameOf = (item: { name: string; url: string }) => item.name || hostOf(item.url) || item.url
  return (
    <>
      <CollectionView
        items={competitors}
        getKey={(item) => item.url}
        searchFields={(item) => [item.name, item.url]}
        searchPlaceholder="Search competitors"
        viewKey="marketing-competitors"
        fixedView="list"
        createAction={{ label: "New competitor", onClick: () => setOpen(true) }}
        empty={{ icon: Swords, title: "No competitors yet", description: "Add the companies you're up against.", action: <Button onClick={() => setOpen(true)}>New competitor</Button> }}
        card={(item) => ({
          title: nameOf(item),
          icon: <Favicon url={item.url} name={nameOf(item)} />,
        })}
        row={(item) => ({ subtitle: <a href={item.url} target="_blank" rel="noreferrer" className="hover:underline">{hostOf(item.url) || item.url}</a> })}
        itemActions={(item) => ({
          noun: "competitor",
          name: nameOf(item),
          onDelete: () => act({ action: "remove", step: "competitors", id: item.url }),
          deleteMessage: `${nameOf(item)} will be removed from your competitors.`,
        })}
      />
      <FieldsDialog open={open} onOpenChange={setOpen} title="New competitor" fields={[{ name: "name", placeholder: "Company name" }, { name: "url", placeholder: "Website", required: true }]} submitLabel="Add" onSubmit={(values) => act({ action: "add", step: "competitors", ...values })} />
    </>
  )
}

export function AudiencesSection() {
  return <StepPage render={(flow, act) => <AudiencesList flow={flow} act={act} />} />
}

function AudiencesList({ flow, act }: { flow: FlowState; act: Act }) {
  const [open, setOpen] = useState(false)
  const audiences = flow.audiences ?? []
  useSectionCount(audiences.length)
  return (
    <>
      <CollectionView
        items={audiences}
        getKey={(audience) => audience.id}
        searchFields={(audience) => [audience.name]}
        searchPlaceholder="Search audiences"
        viewKey="marketing-audiences"
        fixedView="list"
        createAction={{ label: "New audience", onClick: () => setOpen(true) }}
        empty={{ icon: Users, title: "No audiences yet", description: "Add the groups of people you want to reach.", action: <Button onClick={() => setOpen(true)}>New audience</Button> }}
        card={(audience) => ({
          title: audience.name,
          icon: <Users className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <Users className="size-8 text-muted-foreground/60" aria-hidden="true" />,
        })}
        itemActions={(audience) => ({
          noun: "audience",
          name: audience.name,
          onDelete: () => act({ action: "remove", step: "audiences", id: audience.id }),
          deleteMessage: `${audience.name} will be removed from your audiences.`,
        })}
      />
      <FieldsDialog open={open} onOpenChange={setOpen} title="New audience" fields={[{ name: "name", placeholder: "Audience", required: true }]} submitLabel="Add" onSubmit={(values) => act({ action: "add", step: "audiences", ...values })} />
    </>
  )
}

function KeywordsList({ flow, act }: { flow: FlowState; act: Act }) {
  const [open, setOpen] = useState(false)
  // Your keywords and the ones research found, as one list (deduped, yours first).
  const words = keywordsOf(flow)
  const seen = new Set(words.map((word) => word.toLowerCase()))
  useSectionCount(words.length)
  const save = (next: string[]) => act({ action: "keywords", keywords: next })

  async function add(value: string) {
    const fresh = value.split(",").map((item) => item.trim()).filter((item) => item && !seen.has(item.toLowerCase()))
    if (fresh.length) await save([...words, ...fresh])
  }

  return (
    <>
      <CollectionView
        items={words}
        getKey={(word) => word}
        searchFields={(word) => [word]}
        searchPlaceholder="Search keywords"
        viewKey="marketing-keywords"
        fixedView="list"
        createAction={{ label: "New keyword", onClick: () => setOpen(true) }}
        empty={{ icon: Tag, title: "No keywords yet", description: "Add the terms you want to rank and be found for.", action: <Button onClick={() => setOpen(true)}>New keyword</Button> }}
        card={(word) => ({
          title: word,
          icon: <Tag className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <Tag className="size-8 text-muted-foreground/60" aria-hidden="true" />,
        })}
        itemActions={(word) => ({
          noun: "keyword",
          name: word,
          onRename: (name) => save(words.map((item) => (item === word ? name.trim() : item)).filter(Boolean)),
          onDelete: () => save(words.filter((item) => item !== word)),
          deleteMessage: `${word} will be removed from your keywords.`,
        })}
      />
      <FieldsDialog open={open} onOpenChange={setOpen} title="New keyword" fields={[{ name: "keyword", placeholder: "Keyword", required: true }]} submitLabel="Add" onSubmit={(values) => add(values.keyword)} />
    </>
  )
}

/** The Marketing run's saved state and its actions, for the Leads page. */
export function useMarketingLeads() {
  const { flow, act } = useFlow()
  return { flow, act }
}

export { Favicon as LeadFavicon }

function FindContactsButton({ act, customerId }: { act: Act; customerId: string }) {
  const [busy, setBusy] = useState(false)
  async function find() {
    setBusy(true)
    await act({ action: "find-contacts", ids: [customerId] })
    setBusy(false)
  }
  return (
    <Button type="button" variant="outline" size="sm" className="h-8 px-3 text-xs font-semibold" disabled={busy} onClick={() => void find()}>
      {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />} {busy ? "Finding..." : "Find contacts"}
    </Button>
  )
}

function FindEmailsButton({ act, label, ids }: { act: Act; label: string; ids?: string[] }) {
  const [busy, setBusy] = useState(false)
  async function find() {
    setBusy(true)
    await act({ action: "find-emails", ...(ids ? { ids } : {}) })
    setBusy(false)
  }
  return (
    <Button type="button" variant="outline" size="sm" className="h-8 px-3 text-xs font-semibold" disabled={busy} onClick={() => void find()}>
      {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />} {busy ? "Looking..." : label}
    </Button>
  )
}

/** A decision maker's address, where it came from, or a way to look for one. */
function PersonEmail({ person, act }: { person: Person; act: Act }) {
  if (person.email) {
    return (
      <div className="min-w-0 space-y-1">
        <button type="button" className="block max-w-full truncate text-left text-xs font-medium text-foreground hover:underline" title="Copy" onClick={() => copy(person.email!)}>{person.email}</button>
        <span className={cn("inline-block rounded px-1.5 py-0.5 text-[11px]", person.emailSource === "hunter" && (person.emailScore ?? 0) >= 80 ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}>
          {person.emailSource === "website" ? "From their website" : person.emailScore !== undefined ? `${person.emailScore}% sure` : "Found"}
        </span>
      </div>
    )
  }
  if (person.emailSource === "none") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">No email</span>
        <FindEmailsButton act={act} ids={[person.id]} label="Look again" />
      </div>
    )
  }
  return <FindEmailsButton act={act} ids={[person.id]} label="Find email" />
}

/** Outreach: one email for each decision maker. */
export function OutreachSection() {
  return <StepPage render={(flow, act) => <OutreachList flow={flow} act={act} />} />
}

type EmailFilter = "all" | "drafts" | "sent"

function OutreachList({ flow, act }: { flow: FlowState; act: Act }) {
  const company = useContext(CompanyPageContext)?.company
  const [filter, setFilter] = useState<EmailFilter>("all")
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Email | null>(null)
  const [sending, setSending] = useState<Email | null>(null)
  const all = flow.emails ?? []
  useSectionCount(all.length)
  const counts = { all: all.length, drafts: all.filter((email) => !email.sent).length, sent: all.filter((email) => email.sent).length }
  const personOf = (email: Email) => flow.people?.find((p) => p.id === email.personId)
  const recipientOf = (email: Email) => personOf(email)?.name || email.to || ""
  const mailtoOf = (email: Email) => {
    const address = personOf(email)?.email || email.to
    return `mailto:${address ? encodeURIComponent(address) : ""}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`
  }
  const sendEmail = (email: Email) => {
    if (company) { setSending(email); return }
    window.location.href = mailtoOf(email)
    if (!email.sent) void act({ action: "email", id: email.id, sent: true })
  }
  const editingPerson = editing ? personOf(editing) : undefined
  const sendingPerson = sending ? personOf(sending) : undefined
  return (
    <>
      <Tabs value={filter} onValueChange={(value) => setFilter(value as EmailFilter)}>
        <TabsList>
          {([["all", "All"], ["drafts", "Drafts"], ["sent", "Sent"]] as const).map(([value, label]) => (
            <TabsTrigger key={value} value={value}>{label} <span className="ml-1 text-xs text-muted-foreground">{counts[value]}</span></TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <CollectionView
        items={all.filter((email) => filter === "all" || (filter === "sent") === Boolean(email.sent))}
        getKey={(email) => email.id}
        searchFields={(email) => [email.subject, email.body, email.to, personOf(email)?.name, personOf(email)?.company, personOf(email)?.email]}
        searchPlaceholder="Search emails"
        viewKey="marketing-outreach"
        initialView="list"
        sorts={[
          { value: "subject", label: "Subject", get: (email) => email.subject.toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
          { value: "to", label: "Recipient", get: (email) => recipientOf(email).toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
        ]}
        defaultSort="subject"
        defaultDirection="asc"
        createAction={{ label: "New draft", onClick: () => setAdding(true) }}
        empty={{ icon: Mail, title: "No emails yet", description: "Write a draft to reach the people you found." }}
        gridItem={(email) => <EmailCard email={email} person={personOf(email)} act={act} />}
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        card={(email) => ({
          title: email.subject || "No subject",
          icon: <Mail className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <Mail className="size-8 text-muted-foreground/60" aria-hidden="true" />,
          onClick: () => setEditing(email),
          ariaLabel: `Edit ${email.subject || "email"}`,
        })}
        row={(email) => ({ subtitle: recipientOf(email) })}
        itemActions={(email) => ({
          noun: "email",
          name: email.subject || "No subject",
          onOpen: () => setEditing(email),
          extra: (
            <>
              <DropdownMenuItem onSelect={() => setEditing(email)}>Edit</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => copy(`${email.subject}\n\n${email.body}`)}>Copy</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => sendEmail(email)}>{company ? "Send email" : "Open in email"}</DropdownMenuItem>
            </>
          ),
          onDelete: () => act({ action: "remove", step: "emails", id: email.id }),
          deleteMessage: "This email will be removed.",
        })}
        columns={[
          { header: "Subject", cell: (email) => <span className="flex items-center gap-3"><Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{email.subject || "No subject"}</span></span> },
          { header: "Recipient", cell: (email) => <span className="text-muted-foreground">{recipientOf(email) || "No recipient"}</span> },
          { header: "Company", cell: (email) => <span className="text-muted-foreground">{personOf(email)?.company ?? ""}</span> },
          { header: "Status", cell: (email) => <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">{email.sent ? "Sent" : "Draft"}</span> },
        ] satisfies CollectionColumn<Email>[]}
      />
      <FieldsDialog open={adding} onOpenChange={setAdding} title="New draft" fields={EMAIL_FIELDS} submitLabel="Add" onSubmit={(values) => act({ action: "add", step: "emails", ...values })} />
      <FieldsDialog
        open={editing !== null}
        onOpenChange={(open) => { if (!open) setEditing(null) }}
        title="Edit email"
        fields={editingPerson ? EMAIL_FIELDS.slice(1) : EMAIL_FIELDS}
        initial={editing ? { to: editing.to ?? "", subject: editing.subject, body: editing.body } : undefined}
        submitLabel="Save"
        onSubmit={(values) => act({ action: "email", id: editing!.id, ...values })}
      />
      {company && sending && (
        <QuickEmailComposer
          open
          onOpenChange={(open) => { if (!open) setSending(null) }}
          email={sendingPerson?.email || sending.to || ""}
          name={sendingPerson?.name}
          companyName={sendingPerson?.company}
          initialSubject={sending.subject}
          initialBody={sending.body}
          companyScope={{ id: company.id, name: company.name, logoUrl: company.logoUrl, website: company.website, address: company.address, phone: company.phone }}
          onSent={() => { if (!sending.sent) void act({ action: "email", id: sending.id, sent: true }) }}
        />
      )}
    </>
  )
}

const EMAIL_FIELDS: Field[] = [
  { name: "to", placeholder: "To", type: "email" },
  { name: "subject", placeholder: "Subject", required: true },
  { name: "body", placeholder: "Email", multiline: true },
]

/** Ads: one ad for each audience, aimed at the same companies. */
export function AdsSection() {
  return <StepPage render={(flow, act) => <AdsList flow={flow} act={act} />} />
}

function AdsList({ flow, act }: { flow: FlowState; act: Act }) {
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Ad | null>(null)
  const ads = flow.ads ?? []
  useSectionCount(ads.length)
  const audienceOf = (ad: Ad) => flow.audiences?.find((item) => item.id === ad.audienceId)?.name
  return (
    <>
      <CollectionView
        items={ads}
        getKey={(ad) => ad.id}
        searchFields={(ad) => [ad.headline, ad.text, ad.cta, audienceOf(ad)]}
        searchPlaceholder="Search ads"
        viewKey="marketing-ads"
        initialView="list"
        sorts={[
          { value: "headline", label: "Headline", get: (ad) => (ad.headline || ad.text).toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
          { value: "audience", label: "Audience", get: (ad) => (audienceOf(ad) ?? "").toLowerCase(), ascLabel: "A-Z", descLabel: "Z-A" },
        ]}
        defaultSort="headline"
        defaultDirection="asc"
        createAction={{ label: "New ad", onClick: () => setAdding(true) }}
        empty={{ icon: ImageIcon, title: "No ads yet", description: "Write an ad for one of your audiences." }}
        gridItem={(ad) => <AdCard ad={ad} flow={flow} act={act} />}
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        card={(ad) => ({
          title: ad.headline || ad.text,
          imageUrl: ad.image,
          imageAlt: ad.headline,
          icon: <ImageIcon className="size-4 text-muted-foreground" aria-hidden="true" />,
          placeholder: <ImageIcon className="size-8 text-muted-foreground/60" aria-hidden="true" />,
          onClick: () => setEditing(ad),
          ariaLabel: `Edit ${ad.headline || "ad"}`,
        })}
        row={(ad) => ({ subtitle: audienceOf(ad) })}
        itemActions={(ad) => ({
          noun: "ad",
          name: ad.headline || "Ad",
          onOpen: () => setEditing(ad),
          extra: <DropdownMenuItem onSelect={() => setEditing(ad)}>Edit</DropdownMenuItem>,
          onDelete: () => act({ action: "remove", step: "ads", id: ad.id }),
          deleteMessage: "This ad will be removed.",
        })}
        columns={[
          { header: "Headline", cell: (ad) => <span className="flex items-center gap-3">{ad.image ? <img src={ad.image} alt="" className="size-8 shrink-0 rounded-md object-cover" /> : <ImageIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}<span className="truncate">{ad.headline || "No headline"}</span></span> },
          { header: "Audience", cell: (ad) => <span className="text-muted-foreground">{audienceOf(ad) ?? "No audience"}</span> },
          { header: "Ad text", className: "max-w-md", cell: (ad) => <span className="block max-w-md truncate text-muted-foreground">{ad.text}</span> },
          { header: "Button", cell: (ad) => <span className="rounded-full border border-border px-3 py-1 text-xs font-medium">{ad.cta}</span> },
        ] satisfies CollectionColumn<Ad>[]}
      />
      <FieldsDialog open={adding} onOpenChange={setAdding} title="New ad" fields={adFields(flow)} submitLabel="Add" onSubmit={(values) => act({ action: "add", step: "ads", ...values })} />
      <FieldsDialog
        open={editing !== null}
        onOpenChange={(open) => { if (!open) setEditing(null) }}
        title="Edit ad"
        fields={adFields(flow)}
        initial={editing ? { text: editing.text, headline: editing.headline, cta: editing.cta, audienceId: editing.audienceId } : undefined}
        submitLabel="Save"
        onSubmit={(values) => act({ action: "ad", id: editing!.id, ...values })}
      />
    </>
  )
}

const adFields = (flow: FlowState): Field[] => [
  { name: "text", placeholder: "Ad text", multiline: true, required: true },
  { name: "headline", placeholder: "Headline" },
  { name: "cta", placeholder: "Button text" },
  ...((flow.audiences ?? []).length ? [{ name: "audienceId", placeholder: "No audience", options: flow.audiences!.map((item) => ({ value: item.id, label: item.name })) }] : []),
]

function EmailsStep({ flow, act }: { flow: FlowState; act: Act }) {
  const emails = flow.emails!
  if (!emails.length) return <Card><p className="text-sm text-muted-foreground">No emails yet.</p></Card>
  return (
    <div className="space-y-3">
      {emails.map((email) => <EmailCard key={email.id} email={email} person={flow.people?.find((p) => p.id === email.personId)} act={act} />)}
    </div>
  )
}

function EmailCard({ email, person, act }: { email: NonNullable<FlowState["emails"]>[number]; person?: NonNullable<FlowState["people"]>[number]; act: Act }) {
  const company = useContext(CompanyPageContext)?.company
  const [editing, setEditing] = useState(false)
  const [sending, setSending] = useState(false)
  const address = person?.email || email.to
  const recipient = person ? [person.name, person.email].filter(Boolean).join(" · ") : email.to
  const mailto = `mailto:${address ? encodeURIComponent(address) : ""}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`
  const iconButton = "flex size-10 items-center justify-center rounded-full text-foreground hover:bg-muted"

  return (
    <Card className="p-0">
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-xl font-semibold leading-snug">{email.subject || "No subject"}</h3>
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">{email.sent ? "Sent" : "Draft"}</span>
        </div>
        {recipient ? (
          <p className="mt-3 truncate text-sm text-muted-foreground">{recipient}</p>
        ) : (
          <button type="button" onClick={() => setEditing(true)} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-3.5 py-1.5 text-sm font-medium text-primary hover:bg-muted">
            <Plus className="size-4" aria-hidden="true" /> Add recipient
          </button>
        )}
        <p className="mt-3 line-clamp-3 whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">{email.body}</p>
      </div>
      <div className="flex items-center gap-1 border-t border-border px-3 py-3">
        <button type="button" className={iconButton} aria-label="Edit" title="Edit" onClick={() => setEditing(true)}><Pencil className="size-5" aria-hidden="true" /></button>
        <button type="button" className={iconButton} aria-label="Copy" title="Copy" onClick={() => copy(`${email.subject}\n\n${email.body}`)}><Copy className="size-5" aria-hidden="true" /></button>
        <button type="button" className={iconButton} aria-label="Delete" title="Delete" onClick={() => void act({ action: "remove", step: "emails", id: email.id })}><Trash2 className="size-5" aria-hidden="true" /></button>
        {company ? (
          <Button type="button" className="ml-auto rounded-full" onClick={() => setSending(true)}>
            Send email <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button asChild className="ml-auto rounded-full">
            <a href={mailto} onClick={() => { if (!email.sent) void act({ action: "email", id: email.id, sent: true }) }}>Open in email <ArrowRight className="size-4" aria-hidden="true" /></a>
          </Button>
        )}
      </div>
      <FieldsDialog
        open={editing}
        onOpenChange={setEditing}
        title="Edit email"
        fields={person ? EMAIL_FIELDS.slice(1) : EMAIL_FIELDS}
        initial={{ to: email.to ?? "", subject: email.subject, body: email.body }}
        submitLabel="Save"
        onSubmit={(values) => act({ action: "email", id: email.id, ...values })}
      />
      {company && sending && (
        <QuickEmailComposer
          open
          onOpenChange={setSending}
          email={address || ""}
          name={person?.name}
          companyName={person?.company}
          initialSubject={email.subject}
          initialBody={email.body}
          companyScope={{ id: company.id, name: company.name, logoUrl: company.logoUrl, website: company.website, address: company.address, phone: company.phone }}
          onSent={() => { if (!email.sent) void act({ action: "email", id: email.id, sent: true }) }}
        />
      )}
    </Card>
  )
}

function DraftsListHeader({ label, items }: { label: string; items: { image?: string }[] }) {
  const ready = items.filter((item) => Boolean(item.image)).length
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
      <Label>{label} · {items.length}</Label>
      <p className="text-xs text-muted-foreground">{ready} of {items.length} images ready</p>
    </div>
  )
}

function SocialStep({ flow, act }: { flow: FlowState; act: Act }) {
  const people = flow.people ?? []
  const posts = flow.social!.posts

  return (
    <div className="space-y-8">
      {people.length > 0 && (
        <div className="space-y-3">
          <Label>Follow</Label>
          <ul className="grid gap-3 sm:grid-cols-3">
            {people.map((person) => (
              <li key={person.id}>
                <a href={person.linkedin} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 rounded-xl border border-border px-3.5 py-2.5 text-sm transition-colors hover:bg-muted/60">
                  <SocialIcon platform="linkedin" />
                  <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{person.name}</span> <span className="text-muted-foreground">{person.company}</span></span>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <DraftsListHeader label="Post drafts" items={posts} />
        <ul className="divide-y divide-border">
          {posts.map((post) => (
            <DraftMediaRow
              key={post.id}
              step="social"
              id={post.id}
              title={post.title}
              text={post.text}
              image={post.image}
              act={act}
            />
          ))}
        </ul>
      </div>
    </div>
  )
}

const IMAGE_BADGE = {
  ready: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  missing: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
}

function DraftMediaRow({
  step,
  id,
  title,
  text,
  image,
  act,
  meta,
  headerAction,
}: {
  step: "social" | "ads"
  id: string
  title: string
  text: string
  image?: string
  act: Act
  meta?: ReactNode
  headerAction?: ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function upload(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith("image/")) return toast.error("Choose an image.")
    if (file.size > CLIENT_FILE_MAX_BYTES) return toast.error("That image is too large.")
    setBusy(true)
    try {
      await act({ action: "image", step, id, url: await uploadFileToStorage(file) })
    } catch {
      toast.error("Couldn't upload that image.")
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  return (
    <li className="grid gap-5 py-6 sm:grid-cols-[168px_minmax(0,1fr)]">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={image ? "Replace image" : "Upload image"}
        className={cn(
          "relative flex aspect-square w-full max-w-[168px] items-center justify-center overflow-hidden rounded-xl",
          image ? "bg-muted" : "border border-dashed border-border bg-muted/30 text-muted-foreground transition-colors hover:bg-muted/50"
        )}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={title} className="size-full object-cover" />
        ) : busy ? (
          <Loader2 className="size-6 animate-spin" aria-hidden="true" />
        ) : (
          <Plus className="size-6" aria-hidden="true" />
        )}
      </button>

      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold leading-snug">{title}</h3>
            <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", image ? IMAGE_BADGE.ready : IMAGE_BADGE.missing)}>
              {image ? "Image ready" : "Needs image"}
            </span>
          </div>
          {headerAction}
        </div>
        {meta}
        <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">{text}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" className="h-9 px-3.5 text-sm" onClick={() => copy(text)}>
            <Copy className="size-4" aria-hidden="true" /> Copy text
          </Button>
          <GenerateImageButton act={act} step={step} id={id} hasImage={Boolean(image)} variant={image ? "outline" : "default"} className="h-9 px-3.5 text-sm" />
          <Button type="button" variant="outline" size="sm" className="h-9 px-3.5 text-sm" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
            {image ? "Replace" : "Upload"}
          </Button>
        </div>
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={(event) => void upload(event.target.files?.[0])} />
      </div>
    </li>
  )
}

/** The ad's image: a drop area to choose or drag one in, then the image with a remove button. */
function AdImageDrop({ image, alt, onChange }: { image?: string; alt: string; onChange: (url: string) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  async function upload(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith("image/")) return toast.error("Choose an image.")
    if (file.size > CLIENT_FILE_MAX_BYTES) return toast.error("That image is too large.")
    setBusy(true)
    try {
      await onChange(await uploadFileToStorage(file))
    } catch {
      toast.error("Couldn't upload that image.")
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  const dropProps = {
    onDragOver: (event: DragEvent) => { event.preventDefault(); setDragging(true) },
    onDragLeave: () => setDragging(false),
    onDrop: (event: DragEvent) => { event.preventDefault(); setDragging(false); void upload(event.dataTransfer.files[0]) },
  }

  return (
    <div className="relative aspect-square w-full bg-muted/40 p-2" {...dropProps}>
      {image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={alt} className="size-full rounded-md object-cover" />
          <button type="button" aria-label="Remove image" title="Remove image" disabled={busy} onClick={() => void onChange("")} className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow">
            <X className="size-4" aria-hidden="true" />
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className={cn("flex size-full flex-col items-center justify-center gap-4 rounded-md border-2 border-dashed text-muted-foreground transition-colors", dragging ? "border-foreground bg-muted" : "border-border hover:border-muted-foreground")}
        >
          {busy ? <Loader2 className="size-10 animate-spin" aria-hidden="true" /> : <Download className="size-10" aria-hidden="true" />}
          <span className="text-sm"><span className="font-semibold text-foreground">Choose a file</span> or drag it here.</span>
        </button>
      )}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(event) => void upload(event.target.files?.[0])} />
    </div>
  )
}

function csv(rows: string[][]) {
  return rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n")
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv" }))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

function AdsStep({ flow, act }: { flow: FlowState; act: Act }) {
  const ads = flow.ads ?? []
  if (!ads.length) return <Card><p className="text-sm text-muted-foreground">No ads yet.</p></Card>

  return (
    <div>
      <DraftsListHeader label="Ad drafts" items={ads} />
      <ul className="divide-y divide-border">
        {ads.map((ad) => (
          <AdRow key={ad.id} ad={ad} flow={flow} act={act} />
        ))}
      </ul>
    </div>
  )
}

function AdOptionsMenu({
  ad,
  audience,
  companies,
  act,
  onEdit,
  onRemoveImage,
}: {
  ad: Ad
  audience?: Audience
  companies: Customer[]
  act: Act
  onEdit: () => void
  onRemoveImage?: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 rounded-full" aria-label="Ad options"><MoreHorizontal className="size-4" aria-hidden="true" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
        {companies.length > 0 && (
          <DropdownMenuItem onSelect={() => download(`${(audience?.name || "companies").toLowerCase().replace(/\W+/g, "-")}.csv`, csv([["companyname", "companywebsite"], ...companies.map((item) => [item.name, item.url])]))}>Download company list</DropdownMenuItem>
        )}
        {onRemoveImage && ad.image && (
          <DropdownMenuItem onSelect={onRemoveImage}>Remove image</DropdownMenuItem>
        )}
        <DropdownMenuItem className="text-destructive" onSelect={() => void act({ action: "remove", step: "ads", id: ad.id })}>Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function EditAdDialog({ ad, flow, act, open, onOpenChange }: { ad: Ad; flow: FlowState; act: Act; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <FieldsDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Edit ad"
      fields={adFields(flow)}
      initial={{ text: ad.text, headline: ad.headline, cta: ad.cta, audienceId: ad.audienceId }}
      submitLabel="Save"
      onSubmit={(values) => act({ action: "ad", id: ad.id, ...values })}
    />
  )
}

function AdRow({ ad, flow, act }: { ad: Ad; flow: FlowState; act: Act }) {
  const [editing, setEditing] = useState(false)
  const audience = flow.audiences?.find((item) => item.id === ad.audienceId)
  const companies = (flow.customers ?? []).filter((item) => ad.audienceId && item.audienceId === ad.audienceId)
  return (
    <>
      <DraftMediaRow
        step="ads"
        id={ad.id}
        title={ad.headline || "Untitled ad"}
        text={ad.text}
        image={ad.image}
        act={act}
        headerAction={(
          <AdOptionsMenu
            ad={ad}
            audience={audience}
            companies={companies}
            act={act}
            onEdit={() => setEditing(true)}
            onRemoveImage={() => void act({ action: "image", step: "ads", id: ad.id, url: "" })}
          />
        )}
        meta={(audience?.name || ad.cta) ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {audience?.name && <span>{audience.name}</span>}
            {audience?.name && ad.cta && <span aria-hidden="true">·</span>}
            {ad.cta && <span className="rounded-full border border-border px-2.5 py-0.5 font-medium text-foreground">{ad.cta}</span>}
          </div>
        ) : undefined}
      />
      <EditAdDialog ad={ad} flow={flow} act={act} open={editing} onOpenChange={setEditing} />
    </>
  )
}

function AdCard({ ad, flow, act }: { ad: NonNullable<FlowState["ads"]>[number]; flow: FlowState; act: Act }) {
  const [editing, setEditing] = useState(false)
  const name = flow.research?.name || hostOf(flow.website) || "Your business"
  const audience = flow.audiences?.find((item) => item.id === ad.audienceId)
  const companies = (flow.customers ?? []).filter((item) => ad.audienceId && item.audienceId === ad.audienceId)
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <Label className="min-w-0 truncate">{audience?.name}</Label>
        <AdOptionsMenu ad={ad} audience={audience} companies={companies} act={act} onEdit={() => setEditing(true)} />
      </div>
      <div className="mt-3 overflow-hidden rounded-lg border border-border">
        <div className="flex items-center gap-2 px-4 pt-3">
          <Favicon url={flow.research?.website || flow.website || ""} name={name} />
          <div>
            <p className="text-sm font-semibold leading-tight">{name}</p>
            <p className="text-xs text-muted-foreground">Promoted</p>
          </div>
        </div>
        <p className="whitespace-pre-line px-4 py-3 text-sm">{ad.text}</p>
        <AdImageDrop image={ad.image} alt={ad.headline} onChange={(url) => act({ action: "image", step: "ads", id: ad.id, url })} />
        <div className="flex items-center justify-between gap-3 bg-muted/60 px-4 py-3">
          <p className="min-w-0 text-sm font-semibold">{ad.headline}</p>
          <span className="shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium">{ad.cta}</span>
        </div>
      </div>
      <div className="mt-3"><GenerateImageButton act={act} step="ads" id={ad.id} hasImage={Boolean(ad.image)} /></div>
      <EditAdDialog ad={ad} flow={flow} act={act} open={editing} onOpenChange={setEditing} />
    </Card>
  )
}
