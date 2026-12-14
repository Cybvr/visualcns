"use client"

import { useEffect, useState } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { resolveBrief, type CampaignBrief } from "@/lib/campaign-brief"
import type { Project } from "@/lib/projects"

type Patch = (patch: Partial<CampaignBrief>) => void

/** The campaign's brief being edited. The About campaign tab saves it as it changes. */
export function useCampaignBriefDraft(project: Project) {
  const saved = resolveBrief(project.brief)
  const [draft, setDraft] = useState<CampaignBrief>(saved)
  const savedKey = JSON.stringify(saved)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setDraft(saved), [savedKey])

  const changed = JSON.stringify(draft) !== savedKey
  return {
    saved,
    draft,
    set: ((patch) => setDraft((current) => ({ ...current, ...patch }))) as Patch,
    /** Edited, or never saved (a new campaign still showing the blanks). */
    dirty: changed || !project.brief,
    changed,
    reset: () => setDraft(saved),
    /** What to store on the project. */
    toSave: (): CampaignBrief => ({ ...draft }),
  }
}

const PLATFORM_HOSTS: Record<string, string[]> = {
  instagram: ["instagram.com"],
  facebook: ["facebook.com", "fb.com"],
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
}

const PROFILE_URLS: Record<string, (username: string) => string> = {
  instagram: (username) => `https://www.instagram.com/${username}`,
  facebook: (username) => `https://www.facebook.com/${username}`,
  tiktok: (username) => `https://www.tiktok.com/@${username}`,
  youtube: (username) => `https://www.youtube.com/@${username}`,
}

/** The brand's account on a platform: a connected account first, then a saved link. */
export function brandAccount(platform: string, brand?: CampaignBrand) {
  const connected = brand?.accounts?.find((account) => account.platform.toLowerCase() === platform && account.username)
  if (connected) {
    const username = connected.username.replace(/^@/, "")
    return { url: PROFILE_URLS[platform]?.(username) ?? "", handle: `@${username}` }
  }
  for (const link of brand?.links ?? []) {
    try {
      const url = new URL(/^https?:\/\//i.test(link.url) ? link.url : `https://${link.url}`)
      const host = url.hostname.replace(/^www\./, "")
      if (!PLATFORM_HOSTS[platform]?.some((domain) => host === domain || host.endsWith(`.${domain}`))) continue
      const name = url.pathname.split("/").filter(Boolean)[0]
      return { url: url.toString(), handle: name ? `@${name.replace(/^@/, "")}` : "" }
    } catch {
      continue
    }
  }
  return null
}

export function websiteHref(website: string) {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`
}

export type CampaignBrand = {
  /** Connected in the client's settings. */
  accounts?: { platform: string; username: string }[]
  links?: { url: string }[]
  website?: string
}

export function Pick({ label, value, options, onChange, inline = false }: {
  label: string
  value: string
  options: readonly string[] | readonly { value: string; label: string }[]
  onChange: (value: string) => void
  /** Label on the left, the control on the right: a settings row rather than a stacked field. */
  inline?: boolean
}) {
  const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option))
  return (
    <div className={inline ? "flex items-center justify-between gap-3" : "space-y-2"}>
      <Label className={inline ? "shrink-0" : undefined}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className={inline ? "min-w-0" : undefined}><SelectValue /></SelectTrigger>
        <SelectContent>{items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  )
}

export function DateField({ label, value, onChange, inline = false }: { label: string; value: string; onChange: (value: string) => void; inline?: boolean }) {
  return (
    <div className={inline ? "flex items-center justify-between gap-3" : "space-y-2"}>
      <Label className={inline ? "shrink-0" : undefined}>{label}</Label>
      <Input type="date" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} className={inline ? "w-36 shrink-0" : undefined} />
    </div>
  )
}
