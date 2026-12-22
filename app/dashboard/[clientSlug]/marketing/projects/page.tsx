"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useProjects } from "@/components/company/sections/use-projects"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { type ProjectListItem } from "@/lib/marketing-projects"

/** Projects: one goal each, started from a website or a description. */
export default function ProjectsPage() {
  const { projects, error, save } = useProjects()
  const [creating, setCreating] = useState(false)

  if (error && !projects) return <p role="alert" className="mt-6 text-sm text-destructive">{error}</p>
  if (!projects) return <div className="mt-6 h-60 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />

  const suggested = projects.filter((project) => project.status === "suggested")
  const own = projects.filter((project) => project.status !== "suggested")

  return (
    <div className="mt-6 space-y-8">
      {creating ? <NewProject save={save} onCancel={() => setCreating(false)} /> : (
        <div className="flex justify-end">
          <Button type="button" onClick={() => setCreating(true)}>New project</Button>
        </div>
      )}

      {suggested.length > 0 && (
        <section aria-labelledby="suggested-heading" className="space-y-3">
          <h2 id="suggested-heading" className="text-sm font-semibold">Suggested by Gaia</h2>
          {suggested.map((project) => <Suggested key={project.id} project={project} save={save} />)}
        </section>
      )}

      <section aria-labelledby="projects-heading" className="space-y-3">
        <h2 id="projects-heading" className="text-sm font-semibold">Your projects</h2>
        {own.length === 0 ? <p className="text-sm text-muted-foreground">No projects yet.</p> : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {own.map((project) => <ProjectRow key={project.id} project={project} />)}
          </ul>
        )}
      </section>
    </div>
  )
}

type Save = ReturnType<typeof useProjects>["save"]

function ProjectRow({ project }: { project: ProjectListItem }) {
  const { sectionHref } = useCompanyPage()
  const href = `${sectionHref("marketing-projects")}/${encodeURIComponent(project.id)}`
  return (
    <li>
      <Link href={href} className="group flex items-center justify-between gap-4 rounded-xl p-4 hover:bg-muted/50">
        <span className="min-w-0 font-medium [overflow-wrap:anywhere] group-hover:underline">{project.title}</span>
        <time dateTime={project.createdAt} className="shrink-0 text-sm text-muted-foreground">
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
      if (status === "active") toast.success(`"${project.title}" is now a project.`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't save that.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{project.title}</p>
        {(project.reason || project.goal) && <p className="text-sm text-muted-foreground">{project.reason || project.goal}</p>}
      </div>
      <Button type="button" size="sm" disabled={busy} onClick={() => void decide("active")}>Accept</Button>
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void decide("dismissed")}>Dismiss</Button>
    </div>
  )
}

function NewProject({ save, onCancel }: { save: Save; onCancel: () => void }) {
  const { sectionHref } = useCompanyPage()
  const router = useRouter()
  const gaia = useOptionalAgent()
  const [title, setTitle] = useState("")
  const [goal, setGoal] = useState("")
  const [source, setSource] = useState("")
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
      gaia?.startChat(`Start this project. Suggest the first step.\n\nProject: ${project.title} (marketing project ${project.id})`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't create the project.")
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-border p-4">
      <h2 className="text-sm font-semibold">New project</h2>
      <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Name, e.g. Launch the sunscreen" aria-label="Project name" maxLength={120} required />
      <Input value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="Goal, e.g. first 50 online orders" aria-label="Goal" maxLength={600} />
      <Textarea value={source} onChange={(event) => setSource(event.target.value)} placeholder="Your website, or a few words about your brand or product" aria-label="Website or description" rows={3} maxLength={2000} required />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Create</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
