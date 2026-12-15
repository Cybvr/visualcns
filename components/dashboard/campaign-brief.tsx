"use client"

import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { toast } from "sonner"

import { CampaignHome } from "@/components/dashboard/campaign-home"
import { Input } from "@/components/ui/input"
import type { CampaignCreative } from "@/lib/campaign-creatives"
import { renameProject, slugify, type Project } from "@/lib/projects"

/** The campaign's own page: its title, then its objective, money and the Overview, Execution, Audience and Results tabs. */
export function CampaignBrief({
  workspace,
  project,
  canEdit,
  onPatched,
}: {
  project: Project
  workspace?: ReactNode
  /** VisualCNS: edits the title. */
  canEdit: boolean
  onPatched?: (patch: Partial<Project>) => void
  /** Kept for callers; the mockup reads its own sample figures. */
  stats?: { label: string; value: ReactNode }[]
  content?: CampaignCreative[]
  adsView?: ReactNode
}) {
  const [title, setTitle] = useState(project.title)
  const [saving, setSaving] = useState(false)
  useEffect(() => setTitle(project.title), [project.title])
  const dirty = title.trim() !== project.title

  // No Save button: once the title settles, write it.
  useEffect(() => {
    if (!canEdit || saving || !dirty || !title.trim()) return
    const timer = window.setTimeout(() => { void save() }, 1200)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, canEdit])

  async function save(event?: FormEvent) {
    event?.preventDefault()
    if (!dirty || saving || !title.trim()) return
    setSaving(true)
    try {
      const nextTitle = title.trim()
      await renameProject(project.id, nextTitle)
      onPatched?.({ title: nextTitle, slug: slugify(nextTitle) })
    } catch (error) {
      console.error("Error saving campaign title:", error)
      toast.error("That didn't save.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={workspace ? "w-full space-y-5" : "max-w-2xl space-y-3"}>
      <form onSubmit={save}>
      {canEdit ? (
        <Input
          id={`campaign-title-${project.id}`}
          aria-label="Automation title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          className="product-title-field w-full"
        />
      ) : (
        <h2 className="truncate text-2xl font-semibold tracking-[-0.02em] text-foreground md:text-3xl">{project.title}</h2>
      )}
      </form>
      {workspace ?? <CampaignHome project={project} />}
    </div>
  )
}
