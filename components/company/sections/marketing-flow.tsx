"use client"

import Link from "next/link"
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type DragEvent, type FormEvent, type ReactNode } from "react"
import { ArrowRight, ArrowUp, ArrowUpRight, Check, ChevronDown, Copy, Download, ImageIcon, Loader2, Mail, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Sparkles, Swords, Tag, Trash2, Users, X } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { CompanyPageContext, useSectionCount } from "@/components/company/company-page-context"
import { SocialIcon } from "@/components/company/social-icon"
import { GaiaMark } from "@/components/agent/ngai-mark"
import { CollectionView, type CollectionColumn } from "@/components/dashboard/collection-view"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { SocialDraftCard } from "@/components/social/social-draft-card"
import { SocialPostDialog } from "@/components/social/social-post-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { CLIENT_FILE_MAX_BYTES, uploadFileToStorage } from "@/lib/documents"
import { useArticles } from "@/components/company/sections/use-articles"
import { FLOW_STEPS, hostOf, type Ad, type AdVideo, type Audience, type Customer, type Email, type FlowState, type FlowStep, type Person } from "@/lib/marketing-flow"
import { cn } from "@/lib/utils"

/*
 * Marketing Home: the company enters its website, then each step runs in turn
 * and ticks off. Home shows the research, competitors and audiences; what the
 * later steps find lives on its own page: Leads, Outreach, Social Media and Ads.
 */

/** Set on a project's page: the Marketing pages inside it read and run that project's run. */
export const FlowProjectContext = createContext<{ id: string; title: string } | null>(null)

