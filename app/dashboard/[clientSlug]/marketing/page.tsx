"use client"

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowRight, ArrowUp, Check, ChevronDown, Loader2, RotateCcw } from "lucide-react"

import { GaiaMark } from "@/components/agent/ngai-mark"
import { Card, HowItWorks, NOTHING_FOUND, StepBody, StepCounts, has, isGated, readGuestRun, saveGuestRun, useFlow } from "@/components/company/sections/marketing-flow"
import { MarketingResults } from "@/components/company/sections/marketing-results"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FLOW_STEPS, hostOf, type FlowState, type FlowStep } from "@/lib/marketing-flow"
import { cn } from "@/lib/utils"

/** The Marketing run screen. The Suspense boundary keeps its `?run=` read out of a static prerender. */
export default function MarketingPage() {
  return (
    <Suspense fallback={<div className="mt-6 h-40 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />}>
      <MarketingFlow />
    </Suspense>
  )
}

/** Every step has run or been skipped. Emptying a list afterwards doesn't undo that. */
const isComplete = (flow: FlowState) => FLOW_STEPS.every((step) => Boolean(flow[step.key]))

function MarketingFlow() {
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
    if (!flow.research || !next || isComplete(flow)) return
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
    setJustFinished(false)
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
    setJustFinished(true)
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

  if (isComplete(flow) && !running) {
    return (
      <MarketingResults
        flow={flow}
        act={act}
        justFinished={justFinished}
        problem={failed?.message}
        onRunAgain={() => { setOpen(null); void runFrom("research", flow.website) }}
        onRetry={() => { if (failed) void runFrom(failed.step, flow.website) }}
      />
    )
  }

  const started = has(flow, "research") || running !== null
  const done = FLOW_STEPS.filter((step) => has(flow, step.key)).length

  return (
    <div className="mx-auto mt-5 w-full max-w-3xl min-w-0">
      {!started ? (
        <form onSubmit={start} className="mx-auto flex w-full max-w-xl flex-col items-center py-6 text-center sm:py-8">
          <h2 className="text-xl font-medium leading-snug tracking-[-0.02em] sm:text-2xl">
            Turn your website into customers
          </h2>
          <p className="mt-1 text-lg text-muted-foreground">Learns what you sell, finds who buys it, and writes your emails, posts and ads.</p>
          {/* The same card as the dashboard's "Work with Gaia" box: a quiet field with a round send button. */}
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
              <GaiaMark className="size-6 shrink-0" />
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

