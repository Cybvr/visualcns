"use client"

import { useState } from "react"
import { Plus, X } from "lucide-react"
import { toast } from "sonner"

import type { CompanyLink } from "@/lib/organizations"
import { SettingsGroup, settingsInputClass } from "@/components/settings/settings-ui"

const addRowClass = "flex min-h-14 w-full items-center gap-3 px-4 text-left text-sm max-md:text-[17px] text-foreground outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-60"

/** The company's tags as chips in one card, with a field to add another. Each change saves at once. */
export function OrganisationTags({ tags = [], onSave }: { tags?: string[]; onSave?: (tags: string[]) => Promise<void> }) {
  const [draft, setDraft] = useState("")
  const [saving, setSaving] = useState(false)

  async function save(next: string[]) {
    if (!onSave) return
    setSaving(true)
    try {
      await onSave(next)
    } catch {
      toast.error("Couldn't save the tags.")
    } finally {
      setSaving(false)
    }
  }

  function add() {
    const next = draft.trim()
    setDraft("")
    if (next && !tags.includes(next)) void save([...tags, next])
  }

  return (
    <SettingsGroup title="Tags">
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2 border-b border-border px-4 py-3 last:border-b-0">
          {tags.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-sm max-md:text-[17px] text-foreground">
              {tag}
              {onSave && (
                <button type="button" disabled={saving} onClick={() => void save(tags.filter((item) => item !== tag))} aria-label={`Remove ${tag} tag`} className="text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {onSave ? (
        <div className="flex min-h-14 items-center gap-3 px-4">
          <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            aria-label="Add a tag"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return
              event.preventDefault()
              add()
            }}
            onBlur={add}
            placeholder="Add a tag"
            className={settingsInputClass}
          />
        </div>
      ) : tags.length === 0 && <p className="flex min-h-14 items-center px-4 text-sm max-md:text-[17px] text-muted-foreground">No tags</p>}
    </SettingsGroup>
  )
}

/** The company's links, one row each with the name on the left and the address on the right, and a row to add one. Each change saves at once. */
export function OrganisationLinks({ links = [], onSave }: { links?: CompanyLink[]; onSave?: (links: CompanyLink[]) => Promise<void> }) {
  const [adding, setAdding] = useState(false)
  const [label, setLabel] = useState("")
  const [url, setUrl] = useState("")
  const [saving, setSaving] = useState(false)

  async function save(next: CompanyLink[]) {
    if (!onSave) return false
    setSaving(true)
    try {
      await onSave(next)
      return true
    } catch {
      toast.error("Couldn't save the links.")
      return false
    } finally {
      setSaving(false)
    }
  }

  async function add() {
    if (!label.trim() || !url.trim()) return
    if (await save([...links, { id: `link-${Date.now()}`, label: label.trim(), url: url.trim() }])) {
      setLabel("")
      setUrl("")
      setAdding(false)
    }
  }

  const href = (value: string) => (/^https?:\/\//i.test(value) ? value : `https://${value}`)

  return (
    <SettingsGroup title="Links">
      {links.map((link) => (
        <div key={link.id} className="flex min-h-14 items-center gap-3 border-b border-border px-4 text-sm max-md:text-[17px] last:border-b-0">
          <span className="w-28 shrink-0 truncate text-muted-foreground">{link.label}</span>
          <a href={href(link.url)} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-foreground underline-offset-2 hover:underline">{link.url}</a>
          {onSave && (
            <button type="button" disabled={saving} onClick={() => void save(links.filter((item) => item.id !== link.id))} aria-label={`Remove ${link.label}`} className="shrink-0 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      ))}
      {onSave && adding && (
        <>
          <div className="flex min-h-14 items-center gap-3 border-b border-border px-4 text-sm max-md:text-[17px]">
            <span className="w-28 shrink-0 text-muted-foreground">Name</span>
            <input autoFocus value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Instagram" className={settingsInputClass} />
          </div>
          <div className="flex min-h-14 items-center gap-3 border-b border-border px-4 text-sm max-md:text-[17px]">
            <span className="w-28 shrink-0 text-muted-foreground">Address</span>
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                event.preventDefault()
                void add()
              }}
              placeholder="instagram.com/company"
              className={settingsInputClass}
            />
          </div>
          <div className="flex min-h-14 items-center justify-end gap-2 px-4">
            <button type="button" onClick={() => setAdding(false)} disabled={saving} className="h-9 rounded-full px-4 text-sm max-md:text-[17px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">Cancel</button>
            <button type="button" onClick={() => void add()} disabled={saving || !label.trim() || !url.trim()} className="h-9 rounded-full bg-muted px-4 text-sm max-md:text-[17px] text-foreground outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">Add</button>
          </div>
        </>
      )}
      {onSave && !adding && (
        <button type="button" onClick={() => setAdding(true)} className={addRowClass}>
          <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          Add link
        </button>
      )}
      {!onSave && links.length === 0 && <p className="flex min-h-14 items-center px-4 text-sm max-md:text-[17px] text-muted-foreground">No links</p>}
    </SettingsGroup>
  )
}