function useFlowApi(companyId: string) {
  const projectId = useContext(FlowProjectContext)?.id ?? ""
  const { user } = useAuth()
  const userRef = useRef(user)
  userRef.current = user
  return useCallback(async <T = { flow: FlowState },>(body?: Record<string, unknown>): Promise<T> => {
    const current = userRef.current
    if (!current) throw new Error("Please sign in to use Marketing.")
    const token = await current.getIdToken()
    const project = projectId ? `&projectId=${encodeURIComponent(projectId)}` : ""
    const response = await fetch(body ? "/api/marketing" : `/api/marketing?companyId=${encodeURIComponent(companyId)}${project}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify({ companyId, ...(projectId ? { projectId } : {}), ...body }) } : {}),
    })
    const data = await response.json().catch(() => ({}))
    // `detail` is sent only outside production, so the raw cause surfaces while debugging.
    const problem = data?.detail ? `${data.error || "That step didn't finish."} — ${data.detail}` : data?.error
    if (!response.ok) throw Object.assign(new Error(problem || "Something went wrong. Please try again."), { status: response.status })
    return data
  }, [companyId, projectId])
}

export function AdVideoDraft({ adId, visible = true }: { adId: string; visible?: boolean }) {
  const companyId = useContext(CompanyPageContext)?.company.id ?? ""
  const api = useFlowApi(companyId)
  const [video, setVideo] = useState<AdVideo>({ status: "queued" })
  const [retrying, setRetrying] = useState(false)
  const [problem, setProblem] = useState("")
  const pending = video.status === "queued" || video.status === "rendering"

  useEffect(() => {
    if (!companyId || !pending) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    async function check() {
      try {
        const result = await api<{ video: AdVideo }>({ action: "ad-video-status", id: adId })
        if (stopped) return
        setVideo(result.video)
        setProblem("")
        if (result.video.status === "ready" || result.video.status === "failed") return
      } catch (error) {
        if (stopped) return
        if ((error as { status?: number }).status === 404) {
          setVideo({ status: "failed", message: "This video draft is no longer available.", retryable: false })
          return
        }
        setProblem("Couldn't check video status. Checking again shortly.")
      }
      timer = setTimeout(check, 15_000)
    }
    void check()
    return () => { stopped = true; clearTimeout(timer) }
  }, [adId, api, companyId, pending])

  async function retry() {
    setRetrying(true)
    try {
      const result = await api<{ video: AdVideo }>({ action: "ad-video-retry", id: adId })
      setVideo(result.video)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't retry the video.")
    } finally {
      setRetrying(false)
    }
  }

  if (!companyId || !visible) return null
  return (
    <section aria-label="Video ad draft" className="mt-2 rounded-xl border border-border bg-card p-4">
      <h5 className="font-semibold">Video ad draft</h5>
      {video.status === "ready" ? (
        <>
          <video controls playsInline preload="metadata" src={video.url} aria-label="Video ad preview" className="mt-3 max-h-80 w-full max-w-56 rounded-lg bg-black" />
          <Button asChild variant="outline" size="sm" className="mt-3">
            <a href={video.url} download="marketing-ad.mp4"><Download className="size-4" aria-hidden="true" />Download MP4</a>
          </Button>
        </>
      ) : video.status === "failed" ? (
        <div role="status" className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>{video.message}</span>
          {video.retryable && <Button type="button" variant="outline" size="sm" disabled={retrying} onClick={() => void retry()}>{retrying ? "Retrying…" : "Retry video"}</Button>}
        </div>
      ) : (
        <div role="status" className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>{problem || (video.status === "queued" ? "Video queued" : "Rendering video…")}</span>
        </div>
      )}
    </section>
  )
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
export const isGated = (error: unknown) => (error as { code?: string })?.code === GATED

/**
 * Done means it found something, the company skipped it, or the run already went past it.
 * An empty list with nothing after it is where the run stopped.
 */
export const has = (flow: FlowState | null, step: FlowStep): boolean => {
  const value = flow?.[step]
  if (!value) return false
  if (!Array.isArray(value) || value.length > 0 || flow?.skipped?.includes(step)) return true
  const index = FLOW_STEPS.findIndex((item) => item.key === step)
  return FLOW_STEPS.slice(index + 1).some((item) => Boolean(flow?.[item.key]))
}
export const NOTHING_FOUND: Partial<Record<FlowStep, string>> = { customers: "No companies found." }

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
export function useFlow() {
  const source = useContext(FlowSourceContext)
  const company = useContext(CompanyPageContext)?.company
  const { user, loading: authLoading } = useAuth()
  const projectId = useContext(FlowProjectContext)?.id ?? ""
  const companyApi = useFlowApi(company?.id ?? "")
  const api = source?.api ?? companyApi
  const key = source?.key ?? (company?.id ? (projectId ? `${company.id}:${projectId}` : company.id) : "")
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

/** Example cards under Start, one per stage of the run. */
const HOW_IT_WORKS: { title: string; head?: [string, string]; rows: [string, string][] }[] = [
  { title: "Learns what you sell", rows: [["freshcrumb.com", "Wholesale bread for cafes and hotels"]] },
  { title: "Finds your competitors", head: ["Competitor", "Website"], rows: [["Daily Loaf", "dailyloaf.com"], ["Bakehouse Supply", "bakehouse.co"], ["Crust & Co", "crustco.com"]] },
  { title: "Figures out who buys it", head: ["Audience", "Pain"], rows: [["Cafes", "Stale stock"], ["Boutique hotels", "Breakfast costs"], ["Caterers", "Late deliveries"]] },
  { title: "Finds the companies and who decides", head: ["Company", "Contact"], rows: [["Bean There Cafe", "Ada Obi, Owner"], ["The Linden Hotel", "Tom Reyes, GM"], ["Plate Catering", "Sara Lin, Founder"]] },
  { title: "Writes your emails, posts and ads", head: ["Ready", "Count"], rows: [["Emails", "12"], ["Posts", "3"], ["Ads", "3"]] },
]

export function HowItWorks() {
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

export type Act = (body: Record<string, unknown>) => Promise<void>

export function StepBody({ step, flow, act }: { step: FlowStep; flow: FlowState; act: Act }) {
  switch (step) {
    case "research": return <ResearchStep flow={flow} />
    case "competitors": return <CompetitorsStep flow={flow} act={act} />
    case "audiences": return <AudiencesStep flow={flow} />
    case "customers": return <CustomersStep flow={flow} act={act} />
    case "emails": return <EmailsStep flow={flow} act={act} />
    case "social": return <SocialStep flow={flow} act={act} />
    case "ads": return <AdsStep flow={flow} act={act} />
    case "articles": return <ArticlesStep flow={flow} />
  }
}

/** The articles this run wrote, opened and edited in the Library. */
export function ArticlesStep({ flow }: { flow: FlowState }) {
  const page = useContext(CompanyPageContext)
  const ids = flow.articles?.ids ?? []
  const { articles, error } = useArticles(ids)
  const written = (articles ?? []).filter((item) => ids.includes(item.id))
  return (
    <Card className="p-0">
      {written.length > 0 && (
        <ul className="divide-y divide-border">
          {written.map((item) => (
            <li key={item.id} className="px-5 py-4">
              <div className="text-[15px] font-medium">{page ? <Link href={`${page.sectionHref("library")}/${item.id}`} className="hover:underline">{item.title}</Link> : item.title}</div>
              {item.keyword && <div className="mt-0.5 text-sm text-muted-foreground">Answers: {item.keyword}</div>}
            </li>
          ))}
        </ul>
      )}
      <div className={cn("flex items-center justify-between gap-3 px-5 py-3 text-sm text-muted-foreground", written.length > 0 && "border-t border-border")}>
        <span>{error || (written.length ? "Drafts, ready to check." : articles || !ids.length ? "No articles yet." : "Loading...")}</span>
        {page && <Button asChild variant="outline" size="sm"><Link href={page.sectionHref("library")}>Open Library</Link></Button>}
      </div>
    </Card>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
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

export function Favicon({ url, name, large }: { url: string; name: string; large?: boolean }) {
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

export function copy(text: string) {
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
                {data.authority?.[hostOf(item.url)] != null && (
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground" title="How strong their website is in Google, out of 100">{data.authority[hostOf(item.url)]}/100</span>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
      {data.authority?.[hostOf(flow.website)] != null && (
        <p className="mt-2 text-xs text-muted-foreground">Your website scores {data.authority[hostOf(flow.website)]}/100 for how strong it is in Google.</p>
      )}
      {data.keywords && data.keywords.length > 0 && (
        <>
          <Label className="mt-6">What they get found for on Google</Label>
          <ul className="mt-2 flex flex-wrap gap-2">
            {data.keywords.map((item) => (
              <li key={item} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
                <Search className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{item}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {data.ads && data.ads.length > 0 && (
        <>
          <Label className="mt-6">Their ads on Facebook and Instagram</Label>
          <ul className="mt-2 space-y-2">
            {data.ads.map((ad) => (
              <li key={`${ad.competitor}-${ad.text}`} className="rounded-lg bg-muted/60 px-3 py-2">
                <p className="text-xs font-medium text-muted-foreground">{ad.competitor}</p>
                {ad.headline && <p className="mt-0.5 text-sm font-semibold">{ad.headline}</p>}
                <p className="mt-0.5 line-clamp-3 text-sm text-muted-foreground">{ad.text}</p>
                {ad.url && <a href={ad.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-muted-foreground hover:underline">See the ad</a>}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

export function keywordsOf(flow: FlowState) {
  const seen = new Set<string>()
  const words: string[] = []
  for (const word of [...(flow.myKeywords ?? []), ...(flow.research?.keywords ?? [])]) {
    const key = word.toLowerCase()
    if (key && !seen.has(key)) { seen.add(key); words.push(word) }
  }
  return words
}

export function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

export function StepCounts({ flow, step, className }: { flow: FlowState; step: FlowStep; className?: string }) {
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
      case "articles":
        return plural(flow.articles?.ids.length ?? 0, "article", "articles")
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
                    {(item.rating != null || item.phone || item.address) && (
                      <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                        {item.rating != null && <span>{item.rating.toFixed(1)} stars{item.reviews != null ? ` (${item.reviews} reviews)` : ""}</span>}
                        {item.phone && <a href={`tel:${item.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{item.phone}</a>}
                        {item.address && <span className="truncate">{item.address}</span>}
                      </p>
                    )}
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
export function GenerateImageButton({ act, step, id, hasImage, variant = "outline", className }: { act: Act; step: "social" | "ads"; id: string; hasImage: boolean; variant?: "outline" | "default"; className?: string }) {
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
export function StepPage({ render }: { render: (flow: FlowState, act: Act) => ReactNode }) {
  const { flow, error, signedOut, act } = useFlow()
  if (signedOut) return <p className="mt-6 text-sm text-muted-foreground">Please sign in to use Marketing.</p>
  if (error) return <p className="mt-6 text-sm text-destructive">{error}</p>
  if (!flow) return <div className="mt-6 h-40 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />
  return <div className="mt-5 w-full min-w-0">{render(flow, act)}</div>
}

export type Field = { name: string; placeholder: string; required?: boolean; type?: string; multiline?: boolean; options?: { value: string; label: string }[] }

/** A small window of fields, used to add or edit one item. */
export function FieldsDialog({ open, onOpenChange, title, fields, initial, submitLabel, onSubmit }: {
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
        <span className={cn("inline-block rounded px-1.5 py-0.5 text-[11px]", (person.emailSource === "hunter" || person.emailSource === "datalegion") && (person.emailScore ?? 0) >= 80 ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}>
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

export const EMAIL_FIELDS: Field[] = [
  { name: "to", placeholder: "To", type: "email" },
  { name: "subject", placeholder: "Subject", required: true },
  { name: "body", placeholder: "Email", multiline: true },
]

export const adFields = (flow: FlowState): Field[] => [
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

export function EmailCard({ email, person, act }: { email: NonNullable<FlowState["emails"]>[number]; person?: NonNullable<FlowState["people"]>[number]; act: Act }) {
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

/** The business as a draft's preview shows it: its name, with the site's favicon for the avatar. */
export function brandOf(flow: FlowState) {
  const host = hostOf(flow.research?.website || flow.website || "")
  return {
    name: flow.research?.name || host || "Your business",
    logoUrl: host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64` : undefined,
  }
}

function SocialStep({ flow, act }: { flow: FlowState; act: Act }) {
  const people = flow.people ?? []
  const posts = flow.social!.posts
  const [editing, setEditing] = useState<(typeof posts)[number] | null>(null)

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
        <ul className="space-y-3">
          {posts.map((post) => (
            <DraftMediaRow
              key={post.id}
              step="social"
              id={post.id}
              title={post.title}
              text={post.text}
              image={post.image}
              act={act}
              onEdit={() => setEditing(post)}
              headerAction={(
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 rounded-full" aria-label="Post options"><MoreHorizontal className="size-4" aria-hidden="true" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setEditing(post)}>Edit</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            />
          ))}
        </ul>
      </div>

      <SocialPostDialog
        open={editing !== null}
        onOpenChange={(open) => { if (!open) setEditing(null) }}
        title="Edit Post"
        initial={{ text: editing?.text ?? "", image: editing?.image }}
        brand={brandOf(flow)}
        scheduledAt={editing?.scheduledAt ?? ""}
        onScheduledAtChange={(value) => { if (editing) void act({ action: "social", id: editing.id, scheduledAt: value }) }}
        footerStart={(
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              if (!editing) return
              void act({ action: "social", id: editing.id, scheduledAt: "" })
              setEditing(null)
            }}
          >
            Move to Drafts
          </Button>
        )}
        onSave={async (draft) => {
          if (!editing) return
          await act({ action: "social", id: editing.id, text: draft.text })
          if ((draft.image ?? "") !== (editing.image ?? "")) await act({ action: "image", step: "social", id: editing.id, url: draft.image ?? "" })
        }}
      />
    </div>
  )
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
  onEdit,
}: {
  step: "social" | "ads"
  id: string
  title: string
  text: string
  image?: string
  act: Act
  meta?: ReactNode
  headerAction?: ReactNode
  onEdit?: () => void
}) {
  const router = useRouter()
  const page = useContext(CompanyPageContext)
  // Posts go out from the Social page, so that is where Publish takes them; ads do not.
  const publish = step === "social" && page ? () => router.push(page.sectionHref("social")) : undefined
  return (
    <li>
      <SocialDraftCard
        title={title}
        text={text}
        image={image}
        meta={meta}
        headerAction={headerAction}
        onEdit={onEdit}
        onPublish={publish}
        onImageChange={(url) => act({ action: "image", step, id, url })}
      />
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

export function csv(rows: string[][]) {
  return rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n")
}

export function download(name: string, content: string) {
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
      <ul className="space-y-3">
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

export function EditAdDialog({ ad, flow, act, open, onOpenChange }: { ad: Ad; flow: FlowState; act: Act; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <SocialPostDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Edit Ad"
      kind="ad"
      initial={{ text: ad.text, headline: ad.headline, cta: ad.cta, audienceId: ad.audienceId, image: ad.image }}
      brand={brandOf(flow)}
      audiences={(flow.audiences ?? []).map((audience) => ({ id: audience.id, name: audience.name }))}
      onSave={async (draft) => {
        await act({ action: "ad", id: ad.id, text: draft.text, headline: draft.headline ?? "", cta: draft.cta ?? "", audienceId: draft.audienceId ?? "" })
        if ((draft.image ?? "") !== (ad.image ?? "")) await act({ action: "image", step: "ads", id: ad.id, url: draft.image ?? "" })
      }}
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
        onEdit={() => setEditing(true)}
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
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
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

export function AdCard({ ad, flow, act }: { ad: NonNullable<FlowState["ads"]>[number]; flow: FlowState; act: Act }) {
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
