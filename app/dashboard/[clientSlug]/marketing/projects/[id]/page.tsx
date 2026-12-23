"use client"

import { useRef, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Download, ExternalLink, Play, Trash2, X } from "lucide-react"

import { ProjectActions } from "@/components/company/project-actions"
import { PageActions } from "@/components/company/page-actions"
import AdsPage from "@/app/dashboard/[clientSlug]/marketing/ads/page"
import CompetitorsPage from "@/app/dashboard/[clientSlug]/marketing/competitors/page"
import LeadsPage from "@/app/dashboard/[clientSlug]/marketing/leads/page"
import OutreachPage from "@/app/dashboard/[clientSlug]/marketing/outreach/page"
import SocialPage from "@/app/dashboard/[clientSlug]/marketing/social/page"
import { useOptionalAgent } from "@/components/agent/agent-context"
import { useCompanyPage } from "@/components/company/company-page-context"
import { FlowProjectContext, keywordsOf, useFlow } from "@/components/company/sections/marketing-flow"
import { useProjects } from "@/components/company/sections/use-projects"
import { useRecordTitle } from "@/components/dashboard/page-title-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FLOW_STEPS } from "@/lib/marketing-flow"
import { PROJECT_PRIORITIES, PROJECT_STATUSES, type MarketingProject } from "@/lib/marketing-projects"

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "competitors", label: "Competitors" },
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
  const { flow } = useFlow()
  const router = useRouter()
  const params = useSearchParams()
  const tabs = TABS
  const tab: Tab = tabs.find((item) => item.value === params.get("tab"))?.value ?? tabs[0].value
  const ask = (text: string) => {
    gaia?.startChat(`${text}\n\nProject: ${project.title} (marketing project ${project.id})`)
  }
  const exportProject = () => {
    const slug = (project.title || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project"
    const url = URL.createObjectURL(new Blob([JSON.stringify({ project, flow }, null, 2)], { type: "application/json" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `${slug}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const change = (field: "status" | "priority") => (value: string) => {
    void save({ action: "update", id: project.id, [field]: value }).catch((caught) => toast.error(caught instanceof Error ? caught.message : "Couldn't save that."))
  }

  const websiteHref = project.website ? (/^https?:\/\//.test(project.website) ? project.website : `https://${project.website}`) : ""
  // One text size for every label, value, field and button here. The phone-sized body text made some parts bigger than others.
  const details = (
    <div className="w-full max-w-lg space-y-6 text-sm leading-6 text-foreground [overflow-wrap:anywhere]">
      <div className="divide-y divide-border">
        <DetailRow label="Name">
          <AutoSaveText key={project.title} label="Name" value={project.title} placeholder="Add a name" onSave={async (title) => { if (!title) throw new Error("Give the project a name."); await save({ action: "update", id: project.id, title }) }} />
        </DetailRow>
        <DetailRow label="Goal">
          <AutoSaveText key={project.goal} label="Goal" value={project.goal} placeholder="Add a goal" onSave={async (goal) => { await save({ action: "update", id: project.id, goal }) }} />
        </DetailRow>
        <DetailRow label="Website">
          <AutoSaveText key={project.website} label="Website" value={project.website || ""} placeholder="Add a website" onSave={async (website) => { await save({ action: "update", id: project.id, website }) }} />
          {websiteHref && (
            <a href={websiteHref} target="_blank" rel="noreferrer" aria-label="Open website" title="Open website" className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          )}
        </DetailRow>
        <DetailRow label="Status">
          <Select value={project.status} onValueChange={change("status")}>
            <SelectTrigger size="sm" className="w-36" aria-label="Status"><SelectValue /></SelectTrigger>
            <SelectContent>{PROJECT_STATUSES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
          </Select>
        </DetailRow>
        <DetailRow label="Priority">
          <Select value={project.priority} onValueChange={change("priority")}>
            <SelectTrigger size="sm" className="w-36" aria-label="Priority"><SelectValue /></SelectTrigger>
            <SelectContent>{PROJECT_PRIORITIES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
          </Select>
        </DetailRow>
      </div>
      <KeywordsPanel />
      <AudiencesPanel />
      <SkippedTasks project={project} save={save} onStart={(title) => ask(`Do the "${title}" step now.`)} />
    </div>
  )

  return (
    <div className="mt-6">
      <PageActions>
        <ProjectActions project={project} save={save} shareButton exportAction={<Button variant="ghost" size="sm" onClick={exportProject}><Download className="size-4" aria-hidden="true" />Export</Button>} />
      </PageActions>
      <div>
        <div className="min-w-0 space-y-6">
          <Tabs value={tab} onValueChange={(value) => router.replace(`?tab=${value}`, { scroll: false })}>
            {/* One row that scrolls sideways on a phone, rather than wrapping into a pile. */}
            <TabsList variant="line" className="flex h-auto! w-full justify-start gap-5 overflow-x-auto p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {tabs.map((item) => <TabsTrigger key={item.value} value={item.value} className="h-auto shrink-0 flex-none px-0 pb-2 group-data-[orientation=horizontal]/tabs:after:bottom-0">{item.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>

          {tab === "overview" && details}
          {tab === "competitors" && <CompetitorsPage />}
          {tab === "leads" && <LeadsPage />}
          {tab === "outreach" && <OutreachPage />}
          {tab === "social" && <SocialPage />}
          {tab === "ads" && <AdsPage />}
        </div>
      </div>
    </div>
  )
}

/** One detail on one line: its name, then its value. */
function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <span className="w-20 shrink-0 py-1 text-sm leading-6 text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-1 items-start gap-1">{children}</div>
    </div>
  )
}

/** Text you click and type over. It saves when you leave it or press Enter; Escape puts it back. */
function AutoSaveText({ label, value, placeholder, onSave }: { label: string; value: string; placeholder: string; onSave: (value: string) => Promise<void> }) {
  const [draft, setDraft] = useState(value)
  const [busy, setBusy] = useState(false)
  const cancelled = useRef(false)

  async function commit() {
    const next = draft.trim()
    if (cancelled.current || next === value) {
      cancelled.current = false
      setDraft(value)
      return
    }
    setBusy(true)
    try {
      await onSave(next)
    } catch (caught) {
      // The words stay, so nothing typed is lost.
      toast.error(caught instanceof Error ? caught.message : "Couldn't save that.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <textarea
      rows={1}
      value={draft}
      readOnly={busy}
      aria-label={label}
      aria-busy={busy}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return
        event.preventDefault()
        cancelled.current = event.key === "Escape"
        event.currentTarget.blur()
      }}
      className="field-sizing-content min-w-0 flex-1 resize-none rounded-md bg-transparent px-2 py-1 text-sm leading-6 text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:bg-muted/50 focus:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
    />
  )
}

function InlineTextEditor({ open, onOpenChange, title, label, value, onSave, onDelete }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  label: string
  value: string
  onSave: (value: string) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [draft, setDraft] = useState(value)
  const [busy, setBusy] = useState(false)


  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await onSave(draft.trim())
      toast.success("Saved")
      onOpenChange(false)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't save that.")
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!onDelete || busy) return
    setBusy(true)
    try {
      await onDelete()
      onOpenChange(false)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't remove that.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section hidden={!open} className="space-y-3">
      <div className="space-y-3">
        <header>
          <h3 className="text-sm font-medium">{title}</h3>
        </header>
        <form onSubmit={submit} className="space-y-4">
          <Input
            value={draft}
            disabled={busy}
            aria-label={label}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {onDelete && (
                <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={busy} onClick={() => void remove()}>
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Remove
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>Save</Button>
            </div>
          </div>
        </form>
      </div>
    </section>
  )
}

function KeywordsPanel() {
  const { flow, act } = useFlow()
  const open = true
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  if (!flow) return null
  const words = keywordsOf(flow)
  const save = (next: string[]) => act({ action: "keywords", keywords: next })

  async function addKeywords(event: FormEvent) {
    event.preventDefault()
    const items = draft.split(",").map((item) => item.trim()).filter(Boolean)
    if (!items.length || busy) return
    setBusy(true)
    try {
      await save([...words, ...items])
      setDraft("")
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't add that.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="space-y-3">
        <div className="space-y-3">
          <header>
            <h3 className="text-sm font-medium">Keywords</h3>
            <p className="text-sm text-muted-foreground">Add comma-separated keywords or remove existing ones.</p>
          </header>
          <form onSubmit={addKeywords} className="flex gap-2">
            <Input
              value={draft}
              disabled={busy}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add keyword"
              aria-label="Add keyword"
            />
            <Button type="submit" disabled={busy || !draft.trim()}>Add</Button>
          </form>
          {words.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {words.map((word) => (
                <li key={word} className="flex items-center gap-1 rounded-md bg-muted py-1 pl-2.5 pr-1 text-sm">
                  {word}
                  <button
                    type="button"
                    disabled={busy}
                    className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                    aria-label={`Remove ${word}`}
                    onClick={() => void save(words.filter((item) => item !== word))}
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No keywords yet.</p>
          )}
        </div>
      </section>
    </>
  )
}

function AudiencesPanel() {
  const { flow, act, api, set } = useFlow()
  const open = true
  const [draft, setDraft] = useState("")
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  if (!flow) return null
  const audiences = flow.audiences ?? []

  async function addAudience(event: FormEvent) {
    event.preventDefault()
    const names = draft.split(",").map((item) => item.trim()).filter(Boolean)
    if (!names.length || busy) return
    setBusy(true)
    try {
      for (const name of names) set((await api({ action: "add", step: "audiences", name })).flow)
      setDraft("")
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't add that.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="space-y-3">
        <div className="space-y-3">
          <header>
            <h3 className="text-sm font-medium">Audiences</h3>
            <p className="text-sm text-muted-foreground">Add target audiences or click one to rename or remove it.</p>
          </header>
          <form onSubmit={addAudience} className="flex gap-2">
            <Input
              value={draft}
              disabled={busy}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="e.g. SaaS founders, local cafes"
              aria-label="Add audience"
            />
            <Button type="submit" disabled={busy || !draft.trim()}>Add</Button>
          </form>
          {audiences.length > 0 ? (
            <ul className="divide-y divide-border">
              {audiences.map((audience) => (
                <li key={audience.id} className="flex items-center justify-between gap-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => setEditing({ id: audience.id, name: audience.name })}
                    className="min-w-0 flex-1 truncate text-left text-sm hover:underline"
                  >
                    {audience.name}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="shrink-0 rounded p-1 text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${audience.name}`}
                    onClick={() => {
                      if (window.confirm(`Remove "${audience.name}"? Its leads, emails and ads go too.`)) {
                        void act({ action: "remove", step: "audiences", id: audience.id })
                      }
                    }}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No audiences yet.</p>
          )}
        </div>
      </section>
      <InlineTextEditor
        key={editing?.id ?? "none"}
        open={editing !== null}
        onOpenChange={(next) => { if (!next) setEditing(null) }}
        title="Rename audience"
        label="Audience"
        value={editing?.name ?? ""}
        onSave={async (name) => {
          if (!editing || !name) return
          set((await api({ action: "audience", id: editing.id, name })).flow)
        }}
      />
    </>
  )
}

/** Ideas the company skipped. Each can be started again with one click. */
function SkippedTasks({ onStart, project, save }: { onStart: (title: string) => void; project: MarketingProject; save: ReturnType<typeof useProjects>["save"] }) {
  const open = true
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<{ id: string; title: string; done: boolean } | null>(null)
  const { flow } = useFlow()
  if (!flow) return <div className="h-9 w-full animate-pulse rounded-md bg-muted/50" aria-busy="true" />
  const skipped = FLOW_STEPS.filter((step) => flow.skipped?.includes(step.key))
  const notYet = FLOW_STEPS.filter((step) => !flow[step.key])
  const defaults = [...skipped, ...notYet].map((step) => ({ id: `step-${step.key}`, title: step.title, done: false }))
  const savedIds = new Set(project.tasks?.map((task) => task.id))
  const rows = [...defaults.filter((task) => !savedIds.has(task.id)), ...(project.tasks ?? [])].filter((task) => !("removed" in task && task.removed))

  async function update(body: Record<string, unknown>) {
    setBusy(true)
    try { await save({ action: "task", id: project.id, ...body }) }
    catch (caught) { toast.error(caught instanceof Error ? caught.message : "Couldn't save the task.") }
    finally { setBusy(false) }
  }

  async function addTask(event: FormEvent) {
    event.preventDefault()
    const titles = draft.split(",").map((item) => item.trim()).filter(Boolean)
    if (!titles.length || busy) return
    setBusy(true)
    try {
      for (const title of titles) await save({ action: "task", id: project.id, operation: "add", title })
      setDraft("")
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't add that.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="space-y-3">
        <div className="space-y-3">
          <header>
            <h3 className="text-sm font-medium">Tasks</h3>
            <p className="text-sm text-muted-foreground">Add, check off, edit, or run project tasks.</p>
          </header>
          <form onSubmit={addTask} className="flex gap-2">
            <Input
              value={draft}
              disabled={busy}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add task"
              aria-label="Add task"
            />
            <Button type="submit" disabled={busy || !draft.trim()}>Add</Button>
          </form>
          {rows.length > 0 ? (
            <ul className="max-h-72 divide-y divide-border overflow-y-auto">
              {rows.map((step) => (
                <li key={step.id} className="flex items-center gap-2 py-2">
                  <input
                    type="checkbox"
                    checked={step.done}
                    disabled={busy}
                    aria-label={`Mark ${step.title} ${step.done ? "incomplete" : "complete"}`}
                    className="size-4 shrink-0 accent-primary"
                    onChange={(event) => void update({ operation: "update", taskId: step.id, title: step.title, done: event.target.checked })}
                  />
                  <button
                    type="button"
                    onClick={() => setEditing({ id: step.id, title: step.title, done: step.done })}
                    className={`min-w-0 flex-1 truncate text-left text-sm hover:underline ${step.done ? "line-through text-muted-foreground" : "text-foreground"}`}
                  >
                    {step.title}
                  </button>
                  {!step.done && (
                    <Button type="button" size="sm" variant="ghost" className="h-7 shrink-0 px-2" onClick={() => { onStart(step.title) }}>
                      <Play className="size-3" aria-hidden="true" />Do it
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No tasks yet.</p>
          )}
        </div>
      </section>
      <InlineTextEditor
        key={editing?.id ?? "none"}
        open={editing !== null}
        onOpenChange={(next) => { if (!next) setEditing(null) }}
        title="Edit task"
        label="Task"
        value={editing?.title ?? ""}
        onSave={async (title) => {
          if (!editing || !title) return
          await save({ action: "task", id: project.id, operation: "update", taskId: editing.id, title })
        }}
        onDelete={async () => {
          if (!editing) return
          await save({ action: "task", id: project.id, operation: "remove", taskId: editing.id, title: editing.title })
        }}
      />
    </>
  )
}
