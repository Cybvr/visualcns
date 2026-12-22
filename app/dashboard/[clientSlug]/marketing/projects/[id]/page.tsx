"use client"

import { useState } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { MessageCircle } from "lucide-react"

import AdsPage from "@/app/dashboard/[clientSlug]/marketing/ads/page"
import AudiencesPage from "@/app/dashboard/[clientSlug]/marketing/audiences/page"
import CompetitorsPage from "@/app/dashboard/[clientSlug]/marketing/competitors/page"
import KeywordsPage from "@/app/dashboard/[clientSlug]/marketing/keywords/page"
import LeadsPage from "@/app/dashboard/[clientSlug]/marketing/leads/page"
import OutreachPage from "@/app/dashboard/[clientSlug]/marketing/outreach/page"
import SocialPage from "@/app/dashboard/[clientSlug]/marketing/social/page"
import { useOptionalAgent } from "@/components/agent/agent-context"
import { useCompanyPage } from "@/components/company/company-page-context"
import { FlowProjectContext, useFlow } from "@/components/company/sections/marketing-flow"
import { useProjects } from "@/components/company/sections/use-projects"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FLOW_STEPS, type FlowState, type FlowStep } from "@/lib/marketing-flow"
import { PROJECT_PRIORITIES, PROJECT_STATUSES, type MarketingProject } from "@/lib/marketing-projects"

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "keywords", label: "Keywords" },
  { value: "competitors", label: "Competitors" },
  { value: "audiences", label: "Audiences" },
  { value: "leads", label: "Leads" },
  { value: "outreach", label: "Emails" },
  { value: "social", label: "Social" },
  { value: "ads", label: "Ads" },
] as const
type Tab = (typeof TABS)[number]["value"]

/** One project: its context, its run, and the steps skipped so far. */
export default function ProjectPage() {
  const { id } = useParams<{ id: string }>()
  const { sectionHref } = useCompanyPage()
  const { projects, error, save } = useProjects()
  const project = projects?.find((item) => item.id === id)
  useRecordTitle(project?.title)

  if (error && !projects) return <p role="alert" className="mt-6 text-sm text-destructive">{error}</p>
  if (!projects) return <div className="mt-6 h-96 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />
  if (!project) {
    return (
      <div className="mt-10 text-center text-sm">
        <p className="text-muted-foreground">This project wasn&apos;t found.</p>
        <Button asChild variant="outline" className="mt-4"><Link href={sectionHref("marketing-projects")}>Back to Projects</Link></Button>
      </div>
    )
  }
  return (
    <FlowProjectContext.Provider value={{ id: project.id, title: project.title }}>
      <Project project={project} save={save} />
    </FlowProjectContext.Provider>
  )
}

