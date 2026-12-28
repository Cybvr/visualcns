"use client"

import { FileText, Loader2, Megaphone, MessageSquare, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { Favicon, FlowProjectContext, keywordsOf, useFlow } from "@/components/company/sections/marketing-flow"
import { useArticles } from "@/components/company/sections/use-articles"
import { hostOf, type FlowState, type FlowStep } from "@/lib/marketing-flow"
import { StepSkeleton } from "@/components/agent/marketing-trail"
import { cn } from "@/lib/utils"

/*
 * What a Marketing step made, shown in the chat. Read from the campaign itself, so a
 * change on the campaign's page shows here too.
 */

const BOX = "overflow-hidden rounded-xl border border-border bg-card"
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
const FIRST = 3

/** The campaign tab each step's results are on. The rest are on its Overview. */
const TABS: Partial<Record<FlowStep, string>> = { competitors: "competitors", customers: "leads", emails: "outreach", social: "social", ads: "ads" }

type Row = { key: string; title: string; detail: string; icon?: ReactNode; href: string }

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join("")
const oneLine = (text: string) => text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()

function rowsOf(step: FlowStep, flow: FlowState, href: string): Row[] {
  switch (step) {
    case "competitors": return (flow.competitors?.competitors ?? []).map((item, index) => ({
      key: `${item.url}-${index}`, title: item.name, detail: hostOf(item.url), href, icon: <Favicon url={item.url} name={item.name} large />,
    }))
    case "customers": {
      const rows = (flow.customers ?? []).map((company) => {
        const person = flow.people?.find((item) => item.customerId === company.id)
        return { found: Boolean(person), row: person ? {
          key: company.id, title: person.name, detail: [person.title, company.name].filter(Boolean).join(", "), href,
          icon: <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted" aria-hidden="true">{initials(person.name)}</span>,
        } : {
          key: company.id, title: company.name, detail: company.description || hostOf(company.url), href, icon: <Favicon url={company.url} name={company.name} large />,
        } }
      })
      return [...rows.filter((item) => item.found), ...rows.filter((item) => !item.found)].map((item) => item.row)
    }
    case "emails": return (flow.emails ?? []).map((email) => {
      const to = flow.people?.find((person) => person.id === email.personId)?.name || email.to
      return { key: email.id, title: email.subject || "Email", detail: to ? `To ${to}` : oneLine(email.previewText || email.body), href }
    })
    default: return []
  }
}

function Rows({ rows, leave }: { rows: Row[]; leave: () => void }) {
  const [all, setAll] = useState(false)
  return (
    <div className={BOX}>
      <ul className="divide-y divide-border">
        {(all ? rows : rows.slice(0, FIRST)).map((row) => (
          <li key={row.key}>
            <Link href={row.href} onClick={leave} className={cn("flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/50", FOCUS)}>
              {row.icon}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-foreground">{row.title}</span>
                {row.detail && <span className="block truncate text-muted-foreground">{row.detail}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length > FIRST && (
        <button type="button" aria-expanded={all} onClick={() => setAll((open) => !open)} className={cn("min-h-11 w-full border-t border-border text-center text-foreground transition-colors hover:bg-muted/50", FOCUS)}>
          {all ? "Show less" : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  )
}

type Card = { key: string; title: string; detail: string; image?: string; href: string }

/** Posts, ads and articles, to swipe through. */
function Cards({ cards, label, icon: Icon, drawing, leave }: { cards: Card[]; label: string; icon: LucideIcon; drawing: boolean; leave: () => void }) {
  return (
    <ul aria-label={label} className="scrollbar-none flex snap-x snap-mandatory gap-2.5 overflow-x-auto">
      {cards.map((card) => (
        <li key={card.key} className="flex w-[64%] shrink-0 snap-start">
          <Link href={card.href} onClick={leave} className={cn(BOX, "block w-full transition-colors hover:bg-muted/50", FOCUS)}>
            <span className="relative flex aspect-[4/3] items-center justify-center bg-muted text-muted-foreground">
              {drawing && !card.image
                ? <span className="flex items-center gap-2 surface-caption"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Making picture</span>
                : <Icon className="size-6" aria-hidden="true" />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {card.image && <img src={card.image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />}
            </span>
            <span className="block px-3.5 pt-3 pb-3.5">
              <span className="line-clamp-2 text-foreground">{card.title}</span>
              {card.detail && <span className="mt-1 line-clamp-2 surface-caption text-muted-foreground">{card.detail}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Message({ children }: { children: ReactNode }) {
  return <p className={cn(BOX, "px-4 py-3 text-muted-foreground")}>{children}</p>
}

function ArticleCards({ ids, href, drawing, leave }: { ids: string[]; href: string; drawing: boolean; leave: () => void }) {
  const { articles, error } = useArticles(ids, drawing)
  if (!articles) return error ? <Message>{error}</Message> : <StepSkeleton cards />
  const cards = articles.filter((item) => ids.includes(item.id)).map((item) => ({ key: item.id, title: item.title, detail: oneLine(item.body).slice(0, 200), image: item.image, href: `${href}/${item.id}` }))
  return cards.length ? <Cards cards={cards} label="Articles" icon={FileText} drawing={drawing} leave={leave} /> : <Message>These articles aren’t in your Library any more.</Message>
}

type Props = { step: FlowStep; projectId?: string; /** The newest step in the chat and Gaia is done, so read the campaign again. */ refresh: boolean; /** Its pictures are being made now. */ drawing: boolean; onReady?: () => void }

function Results({ step, projectId, refresh, drawing, onReady }: Props) {
  const page = useOptionalCompanyPage()
  const gaia = useOptionalAgent()
  const { flow, error, api, set } = useFlow()
  const [updating, setUpdating] = useState(refresh)
  const signedIn = Boolean(page)

  useEffect(() => {
    if (!refresh || !signedIn) return
    let live = true
    const load = () => api().then(({ flow: latest }) => { if (live) set(latest) }).catch(() => undefined).finally(() => { if (live) setUpdating(false) })
    void load()
    // Each picture shows as it is made.
    const timer = drawing ? window.setInterval(load, 5_000) : undefined
    return () => { live = false; window.clearInterval(timer) }
  }, [api, refresh, drawing, set, signedIn])

  const has = Boolean(flow?.[step])
  const loading = !flow || (updating && !has)
  const ready = useRef(onReady)
  ready.current = onReady
  useEffect(() => {
    if (!loading) ready.current?.()
  }, [loading])

  if (!page) return null
  if (loading) return error ? <Message>{error}</Message> : <StepSkeleton cards={step === "social" || step === "ads" || step === "articles"} />
  if (flow.skipped?.includes(step)) return null

  // On a phone the chat covers the page, so it steps aside.
  const leave = () => { if (window.matchMedia("(max-width: 767px)").matches) gaia?.setOpen(false) }
  const campaign = `${page.sectionHref("marketing-projects")}/${encodeURIComponent(projectId || `first-${page.company.id}`)}`
  const href = TABS[step] ? `${campaign}?tab=${TABS[step]}` : campaign

  if (step === "articles") {
    return flow.articles?.ids.length ? <ArticleCards ids={flow.articles.ids} href={page.sectionHref("library")} drawing={drawing} leave={leave} /> : <Message>No articles in this campaign.</Message>
  }

  if (step === "research") {
    const research = flow.research
    if (!research) return <Message>Nothing saved for this step.</Message>
    const keywords = keywordsOf(flow).slice(0, 5)
    return (
      <Link href={href} onClick={leave} className={cn(BOX, "block px-4 py-3.5 transition-colors hover:bg-muted/50", FOCUS)}>
        <span className="block text-foreground">{research.name || hostOf(flow.website) || "Your business"}</span>
        {research.summary && <span className="mt-1 line-clamp-3 text-muted-foreground">{research.summary}</span>}
        {keywords.length > 0 && (
          <span className="mt-3 flex flex-wrap gap-1.5">
            {keywords.map((word) => <span key={word} className="max-w-full truncate rounded-md bg-muted px-2.5 py-0.5 surface-caption text-foreground">{word}</span>)}
          </span>
        )}
      </Link>
    )
  }

  if (step === "audiences") {
    const audiences = flow.audiences ?? []
    if (!audiences.length) return <Message>No groups of buyers in this campaign.</Message>
    return (
      <ul aria-label="Groups of buyers" className="scrollbar-none flex snap-x snap-mandatory gap-2.5 overflow-x-auto">
        {audiences.map((audience) => (
          <li key={audience.id} className={cn("flex shrink-0 snap-start", audiences.length > 1 ? "w-[78%]" : "w-full")}>
            <Link href={href} onClick={leave} className={cn(BOX, "block w-full px-4 py-3.5 transition-colors hover:bg-muted/50", FOCUS)}>
              <span className="block text-foreground">{audience.name}</span>
              {(audience.pain || audience.offer) && <span className="mt-1 line-clamp-3 text-muted-foreground">{audience.pain || audience.offer}</span>}
            </Link>
          </li>
        ))}
      </ul>
    )
  }

  if (step === "social" && flow.social?.posts.length) {
    return <Cards label="Posts" icon={MessageSquare} drawing={drawing} leave={leave} cards={flow.social.posts.map((post) => ({ key: post.id, title: post.title || "Post", detail: oneLine(post.text), image: post.image, href }))} />
  }
  if (step === "ads" && flow.ads?.length) {
    return <Cards label="Ads" icon={Megaphone} drawing={drawing} leave={leave} cards={flow.ads.map((ad) => ({ key: ad.id, title: ad.headline || "Ad", detail: oneLine(ad.text), image: ad.image, href }))} />
  }

  const rows = rowsOf(step, flow, href)
  return rows.length ? <Rows rows={rows} leave={leave} /> : <Message>Nothing in this campaign for this step.</Message>
}

export default function StepResults(props: Props) {
  return (
    <FlowProjectContext.Provider value={props.projectId ? { id: props.projectId, title: "" } : null}>
      <Results {...props} />
    </FlowProjectContext.Provider>
  )
}
