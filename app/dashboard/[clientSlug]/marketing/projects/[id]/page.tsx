"use client"

import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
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
import MarketingHome from "@/components/company/sections/marketing-home"
import { useProjects } from "@/components/company/sections/use-projects"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FLOW_STEPS } from "@/lib/marketing-flow"
import type { MarketingProject } from "@/lib/marketing-projects"

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "keywords", label: "Keywords" },
  { value: "competitors", label: "Competitors" },
  { value: "audiences", label: "Audiences" },
  { value: "leads", label: "Leads" },
  { value: "outreach", label: "Emails" },
  { value: "social", label: "Social" },
  { value: "ads", label: "Ads" },
  { value: "tasks", label: "Tasks" },
] as const
type Tab = (typeof TABS)[number]["value"]

/** One project: its context, its run, and the steps skipped so far. */
export default function ProjectPage() {
  const { id } = useParams<{ id: string }>()
  const { sectionHref } = useCompanyPage()
  const { projects, error } = useProjects()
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
      <Project project={project} />
    </FlowProjectContext.Provider>
  )
}

function Project({ project }: { project: MarketingProject }) {
  const gaia = useOptionalAgent()
  const router = useRouter()
  const params = useSearchParams()
  const tab = (TABS.some((item) => item.value === params.get("tab")) ? params.get("tab") : "overview") as Tab
  const ask = (text: string) => gaia?.startChat(`${text}\n\nProject: ${project.title} (marketing project ${project.id})`)

  return (
    <div className="mt-6 space-y-6">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          {project.goal && <p className="text-sm"><span className="font-medium">Goal:</span> {project.goal}</p>}
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Context:</span> {project.website || project.description || "Not added yet"}
          </p>
        </div>
        {gaia && (
          <Button type="button" variant="outline" onClick={() => ask("What should we do next in this project? Suggest one step.")}>
            <MessageCircle className="size-4" aria-hidden="true" />Ask Gaia
          </Button>
        )}
      </header>

      <Tabs value={tab} onValueChange={(value) => router.replace(`?tab=${value}`, { scroll: false })}>
        <TabsList className="h-auto flex-wrap">
          {TABS.map((item) => <TabsTrigger key={item.value} value={item.value}>{item.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      {tab === "overview" && <MarketingHome />}
      {tab === "keywords" && <KeywordsPage />}
      {tab === "competitors" && <CompetitorsPage />}
      {tab === "audiences" && <AudiencesPage />}
      {tab === "leads" && <LeadsPage />}
      {tab === "outreach" && <OutreachPage />}
      {tab === "social" && <SocialPage />}
      {tab === "ads" && <AdsPage />}
      {tab === "tasks" && <SkippedTasks onStart={(title) => ask(`Do the "${title}" step now.`)} />}
    </div>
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
