"use client"

import { Suspense, useContext, useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowRight, Check, ChevronDown, Loader2, RotateCcw } from "lucide-react"

import { Card, FlowProjectContext, NOTHING_FOUND, StepBody, StepCounts, has, isGated, readGuestRun, saveGuestRun, useFlow } from "@/components/company/sections/marketing-flow"
import { MarketingResults } from "@/components/company/sections/marketing-results"
import { MarketingIntro } from "@/components/marketing/marketing-intro"
import { useAuth } from "@/components/auth-provider"
import { useOptionalAgent } from "@/components/agent/agent-context"
import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { useSubscription } from "@/components/company/company-plan"
import { useProjects } from "@/components/company/sections/use-projects"
import { Button } from "@/components/ui/button"
import { FLOW_STEPS, NEEDED_STEPS, hostOf, type FlowState, type FlowStep } from "@/lib/marketing-flow"
import { planAccess } from "@/lib/subscription"
import { cn } from "@/lib/utils"

/** The Marketing run screen. The Suspense boundary keeps its `?run=` read out of a static prerender. */
export default function MarketingHome({ embedded = false }: { embedded?: boolean }) {
  return (
    <Suspense fallback={<div className="mt-6 h-40 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />}>
      {embedded ? <CompanyRun /> : <MarketingFlow embedded={false} />}
    </Suspense>
  )
}

/**
 * On Home: the company's run. Gaia can keep it in a project of its own, so when the
 * company's first run is empty, the project that got furthest is the one to show.
 */
function CompanyRun() {
  const { projects, error, reload } = useProjects()
  const companyId = useOptionalCompanyPage()?.company.id
  // Each step Gaia finishes can start or move on a project.
  const sending = Boolean(useOptionalAgent()?.sending)
  const wasSending = useRef(sending)
  useEffect(() => {
    if (wasSending.current && !sending) void reload()
    wasSending.current = sending
  }, [sending, reload])

  if (!projects && !error) return <div className="mt-6 h-40 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />
  const own = projects?.find((project) => project.flowId === companyId)
  const furthest = own?.done ? undefined : projects?.filter((project) => project.status !== "suggested" && project.done > 0).sort((a, b) => b.done - a.done)[0]
  return (
    <FlowProjectContext.Provider value={furthest ? { id: furthest.id, title: furthest.title } : null}>
      <MarketingFlow key={furthest?.id ?? "own"} embedded />
    </FlowProjectContext.Provider>
  )
}

/** Every step the results need has run or been skipped. Emptying a list afterwards doesn't undo that. */
const isComplete = (flow: FlowState) => NEEDED_STEPS.every((step) => Boolean(flow[step.key]))

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const names = (list: string[]) => list.slice(0, 3).join(", ") + (list.length > 3 ? ` and ${list.length - 3} more` : "")

/** What a finished step found or wrote, as one line in the run's Gaia chat. */
function stepLine(step: FlowStep, flow: FlowState): string {
  if (flow.skipped?.includes(step)) return `Skipped ${FLOW_STEPS.find((item) => item.key === step)?.title.toLowerCase()}.`
  switch (step) {
    case "research": return flow.research ? `Read ${flow.research.name}: ${flow.research.summary}` : "Read your website."
    case "competitors": {
      const list = flow.competitors?.competitors ?? []
      return list.length ? `Found ${count(list.length, "rival", "rivals")}: ${names(list.map((item) => item.name))}.` : "Found no rivals."
    }
    case "audiences": {
      const list = flow.audiences ?? []
      return list.length ? `Found ${count(list.length, "audience", "audiences")}: ${names(list.map((item) => item.name))}.` : "Found no audiences."
    }
    case "customers": return `Found ${count(flow.customers?.length ?? 0, "company", "companies")} and ${count(flow.people?.length ?? 0, "person", "people")} to reach.`
    case "emails": return `Wrote ${count(flow.emails?.length ?? 0, "email", "emails")}.`
    case "social": return `Wrote ${count(flow.social?.posts.length ?? 0, "post", "posts")}.`
    case "ads": return `Wrote ${count(flow.ads?.length ?? 0, "ad", "ads")}.`
    case "articles": return `Wrote ${count(flow.articles?.ids.length ?? 0, "article", "articles")}.`
  }
}

function MarketingFlow({ embedded }: { embedded: boolean }) {
  const { flow, error: loadError, signedOut, api, set: setFlow, act, source, website: companyWebsite } = useFlow()
  const [running, setRunning] = useState<FlowStep | null>(null)
  const [failed, setFailed] = useState<{ step: FlowStep; message: string; gated?: boolean } | null>(null)
  const [justFinished, setJustFinished] = useState(false)
  const [open, setOpen] = useState<FlowStep | null>(null)
  const [website, setWebsite] = useState(companyWebsite)
  // Gaia's Start button opens this page with ?run=<website>: the run starts here, where its steps show.
  const runParam = useSearchParams().get("run")?.trim() ?? ""
  const router = useRouter()
  const pathname = usePathname()
  const startedFromChat = useRef("")

  // Each run is a Gaia chat: the website first, then one line per step. Started from a chat, it writes into that chat.
  const gaia = useOptionalAgent()
  const page = useOptionalCompanyPage()
  const companyId = page?.company.id ?? ""
  const { appUser } = useAuth()
  const needsBilling = Boolean(companyId && !source && appUser?.role !== "superadmin")
  const billing = useSubscription(needsBilling ? companyId : "")
  const billingPending = needsBilling && billing === undefined
  const paused = needsBilling && Boolean(billing && !planAccess(billing).allowed)
  const marketingHref = page ? page.sectionHref("marketing") : ""
  const chatParam = useSearchParams().get("chat")?.trim() ?? ""
  const chatId = useRef("")
  const savedChat = gaia?.conversations.find((chat) => chat.id === chatId.current)
    ?? gaia?.conversations.find((chat) => chat.context?.kind === "marketing" && chat.context.id === companyId)
  function newChat(site: string) {
    if (!gaia || !companyId) return
    const host = hostOf(site) || site
    chatId.current = chatParam || (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `marketing-${Date.now()}`)
    gaia.appendToConversation(chatId.current, `Marketing for ${host}`, [{ role: "user", content: `Run marketing for ${host}` }], chatParam ? undefined : { kind: "marketing", id: companyId, title: host })
  }
  function logToChat(content: string) {
    if (!gaia || !companyId) return
    if (!chatId.current) chatId.current = savedChat?.id ?? ""
    if (!chatId.current) return
    gaia.appendToConversation(chatId.current, "Marketing", [{ role: "assistant", content, ...(marketingHref ? { link: { label: "Open in Marketing", href: marketingHref } } : {}) }])
  }
  // On a company's dashboard the run is Gaia's: the page starts it there and shows what it saves.
  // Before sign-up there is no Gaia, so the page runs the steps itself.
  const viaGaia = Boolean(gaia && companyId && !source)
  const project = useContext(FlowProjectContext)
  function handOff(text: string) {
    if (!gaia) return
    setFailed(null)
    // Inside a project, Gaia works on that project's run.
    gaia.startChat(project ? `${text}\n\nProject: ${project.title} (marketing project ${project.id})` : text)
  }
  // While Gaia works, the page picks up each step it saves.
  const gaiaSending = Boolean(viaGaia && gaia?.sending)
  useEffect(() => {
    if (!viaGaia) return
    const refresh = () => { void api().then(({ flow: next }) => setFlow(next)).catch(() => undefined) }
    if (!gaiaSending) {
      refresh()
      return
    }
    const timer = setInterval(refresh, 5000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viaGaia, gaiaSending])

  function viewChat() {
    const id = chatId.current || savedChat?.id
    if (!gaia || !id) return
    gaia.selectConversation(id)
    gaia.setOpen(true)
  }

  // Once loaded: the saved website, and the step to show open.
  const loaded = Boolean(flow)
  useEffect(() => {
    if (!flow || runParam || billingPending) return
    // A company that hasn't run yet picks up the run its owner started before signing up.
    const guestRun = source || project ? null : readGuestRun()
    if (!paused && guestRun?.research && !flow.research) {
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
    if (paused || !flow.research || !next || isComplete(flow)) return
    // A step that ran and found nothing waits on that step for Try again or Skip.
    if (flow[next.key]) setFailed({ step: next.key, message: NOTHING_FOUND[next.key] ?? "Nothing found." })
    // Gaia's run waits where it stopped, for Try again to carry it on in the chat.
    else if (viaGaia) {
      if (!gaia?.sending) setFailed({ step: next.key, message: "Stopped here." })
    }
    else void runFrom(next.key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, billingPending, paused])

  useEffect(() => {
    if (!flow || !runParam || running || billingPending || paused || startedFromChat.current === runParam) return
    startedFromChat.current = runParam
    // Drop ?run= so a reload doesn't start it again.
    router.replace(pathname, { scroll: false })
    setWebsite(runParam)
    setOpen(null)
    void runFrom("research", runParam)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, runParam, billingPending, paused])

  /** Runs from one step to the end, saving and ticking off each one. */
  async function runFrom(start: FlowStep, site?: string) {
    if (paused || billingPending) return
    if (viaGaia) {
      const host = hostOf(site || "") || site
      handOff(start === "research"
        ? (host ? `Run marketing for ${host}` : "Run marketing for us")
        : `Carry on the Marketing run from ${FLOW_STEPS.find((step) => step.key === start)?.title.toLowerCase()}.`)
      return
    }
    setFailed(null)
    setJustFinished(false)
    const startIndex = FLOW_STEPS.findIndex((step) => step.key === start)
    if (start === "research" && site) newChat(site)
    for (const { key } of FLOW_STEPS.slice(startIndex)) {
      setRunning(key)
      // Two tries. Plan, setup and input problems (4xx, 503) don't get better with a second try.
      for (let attempt = 1; ; attempt++) {
        try {
          const { flow: next } = await api({ action: "run", step: key, ...(key === "research" && site ? { website: site } : {}) })
          setFlow(next)
          setOpen(key)
          logToChat(stepLine(key, next))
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
          const message = status === undefined ? "Network error." : error instanceof Error ? error.message : "That step didn't finish."
          setFailed({ step: key, message })
          logToChat(`Couldn't finish ${FLOW_STEPS.find((item) => item.key === key)?.title.toLowerCase()}: ${message}`)
          setRunning(null)
          return
        }
      }
    }
    setRunning(null)
    setJustFinished(true)
  }

  /** Skips a step, then carries on with the rest. */
  async function skip(step: FlowStep) {
    if (paused || billingPending) return
    if (viaGaia) {
      handOff(`Skip ${FLOW_STEPS.find((item) => item.key === step)?.title.toLowerCase()} and carry on the Marketing run.`)
      return
    }
    setFailed(null)
    try {
      const { flow: next } = await api({ action: "skip", step })
      setFlow(next)
      logToChat(stepLine(step, next))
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
    if (running || (!website.trim() && !viaGaia)) return
    void runFrom("research", website.trim())
  }

  if (signedOut) return <p className="mt-6 text-sm text-muted-foreground">Please sign in to use Marketing.</p>
  if (loadError) return <p className="mt-6 text-sm text-destructive">{loadError}</p>
  if (embedded && flow && isComplete(flow) && !running) {
    return failed ? <p role="alert" className="mt-6 text-sm text-destructive">{failed.message}</p> : null
  }
  const upgrade = paused && page ? (
    <Button asChild>
      <Link href={`/dashboard/${encodeURIComponent(page.company.slug || companyId)}/pricing`}>
        Upgrade to Pro <ArrowRight aria-hidden="true" />
      </Link>
    </Button>
  ) : null
  if (upgrade && flow && !flow.research) {
    return (
      <div className="mx-auto mt-5 w-full max-w-5xl min-w-0">
        <MarketingIntro
          website={website}
          onWebsite={setWebsite}
          onStart={start}
          busy={false}
          heroAction={<div className="mt-4">{upgrade}</div>}
        />
      </div>
    )
  }
  if (!flow || billingPending) {
    return (
      <div className="mt-6 space-y-3" aria-busy="true">
        {FLOW_STEPS.map((step) => <div key={step.key} className="h-14 animate-pulse rounded-lg bg-muted/50" />)}
      </div>
    )
  }

  if (isComplete(flow) && !running) {
    return (
      <>
      {upgrade && <div className="my-4 flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"><span>Upgrade to run Marketing again.</span>{upgrade}</div>}
      {savedChat && gaia && <ViewChatButton onClick={viewChat} />}
      <MarketingResults
        embedded={embedded}
        flow={flow}
        act={act}
        justFinished={justFinished}
        problem={failed?.message}
        onRunAgain={paused ? undefined : () => { setOpen(null); void runFrom("research", flow.website) }}
        onRetry={paused ? undefined : () => { if (failed) void runFrom(failed.step, flow.website) }}
      />
      </>
    )
  }

  const started = has(flow, "research") || running !== null
  const done = FLOW_STEPS.filter((step) => has(flow, step.key)).length

  // Before a run: the walk-through, with the website box at the top and the foot.
  if (!started) {
    return (
      <div className="mx-auto mt-5 w-full max-w-5xl min-w-0">
        <MarketingIntro website={website} onWebsite={setWebsite} onStart={start} busy={Boolean(running)} problem={failed?.message} />
      </div>
    )
  }

  return (
    <div className="mx-auto mt-5 w-full max-w-3xl min-w-0">
      {upgrade && <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"><span>Upgrade to resume this Marketing run.</span>{upgrade}</div>}
      {!started ? null : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{hostOf(flow.website)}</span>
            {" · "}
            {running ? `Step ${FLOW_STEPS.findIndex((step) => step.key === running) + 1} of ${FLOW_STEPS.length}` : `${done}/${FLOW_STEPS.length}`}
          </p>
          {(savedChat || chatId.current) && gaia && <ViewChatButton onClick={viewChat} inline />}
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
                      isDone || isRunning ? "bg-primary text-primary-foreground" : isFailed ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground",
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
                {isFailed && !failed.gated && !paused && (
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
                        {!paused && <Button type="button" size="icon" variant="outline" className="size-8 shrink-0" aria-label="Try again" title="Try again" onClick={() => void runFrom(step.key)}><RotateCcw className="size-4" aria-hidden="true" /></Button>}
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


/** Opens the Gaia chat this run was written into. */
function ViewChatButton({ onClick, inline = false }: { onClick: () => void; inline?: boolean }) {
  return (
    <div className={cn(!inline && "mx-auto mt-5 flex w-full max-w-3xl justify-end")}>
      <Button type="button" variant="outline" size="sm" onClick={onClick}>View conversation</Button>
    </div>
  )
}
