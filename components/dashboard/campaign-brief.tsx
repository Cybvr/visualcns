"use client"

import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { toast } from "sonner"

import { Stats } from "@/components/company/sections/section-stats"
import { CreatorBriefForm, useCreatorBriefDraft } from "@/components/dashboard/creator-brief"
import { TaskContent } from "@/components/dashboard/task-content"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { resolveOpenings } from "@/lib/campaign-brief"
import { renameProject, slugify, updateProject, type Project } from "@/lib/projects"

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** A saved write-up as plain text: paragraphs and line breaks come back as new lines. */
function aboutText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/**
 * About campaign: the title and its numbers, with the creator brief's settings
 * beside them on wide screens and below them on phones. The write-up is plain
 * text in the side panel.
 */
export function CampaignBrief({
  project,
  canEdit,
  onPatched,
  stats,
}: {
  project: Project
  /** The agency: edits everything. */
  canEdit: boolean
  onPatched?: (patch: Partial<Project>) => void
  /** The campaign's numbers, shown under its title. */
  stats?: { label: string; value: ReactNode }[]
}) {
  // Older write-ups are HTML; the plain-text field keeps their words and line breaks.
  const savedAbout = project.about?.trim() ? aboutText(project.about) : ""
  const [title, setTitle] = useState(project.title)
  const [about, setAbout] = useState(savedAbout)
  const [saving, setSaving] = useState(false)
  useEffect(() => setTitle(project.title), [project.title])
  useEffect(() => setAbout(savedAbout), [savedAbout])
  const brief = useCreatorBriefDraft(project)
  const savedOpenings = resolveOpenings(project.openings)
  const savedOpeningsKey = JSON.stringify(savedOpenings)
  const [openings, setOpenings] = useState(savedOpenings)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setOpenings(savedOpenings), [savedOpeningsKey])
  const openingsDirty = JSON.stringify(openings) !== savedOpeningsKey
  // An opening needs a role before it can be saved.
  const openingsReady = openings.every((opening) => opening.title.trim())
  const textDirty = title.trim() !== project.title || about !== savedAbout || openingsDirty
  const dirty = textDirty || brief.dirty

  // No Save button: once a change settles, write it. A pause of a moment keeps one
  // keystroke burst to a single write.
  const draftKey = JSON.stringify({ title, about, openings, brief: brief.draft })
  useEffect(() => {
    if (!canEdit || saving || !dirty || !title.trim() || !openingsReady) return
    const timer = window.setTimeout(() => { void save() }, 1200)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, canEdit])

  async function save(event?: FormEvent) {
    event?.preventDefault()
    if (!dirty || saving || !title.trim() || !openingsReady) return
    setSaving(true)
    try {
      const nextTitle = title.trim()
      if (nextTitle !== project.title) {
        await renameProject(project.id, nextTitle)
        onPatched?.({ title: nextTitle, slug: slugify(nextTitle) })
      }
      if (about !== savedAbout) {
        // The words are written by hand, so store them as simple paragraphs, never as markup.
        const nextAbout = about.trim() ? `<p>${escapeHtml(about.trim()).replace(/\r?\n/g, "<br />")}</p>` : ""
        await updateProject(project.id, { about: nextAbout })
        onPatched?.({ about: nextAbout })
      }
      if (openingsDirty) {
        const nextOpenings = openings.map((opening) => ({
          ...opening,
          title: opening.title.trim(),
          deliverables: opening.deliverables.trim(),
          // An emptied editor leaves "<p></p>", which would show as a blank block.
          details: opening.details.replace(/<[^>]+>|&nbsp;/g, "").trim() ? opening.details.trim() : "",
          questions: opening.questions.map((question) => question.trim()),
        }))
        await updateProject(project.id, { openings: nextOpenings })
        onPatched?.({ openings: nextOpenings })
      }
      if (brief.dirty) {
        const nextBrief = brief.toSave()
        await updateProject(project.id, { brief: nextBrief })
        onPatched?.({ brief: nextBrief })
      }
    } catch (error) {
      console.error("Error saving about:", error)
      toast.error("That didn't save.")
    } finally {
      setSaving(false)
    }
  }

  return (
    // grid-cols-1 and min-w-0 keep the panel inside a phone's width.
    <form onSubmit={save} className="grid grid-cols-1 gap-x-8 pt-4 lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-start">
      <div className="min-w-0">
        {canEdit && (
          <Input id={`campaign-title-${project.id}`} aria-label="Campaign title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} className="product-title-field campaign-title-field w-full" />
        )}
        {stats && stats.length > 0 && <Stats items={stats} className="mb-6 mt-4" />}
        {!canEdit && (project.about?.trim() ? (
          <TaskContent value={project.about} className="text-[15px] text-foreground" />
        ) : (
          <p className="text-[15px] text-muted-foreground">Not written yet.</p>
        ))}
      </div>
      {/* Settings: a side panel on wide screens, more sections below on phones. */}
      <aside aria-label="Campaign settings" className="min-w-0 lg:sticky lg:top-4">
        <CreatorBriefForm project={project} canEdit={canEdit} value={brief.draft} onChange={brief.set} />
        {canEdit && (
          <div className="mt-4 space-y-2">
            <Label htmlFor={`campaign-about-${project.id}`}>About</Label>
            <Textarea
              id={`campaign-about-${project.id}`}
              value={about}
              onChange={(event) => setAbout(event.target.value)}
              placeholder={ABOUT_PLACEHOLDER}
              className="campaign-about-field"
            />
          </div>
        )}
      </aside>
    </form>
  )
}

/** Shown in the empty write-up, so whoever fills it in knows what to cover. */
const ABOUT_PLACEHOLDER = "What it is, when and where, who it's for, and why it matters."