function Project({ project, save }: { project: MarketingProject; save: ReturnType<typeof useProjects>["save"] }) {
  const gaia = useOptionalAgent()
  const router = useRouter()
  const params = useSearchParams()
  const tab = (TABS.some((item) => item.value === params.get("tab")) ? params.get("tab") : "overview") as Tab
  const [open, setOpen] = useState(false)
  const ask = (text: string) => {
    setOpen(false)
    gaia?.startChat(`${text}\n\nProject: ${project.title} (marketing project ${project.id})`)
  }

  const change = (field: "status" | "priority") => (value: string) => {
    void save({ action: "update", id: project.id, [field]: value }).catch((caught) => toast.error(caught instanceof Error ? caught.message : "Couldn't save that."))
  }

  const details = (
    <div className="space-y-5 text-sm [overflow-wrap:anywhere]">
      <section className="space-y-1">
        <h2 className="font-medium">Goal</h2>
        <p className="text-muted-foreground">{project.goal || "Not added yet"}</p>
      </section>
      <section className="space-y-1">
        <h2 className="font-medium">Context</h2>
        <p className="text-muted-foreground">{project.website || project.description || "Not added yet"}</p>
      </section>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">Status</span>
          <Select value={project.status} onValueChange={change("status")}>
            <SelectTrigger className="w-28" aria-label="Status"><SelectValue /></SelectTrigger>
            <SelectContent>{PROJECT_STATUSES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">Priority</span>
          <Select value={project.priority} onValueChange={change("priority")}>
            <SelectTrigger className="w-28" aria-label="Priority"><SelectValue /></SelectTrigger>
            <SelectContent>{PROJECT_PRIORITIES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      {gaia && (
        <Button type="button" variant="outline" onClick={() => ask("What should we do next in this project? Suggest one step.")}>
          <MessageCircle className="size-4" aria-hidden="true" />Ask Gaia
        </Button>
      )}
      <section className="space-y-3 border-t pt-5">
        <h2 className="font-medium">Tasks</h2>
        <SkippedTasks onStart={(title) => ask(`Do the "${title}" step now.`)} />
      </section>
    </div>
  )

  return (
    <div className="@container mt-6">
      <div className="grid grid-cols-1 items-start gap-6 @min-[54rem]:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" className="flex ml-auto @min-[54rem]:hidden">Project details &amp; tasks</Button>
            </SheetTrigger>
            <SheetContent side="right" className="overflow-y-auto p-6" aria-describedby={undefined}>
              <SheetTitle>Project details</SheetTitle>
              {details}
            </SheetContent>
          </Sheet>

          <Tabs value={tab} onValueChange={(value) => router.replace(`?tab=${value}`, { scroll: false })}>
            {/* One row that scrolls sideways on a phone, rather than wrapping into a pile. */}
            <TabsList className="flex h-auto w-full justify-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {TABS.map((item) => <TabsTrigger key={item.value} value={item.value} className="shrink-0 flex-none">{item.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>

          {tab === "overview" && <Overview onOpen={(next) => router.replace(`?tab=${next}`, { scroll: false })} onStart={(title) => ask(`Do the "${title}" step now.`)} />}
          {tab === "keywords" && <KeywordsPage />}
          {tab === "competitors" && <CompetitorsPage />}
          {tab === "audiences" && <AudiencesPage />}
          {tab === "leads" && <LeadsPage />}
          {tab === "outreach" && <OutreachPage />}
          {tab === "social" && <SocialPage />}
          {tab === "ads" && <AdsPage />}
        </div>
        <aside aria-label="Project details" className="hidden rounded-xl border bg-card p-5 @min-[54rem]:block">
          {details}
        </aside>
      </div>
    </div>
  )
}

/** Where each step's results are shown in the project. */
const STEP_TAB: Partial<Record<FlowStep, Tab>> = {
  research: "keywords",
  competitors: "competitors",
  audiences: "audiences",
  customers: "leads",
  emails: "outreach",
  social: "social",
  ads: "ads",
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** One line on what a finished step made. */
function stepResult(step: FlowStep, flow: FlowState) {
  switch (step) {
    case "research": return flow.research?.name || "Done"
    case "competitors": return plural(flow.competitors?.competitors.length ?? 0, "competitor", "competitors")
    case "audiences": return plural(flow.audiences?.length ?? 0, "audience", "audiences")
    case "customers": return plural(flow.customers?.length ?? 0, "lead", "leads")
    case "emails": return plural(flow.emails?.length ?? 0, "email", "emails")
    case "social": return plural(flow.social?.posts.length ?? 0, "post", "posts")
    case "ads": return plural(flow.ads?.length ?? 0, "ad", "ads")
    case "articles": return plural(flow.articles?.ids.length ?? 0, "article", "articles")
  }
}

/** The project at a glance: each step, what it made, and a way into it. */
function Overview({ onOpen, onStart }: { onOpen: (tab: Tab) => void; onStart: (title: string) => void }) {
  const { flow, error } = useFlow()
  const { sectionHref } = useCompanyPage()
  const router = useRouter()
  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>
  if (!flow) return <div className="h-60 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {FLOW_STEPS.map((step) => {
        const skipped = Boolean(flow.skipped?.includes(step.key))
        const done = Boolean(flow[step.key]) && !skipped
        const tab = STEP_TAB[step.key]
        const open = () => (tab ? onOpen(tab) : router.push(sectionHref("library")))
        return (
          <li key={step.key} className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{step.title}</p>
              <p className="text-sm text-muted-foreground">{done ? stepResult(step.key, flow) : skipped ? "Skipped" : "Not done yet"}</p>
            </div>
            {done
              ? <Button type="button" size="sm" variant="outline" onClick={open}>Open</Button>
              : <Button type="button" size="sm" onClick={() => onStart(step.title)}>Do it</Button>}
          </li>
        )
      })}
    </ul>
  )
}

/** Ideas the company skipped. Each can be started again with one click. */
function SkippedTasks({ onStart }: { onStart: (title: string) => void }) {
  const { flow } = useFlow()
  if (!flow) return <div className="h-40 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />
  const skipped = FLOW_STEPS.filter((step) => flow.skipped?.includes(step.key))
  const notYet = FLOW_STEPS.filter((step) => !flow[step.key])
  const rows = [...skipped.map((step) => ({ ...step, note: "Skipped" })), ...notYet.map((step) => ({ ...step, note: "Not done yet" }))]
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Every step is done.</p>
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {rows.map((step) => (
        <li key={step.key} className="flex items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{step.title}</p>
            <p className="text-xs text-muted-foreground">{step.note}</p>
          </div>
          <Button type="button" size="sm" onClick={() => onStart(step.title)}>Do it</Button>
        </li>
      ))}
    </ul>
  )
}
