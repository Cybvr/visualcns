"use client"

import { useEffect, useState, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { GalleryVerticalEnd, Loader2, Plus } from "lucide-react"
import { toast } from "sonner"

import { ProjectActions } from "@/components/company/project-actions"
import { useOptionalAgent } from "@/components/agent/agent-context"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useCompanyGaia } from "@/components/company/ngai-panel"
import { SectionTabs } from "@/components/company/section-tabs"
import { useProjects } from "@/components/company/sections/use-projects"
import { PageActions, PageActionsHeading } from "@/components/company/page-actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { CAMPAIGN_TEMPLATES, campaignPrompt } from "@/lib/campaign-templates"
import { type ProjectListItem } from "@/lib/marketing-projects"

const TABS = [{ value: "campaigns", label: "Campaigns" }, { value: "templates", label: "Templates" }] as const

/** Campaigns: one goal each, started from a website or a description. */
export default function ProjectsPage() {
  const { projects, error, reload, save } = useProjects()
  const { updateParams } = useCompanyPage()
  const tab = useSearchParams().get("tab") === "templates" ? "templates" : "campaigns"
  const [creating, setCreating] = useState(false)
  const gaia = useCompanyGaia()
  // A campaign Gaia made shows here once it replies.
  const gaiaBusy = Boolean(gaia?.sending)
  const loaded = Boolean(projects)
  useEffect(() => {
    if (loaded && !gaiaBusy) void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gaiaBusy])

  if (error && !projects) return <p role="alert" className="mt-6 text-destructive">{error}</p>
  if (!projects) return <div className="mt-6 h-60 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />

  const suggested = projects.filter((project) => project.status === "suggested")
  const own = projects.filter((project) => project.status !== "suggested")

  if (creating) return <div className="mt-6"><NewProject save={save} onCancel={() => setCreating(false)} /></div>

  return (
    <div className="@container mt-6 space-y-6">
      <PageActions heading={<PageActionsHeading title="Campaigns" />}>
        <Button type="button" data-primary onClick={() => setCreating(true)}><Plus aria-hidden="true" />New campaign</Button>
      </PageActions>
      <SectionTabs tabs={TABS} value={tab} onChange={(value) => updateParams({ tab: value === "templates" ? value : null }, true)} />

      {tab === "campaigns" && suggested.length > 0 && (
        <section aria-labelledby="suggested-heading" className="space-y-3">
          <h2 id="suggested-heading">Suggested by Gaia</h2>
          {suggested.map((project) => <Suggested key={project.id} project={project} save={save} />)}
        </section>
      )}

      {tab === "campaigns" && <section aria-label="Your campaigns">
        {own.length === 0 ? <p className="text-muted-foreground">No campaigns yet. Pick one from Templates to start.</p> : (
          <ul className="grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
            {own.map((project) => <ProjectRow key={project.id} project={project} save={save} />)}
          </ul>
        )}
      </section>}

      {tab === "templates" && (
        <section aria-label="Templates">
          <ul className="divide-y divide-border">
            {CAMPAIGN_TEMPLATES.map((item) => (
              <li key={item.key} className="flex items-center gap-3 px-2 py-2.5">
                <Image src={item.icon} alt="" width={32} height={32} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-foreground">{item.title}</span>
                  <span className="block truncate surface-caption" title={item.goal}>{item.goal}</span>
                </span>
                {gaia && <Button type="button" variant="outline" size="sm" disabled={gaia.sending} aria-label={`Start ${item.title}`} onClick={() => gaia.startChat(campaignPrompt(item))}>Start</Button>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

type Save = ReturnType<typeof useProjects>["save"]

function ProjectRow({ project, save }: { project: ProjectListItem; save: Save }) {
  const { sectionHref } = useCompanyPage()
  const href = `${sectionHref("marketing-projects")}/${encodeURIComponent(project.id)}`
  return (
    <li className="relative min-w-0">
      <div className="absolute right-2 top-2"><ProjectActions project={project} save={save} /></div>
      <Link href={href} className="group flex h-full min-h-28 flex-col items-start justify-between gap-4 rounded-xl border border-border p-4 pr-14 hover:bg-muted/50">
        <span className="flex min-w-0 items-center gap-2">
          <GalleryVerticalEnd className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere] group-hover:underline">{project.title}</span>
        </span>
        <time dateTime={project.createdAt} className="shrink-0 text-muted-foreground">
          {new Date(project.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
        </time>
      </Link>
    </li>
  )
}

function Suggested({ project, save }: { project: ProjectListItem; save: Save }) {
  const [busy, setBusy] = useState(false)
  async function decide(status: "active" | "dismissed") {
    setBusy(true)
    try {
      await save({ action: "update", id: project.id, status })
      if (status === "active") toast.success(`"${project.title}" is now a campaign.`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't save that.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4">
      <div className="min-w-0 flex-1">
        <p>{project.title}</p>
        {(project.reason || project.goal) && <p className="text-muted-foreground">{project.reason || project.goal}</p>}
      </div>
      <Button type="button" size="sm" disabled={busy} onClick={() => void decide("active")}>Accept</Button>
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void decide("dismissed")}>Dismiss</Button>
    </div>
  )
}

function NewProject({ save, onCancel }: { save: Save; onCancel: () => void }) {
  const { company, sectionHref } = useCompanyPage()
  const router = useRouter()
  const gaia = useOptionalAgent()
  const [title, setTitle] = useState("")
  const [goal, setGoal] = useState("")
  const [source, setSource] = useState(company.website ?? "")
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const value = source.trim()
    if (!title.trim() || !value || busy) return
    // One word with a dot in it is a website; anything else is a description.
    const website = /^\S+\.\S+$/.test(value) ? value : ""
    setBusy(true)
    try {
      const project = await save({ action: "create", title, goal, ...(website ? { website } : { description: value }) })
      router.push(`${sectionHref("marketing-projects")}/${encodeURIComponent(project.id)}`)
      gaia?.startChat(`Start this campaign. Suggest the first step.${project.goal ? `\n\nGoal: ${project.goal}` : ""}\n\nCampaign: ${project.title} (campaign ${project.id})`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't create the campaign.")
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-border p-4">
      <h2>New campaign</h2>
      <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Name, e.g. Launch the sunscreen" aria-label="Campaign name" maxLength={120} required />
      <Textarea value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="Goal, e.g. first 50 online orders" aria-label="Goal" rows={2} maxLength={600} />
      <Textarea value={source} onChange={(event) => setSource(event.target.value)} placeholder="Your website, or a few words about your brand or product" aria-label="Website or description" rows={3} maxLength={2000} required />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Create</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
