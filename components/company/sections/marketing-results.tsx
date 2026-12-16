"use client"

import { useContext, useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import * as Tabs from "@radix-ui/react-tabs"
import { ArrowRight, Check, Loader2 } from "lucide-react"

import { CompanyPageContext } from "@/components/company/company-page-context"
import { EditAdDialog, Favicon, FieldsDialog, GenerateImageButton, StepBody, copy, csv, download, keywordsOf, plural, type Act } from "@/components/company/sections/marketing-flow"
import { QuickEmailComposer } from "@/components/dashboard/email/quick-email-composer"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { watchCompanyCampaignCreatives, type CampaignCreative } from "@/lib/campaign-creatives"
import { FLOW_STEPS, hostOf, type Ad, type Email, type FlowState, type FlowStep, type ReviewedStep } from "@/lib/marketing-flow"
import { PUBLISH_LABELS } from "@/lib/social"
import { cn } from "@/lib/utils"

/*
 * What a finished Marketing run shows: the totals, what to do next, and
 * everything the run made, one tab per kind.
 */

/*
 * The dashboard makes p, a and button take their parent's text size, so larger
 * or smaller text here is set on divs and spans.
 */

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
const PILL = cn("inline-flex h-8 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors", FOCUS)
const CARD_BUTTON = cn("inline-flex h-8 flex-1 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors", FOCUS)
const OPEN_BUTTON = cn(CARD_BUTTON, "border border-border bg-card hover:bg-muted")
const COPY_BUTTON = cn(CARD_BUTTON, "bg-muted hover:bg-accent")
const SECTION_TITLE = "border-b border-border pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
const CARD_GRID = "grid gap-2 @2xl:grid-cols-2 @5xl:grid-cols-3"

type ResultTab = "emails" | "social" | "ads" | "customers" | "audiences" | "competitors" | "research"

const STEP_NAMES: Record<FlowStep, string> = {
  research: "Research",
  competitors: "Competitors",
  audiences: "Audiences",
  customers: "Leads",
  emails: "Emails",
  social: "Social",
  ads: "Ads",
}

const personOf = (flow: FlowState, email: Email) => flow.people?.find((person) => person.id === email.personId)
const addressOf = (flow: FlowState, email: Email) => personOf(flow, email)?.email || email.to || ""

/** The company's own copies of the posts, which are what gets scheduled and published. */
function usePostCopies(companyId: string) {
  const [copies, setCopies] = useState<CampaignCreative[]>([])
  useEffect(() => {
    if (!companyId) return
    return watchCompanyCampaignCreatives(companyId, (rows) => setCopies(rows.filter((row) => row.type === "text" && !row.projectId)), () => setCopies([]))
  }, [companyId])
  // Copies made before they carried the post's id are matched by title.
  return (post: { id: string; title: string }) =>
    copies.find((row) => row.marketingPostId === post.id) ?? copies.find((row) => !row.marketingPostId && row.title === (post.title || "Post"))
}

const isOut = (copied?: CampaignCreative) => Boolean(copied?.publish && copied.publish.state !== "failed" && copied.publish.state !== "cancelled")

export function MarketingResults({ flow, act, justFinished, problem, onRunAgain, onRetry }: {
  flow: FlowState
  act: Act
  /** The run ended while this page was open, so bring the result into view. */
  justFinished: boolean
  /** Why the last try at running again stopped. */
  problem?: string
  onRunAgain: () => void
  onRetry: () => void
}) {
  const page = useContext(CompanyPageContext)
  const copyOf = usePostCopies(page?.company.id ?? "")
  const [tab, setTab] = useState<ResultTab>("emails")
  const [confirming, setConfirming] = useState(false)
  const [addingEmails, setAddingEmails] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  const results = useRef<HTMLElement>(null)

  useEffect(() => {
    if (justFinished) top.current?.scrollIntoView({ block: "start" })
  }, [justFinished])

  const host = hostOf(flow.website)
  const emails = flow.emails ?? []
  const posts = flow.social?.posts ?? []
  const ads = flow.ads ?? []
  const leads = flow.customers ?? []
  const audiences = flow.audiences ?? []
  const competitors = flow.competitors?.competitors ?? []
  const keywords = keywordsOf(flow)
  const skipped = flow.skipped ?? []
  const completed = FLOW_STEPS.length - skipped.length

  function show(next: ResultTab) {
    setTab(next)
    results.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  // One row per person who still needs an address, however many emails they get.
  const missing = emails.filter((email, index) =>
    !email.sent && !addressOf(flow, email) && (!email.personId || emails.findIndex((other) => other.personId === email.personId) === index))

  async function saveAddresses(values: Record<string, string>) {
    for (const email of missing) {
      const address = values[email.id]?.trim()
      if (!address) continue
      const person = personOf(flow, email)
      await act(person ? { action: "customer", id: person.customerId, contactEmail: address } : { action: "email", id: email.id, to: address })
    }
  }

  const sent = emails.filter((email) => email.sent).length
  const scheduled = posts.filter((post) => isOut(copyOf(post))).length
  const images = ads.filter((ad) => ad.image).length
  const reviewed = (step: ReviewedStep) => Boolean(flow.reviewed?.includes(step))
  const socialHref = page?.sectionHref("social")

  const steps: { key: string; title: string; detail: string; done: boolean; button: string; href?: string; onClick?: () => void }[] = []
  if (emails.length) {
    const needsAddress = missing.length > 0
    steps.push({
      key: "emails",
      title: `Send ${plural(emails.length, "email", "emails")}`,
      detail: needsAddress ? `${missing.length === 1 ? "1 contact has" : `${missing.length} contacts have`} no email address.` : `${sent} of ${emails.length} sent.`,
      done: sent === emails.length,
      button: needsAddress ? "Add emails" : sent === emails.length ? "View" : "Send",
      onClick: needsAddress ? () => setAddingEmails(true) : () => show("emails"),
    })
  }
  if (posts.length) {
    steps.push({
      key: "social",
      title: `Schedule ${plural(posts.length, "post", "posts")}`,
      detail: scheduled ? `${scheduled} of ${posts.length} scheduled.` : "Not scheduled.",
      done: scheduled === posts.length,
      button: scheduled === posts.length ? "View" : "Schedule",
      href: socialHref,
      onClick: () => show("social"),
    })
  }
  if (ads.length) {
    steps.push({
      key: "ads",
      title: `Launch ${plural(ads.length, "ad", "ads")}`,
      detail: reviewed("ads") ? "Launched." : `${images} of ${ads.length} images ready.`,
      done: reviewed("ads"),
      button: reviewed("ads") ? "View" : "Review ads",
      onClick: () => show("ads"),
    })
  }
  if (audiences.length) {
    steps.push({
      key: "audiences",
      title: `Review ${plural(audiences.length, "audience", "audiences")}`,
      detail: reviewed("audiences") ? "Reviewed." : "Not reviewed.",
      done: reviewed("audiences"),
      button: reviewed("audiences") ? "View" : "Review",
      onClick: () => show("audiences"),
    })
  }
  const stepsDone = steps.filter((step) => step.done).length

  const stats: [string | number, string][] = [
    [keywords.length, keywords.length === 1 ? "keyword" : "keywords"],
    [competitors.length, competitors.length === 1 ? "competitor" : "competitors"],
    [audiences.length, audiences.length === 1 ? "audience" : "audiences"],
    [leads.length, leads.length === 1 ? "lead" : "leads"],
    [emails.length, emails.length === 1 ? "email" : "emails"],
    [posts.length, posts.length === 1 ? "post" : "posts"],
    [ads.length, ads.length === 1 ? "ad" : "ads"],
    [`${completed}/${FLOW_STEPS.length}`, "steps"],
  ]

  const tabs: { key: ResultTab; label: string; count: number }[] = [
    { key: "emails", label: "Emails", count: emails.length },
    { key: "social", label: "Social", count: posts.length },
    { key: "ads", label: "Ads", count: ads.length },
    { key: "customers", label: "Leads", count: leads.length },
    { key: "audiences", label: "Audiences", count: audiences.length },
    { key: "competitors", label: "Competitors", count: competitors.length },
    { key: "research", label: "Keywords", count: keywords.length },
  ]
  const nothing = (step: FlowStep, text: string) => <Nothing>{skipped.includes(step) ? "You skipped this step." : text}</Nothing>

  return (
    <div ref={top} className="@container mt-3 w-full min-w-0 scroll-mt-20 text-sm text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-muted-foreground">Results for {host}</p>
        <div className="flex gap-2">
          <button type="button" className={cn(PILL, "border border-border bg-card hover:bg-muted")} onClick={() => setConfirming(true)}>Run again</button>
          <button type="button" className={cn(PILL, "bg-button text-button-foreground hover:bg-button/90")} onClick={() => exportAll(flow)}>Export all</button>
        </div>
      </div>

      {problem && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 text-sm">
          <p className="min-w-0 flex-1 text-destructive">{problem}</p>
          <button type="button" className={cn("rounded font-semibold underline underline-offset-4", FOCUS)} onClick={onRetry}>Try again</button>
        </div>
      )}

      <header className="mt-3 grid items-center gap-4 @4xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        <div className="order-1 flex items-center gap-3 @4xl:order-2 @4xl:justify-end">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background duration-500 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in" aria-hidden="true">
            <Check className="size-5" strokeWidth={2.5} />
          </span>
          <h2 className="text-balance text-2xl font-semibold leading-tight tracking-tight">
            {skipped.length ? `${completed} of ${FLOW_STEPS.length} steps complete` : `All ${FLOW_STEPS.length} steps complete`}
          </h2>
        </div>
        <dl className="order-2 grid grid-cols-2 gap-2 @md:grid-cols-4 @4xl:order-1">
          {stats.map(([value, label], index) => (
            <div
              key={label}
              style={{ animationDelay: `${index * 50}ms` }}
              className="flex flex-col-reverse justify-end rounded-lg border border-border bg-card px-3 py-2 duration-500 fill-mode-both motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3"
            >
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      {steps.length > 0 && (
        <section aria-labelledby="marketing-next" className="mt-5">
          <h3 id="marketing-next" className={SECTION_TITLE}>Next steps · {stepsDone}/{steps.length}</h3>
          <ol className={cn("mt-3 grid gap-x-6 gap-y-4 @md:grid-cols-2", steps.length === 4 ? "@3xl:grid-cols-4" : steps.length === 3 && "@3xl:grid-cols-3")}>
            {steps.map((step) => {
              const link = cn("group inline-flex items-center gap-1 rounded font-medium hover:underline hover:underline-offset-4", step.done ? "text-muted-foreground" : "text-primary", FOCUS)
              const label = <>{step.button}<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></>
              return (
                <li key={step.key} className="min-w-0">
                  <h4 className={cn("flex items-center gap-1.5 text-base font-medium leading-snug", step.done && "text-muted-foreground")}>
                    {step.done && <Check className="size-4 shrink-0" aria-label="Done" />}{step.title}
                  </h4>
                  <p className="text-muted-foreground">{step.detail}</p>
                  <div className="mt-1.5">
                    {step.href
                      ? <Link href={step.href} className={link}>{label}</Link>
                      : <button type="button" className={link} onClick={step.onClick}>{label}</button>}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      <section ref={results} aria-labelledby="marketing-results" className="mt-5 scroll-mt-20">
        <Tabs.Root value={tab} onValueChange={(value) => setTab(value as ResultTab)}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="marketing-results" className={cn(SECTION_TITLE, "border-0 pb-0")}>Results</h3>
            <Tabs.List aria-label="Results" className="flex max-w-full overflow-x-auto rounded-lg border border-border bg-card p-0.5 [scrollbar-width:none]">
              {tabs.map((item) => (
                <Tabs.Trigger
                  key={item.key}
                  value={item.key}
                  className="shrink-0 rounded-md px-2.5 py-1 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=active]:bg-foreground data-[state=active]:text-background"
                >
                  {item.label} <span className="font-medium tabular-nums opacity-60">{item.count}</span>
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </div>

          <Panel value="emails">
            {emails.length ? (
              <div className={CARD_GRID}>
                {emails.map((email, index) => <EmailResult key={email.id} email={email} index={index} flow={flow} act={act} />)}
              </div>
            ) : nothing("emails", "No emails yet.")}
          </Panel>

          <Panel value="social">
            {posts.length ? (
              <div className={CARD_GRID}>
                {posts.map((post, index) => {
                  const publish = copyOf(post)?.publish
                  return (
                    <ResultCard key={post.id} label="Post" meta={publish ? PUBLISH_LABELS[publish.state] : `Post ${index + 1}`} title={post.title || "Post"} text={post.text} image={post.image}>
                      {socialHref && <Link href={socialHref} className={OPEN_BUTTON}>Open</Link>}
                      <button type="button" className={COPY_BUTTON} onClick={() => copy(post.text)}>Copy</button>
                    </ResultCard>
                  )
                })}
              </div>
            ) : nothing("social", "No posts yet.")}
          </Panel>

          <Panel value="ads">
            {ads.length ? (
              <>
                <ReviewBar step="ads" done={reviewed("ads")} act={act} question="Are these ads live?" doneText="You marked these ads as launched." button="Mark as launched" />
                <div className={CARD_GRID}>
                  {ads.map((ad) => <AdResult key={ad.id} ad={ad} flow={flow} act={act} />)}
                </div>
              </>
            ) : nothing("ads", "No ads yet.")}
          </Panel>

          <Panel value="customers">
            {leads.length ? (
              <div className="rounded-lg border border-border bg-card p-3"><StepBody step="customers" flow={flow} act={act} /></div>
            ) : nothing("customers", "No companies found.")}
          </Panel>

          <Panel value="audiences">
            {audiences.length ? (
              <>
                <ReviewBar step="audiences" done={reviewed("audiences")} act={act} question="Are these the right people?" doneText="You reviewed these audiences." button="Mark as reviewed" />
                <div className={CARD_GRID}>
                  {audiences.map((audience, index) => (
                    <ResultCard key={audience.id} label="Audience" meta={`Audience ${index + 1}`} title={audience.name}>
                      {(audience.pain || audience.offer) && (
                        <dl className="space-y-3 text-sm">
                          {audience.pain && <div><dt className="font-semibold">Their problem</dt><dd className="mt-0.5 text-muted-foreground">{audience.pain}</dd></div>}
                          {audience.offer && <div><dt className="font-semibold">What you offer</dt><dd className="mt-0.5 text-muted-foreground">{audience.offer}</dd></div>}
                        </dl>
                      )}
                    </ResultCard>
                  ))}
                </div>
              </>
            ) : nothing("audiences", "No audiences yet.")}
          </Panel>

          <Panel value="competitors">
            {competitors.length ? (
              <ul className={CARD_GRID}>
                {competitors.map((item) => (
                  <li key={item.url}>
                    <a href={item.url} target="_blank" rel="noreferrer" className={cn("flex items-center gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-muted", FOCUS)}>
                      <Favicon url={item.url} name={item.name} large />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{item.name}</span>
                        <span className="block truncate text-sm text-muted-foreground">{hostOf(item.url)}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : nothing("competitors", "No competitors found.")}
          </Panel>

          <Panel value="research">
            <div className="rounded-lg border border-border bg-card p-3">
              {flow.research?.summary && <div className="max-w-3xl text-sm leading-relaxed">{flow.research.summary}</div>}
              {keywords.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {keywords.map((word) => <li key={word} className="rounded-md bg-muted px-2.5 py-1 text-sm font-medium">{word}</li>)}
                </ul>
              )}
            </div>
          </Panel>
        </Tabs.Root>
      </section>

      <section aria-labelledby="marketing-completed" className="mt-5 border-t border-border pt-3">
        <h3 id="marketing-completed" className={cn(SECTION_TITLE, "border-0 pb-0")}>Completed steps</h3>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {FLOW_STEPS.map((step) => {
            const wasSkipped = skipped.includes(step.key)
            return (
              <li key={step.key} className={cn("flex items-center gap-2 text-sm font-medium", wasSkipped && "text-muted-foreground")}>
                <span className={cn("flex size-5 items-center justify-center rounded-full", wasSkipped ? "bg-border" : "bg-foreground text-background")} aria-hidden="true">
                  {!wasSkipped && <Check className="size-3" strokeWidth={3} />}
                </span>
                {STEP_NAMES[step.key]}{wasSkipped && " (skipped)"}
              </li>
            )
          })}
        </ul>
      </section>

      <FieldsDialog
        open={addingEmails}
        onOpenChange={setAddingEmails}
        title="Add email addresses"
        fields={missing.map((email) => {
          const person = personOf(flow, email)
          return { name: email.id, type: "email", placeholder: person ? [person.name, person.company].filter(Boolean).join(", ") : `Recipient of "${email.subject || "No subject"}"` }
        })}
        submitLabel="Save"
        onSubmit={saveAddresses}
      />

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Run Marketing again?</AlertDialogTitle>
            <AlertDialogDescription>This replaces your current results, including any edits you made, and counts as one of your plan&apos;s monthly runs. Export first if you want to keep them.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onRunAgain}>Run again</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function Panel({ value, children }: { value: ResultTab; children: ReactNode }) {
  return <Tabs.Content value={value} className="mt-3 rounded-lg outline-none duration-300 focus-visible:ring-2 focus-visible:ring-ring motion-safe:animate-in motion-safe:fade-in">{children}</Tabs.Content>
}

function Nothing({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-border bg-card p-3 text-muted-foreground">{children}</p>
}

/** One thing the run made. Its buttons (or other details) sit along the bottom. */
function ResultCard({ label, meta, title, text, image, children }: { label: string; meta?: string; title: string; text?: string; image?: string; children?: ReactNode }) {
  return (
    <article className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="shrink-0 text-xs font-medium text-muted-foreground">{label}</span>
        {meta && <span className="min-w-0 truncate text-sm text-muted-foreground">{meta}</span>}
      </div>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" loading="lazy" className="mt-2 aspect-video w-full rounded-md object-cover" />
      )}
      <h4 className="mt-1 text-base font-semibold leading-snug">{title}</h4>
      {text && <div className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{text}</div>}
      {children && <div className="mt-auto flex flex-wrap gap-2 pt-3">{children}</div>}
    </article>
  )
}

function EmailResult({ email, index, flow, act }: { email: Email; index: number; flow: FlowState; act: Act }) {
  const company = useContext(CompanyPageContext)?.company
  const [open, setOpen] = useState(false)
  const person = personOf(flow, email)
  return (
    <ResultCard label={email.sent ? "Sent" : "Email"} meta={person?.name || email.to || `Email ${index + 1}`} title={email.subject || "No subject"} text={email.body}>
      <button type="button" className={OPEN_BUTTON} onClick={() => setOpen(true)}>Open</button>
      <button type="button" className={COPY_BUTTON} onClick={() => copy(`${email.subject}\n\n${email.body}`)}>Copy</button>
      {company && open && (
        <QuickEmailComposer
          open
          onOpenChange={setOpen}
          email={addressOf(flow, email)}
          name={person?.name}
          companyName={person?.company}
          initialSubject={email.subject}
          initialBody={email.body}
          companyScope={{ id: company.id, name: company.name, logoUrl: company.logoUrl, website: company.website, address: company.address, phone: company.phone }}
          onSent={() => { if (!email.sent) void act({ action: "email", id: email.id, sent: true }) }}
        />
      )}
    </ResultCard>
  )
}

function AdResult({ ad, flow, act }: { ad: Ad; flow: FlowState; act: Act }) {
  const [open, setOpen] = useState(false)
  return (
    <ResultCard label="Ad" meta={flow.audiences?.find((item) => item.id === ad.audienceId)?.name} title={ad.headline || "Untitled ad"} text={ad.text} image={ad.image}>
      {!ad.image && <GenerateImageButton act={act} step="ads" id={ad.id} hasImage={false} className="h-8 w-full text-sm" />}
      <button type="button" className={OPEN_BUTTON} onClick={() => setOpen(true)}>Open</button>
      <button type="button" className={COPY_BUTTON} onClick={() => copy([ad.headline, ad.text].filter(Boolean).join("\n\n"))}>Copy</button>
      <EditAdDialog ad={ad} flow={flow} act={act} open={open} onOpenChange={setOpen} />
    </ResultCard>
  )
}

/** Ads go live and audiences get checked outside this page, so the company ticks those off itself. */
function ReviewBar({ step, done, act, question, doneText, button }: { step: ReviewedStep; done: boolean; act: Act; question: string; doneText: string; button: string }) {
  const [busy, setBusy] = useState(false)
  async function toggle() {
    setBusy(true)
    await act({ action: "review", step, done: !done })
    setBusy(false)
  }
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card py-2 pl-3 pr-2">
      <p className="text-sm font-medium">{done ? doneText : question}</p>
      <button type="button" disabled={busy} onClick={() => void toggle()} className={cn(PILL, "gap-2 disabled:opacity-60", done ? "bg-muted hover:bg-accent" : "bg-button text-button-foreground hover:bg-button/90")}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        {done ? "Undo" : button}
      </button>
    </div>
  )
}

/** Everything the run made, in one spreadsheet. */
function exportAll(flow: FlowState) {
  const rows: string[][] = [["Type", "Title", "Text", "Contact", "Email", "Link"]]
  const add = (type: string, title = "", text = "", contact = "", email = "", link = "") => rows.push([type, title, text, contact, email, link])
  if (flow.research) add("Company", flow.research.name, flow.research.summary, "", "", flow.research.website)
  for (const word of keywordsOf(flow)) add("Keyword", word)
  for (const item of flow.competitors?.competitors ?? []) add("Competitor", item.name, "", "", "", item.url)
  for (const item of flow.audiences ?? []) add("Audience", item.name, [item.pain, item.offer].filter(Boolean).join("\n"))
  for (const item of flow.customers ?? []) {
    const person = flow.people?.find((row) => row.customerId === item.id)
    add("Lead", item.name, item.description, [person?.name, person?.title].filter(Boolean).join(", "), person?.email, item.url)
  }
  for (const item of flow.emails ?? []) add("Email", item.subject, item.body, personOf(flow, item)?.name, addressOf(flow, item))
  for (const item of flow.social?.posts ?? []) add("Post", item.title, item.text, "", "", item.image)
  for (const item of flow.ads ?? []) add("Ad", item.headline, item.text, "", "", item.image)
  // Text from other websites must not run as a formula when the file opens in a spreadsheet.
  const safe = rows.map((row) => row.map((cell) => (/^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell)))
  // The leading mark tells Excel the file is UTF-8.
  download(`marketing-${hostOf(flow.website) || "results"}.csv`, `﻿${csv(safe)}`)
}
