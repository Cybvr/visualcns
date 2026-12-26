"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { ImagePlus, Info, Loader2, Maximize2, Plus, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MediaLightbox } from "@/components/ui/media-lightbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { CLIENT_FILE_MAX_BYTES, uploadFileToStorage } from "@/lib/documents"
import { mediaKindForUrl } from "@/lib/media"
import { platformInfo, platformLabel } from "@/lib/social"
import { cn } from "@/lib/utils"

/** A social post or ad as the editor holds it: what it says, and the picture beside it. */
export type SocialDraft = {
  text: string
  /** Ads only: the line above the button. */
  headline?: string
  /** Ads only: the button's words. */
  cta?: string
  /** Ads only: the audience it aims at. */
  audienceId?: string
  image?: string
}

export type SocialEditorBrand = { name: string; logoUrl?: string }

type SocialPostEditorProps = {
  kind?: "post" | "ad"
  value: SocialDraft
  onChange: (value: SocialDraft) => void
  brand: SocialEditorBrand
  /** Which platform's shape the preview shows. */
  platform?: string
  /** Ads only: the audiences the ad can aim at. */
  audiences?: { id: string; name: string }[]
  /** The row's own actions (delete, move to drafts), shown bottom left. */
  mediaTools?: ReactNode
  footerStart?: ReactNode
  /** The date-and-time field's value, when the surface should offer one. */
  scheduledAt?: string
  onScheduledAtChange?: (value: string) => void
  onSave: () => void | Promise<void>
  saving?: boolean
  saveLabel?: string
}

/**
 * Writing a post or an ad: the words and picture on one side, how it reads on
 * the platform on the other. Pure inputs and outputs, so a dialog, a page or a
 * marketing step can each wrap it in their own chrome.
 */
export function SocialPostEditor({
  kind = "post",
  value,
  onChange,
  brand,
  platform = "linkedin",
  audiences = [],
  mediaTools,
  footerStart,
  scheduledAt,
  onScheduledAtChange,
  onSave,
  saving = false,
  saveLabel,
}: SocialPostEditorProps) {
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [lightbox, setLightbox] = useState(false)
  const limit = platformInfo(platform)?.limit ?? Infinity
  const over = Number.isFinite(limit) && value.text.length > limit
  const ready = value.text.trim().length > 0 && !over
  const label = platformLabel(platform)

  const latest = useRef(value)
  latest.current = value
  const ad = kind === "ad"
  async function upload(file: File | undefined) {
    if (!file || uploading || saving) return
    if (!file.type.startsWith("image/") && !(ad && file.type.startsWith("video/") && mediaKindForUrl(file.name) === "video")) return toast.error(ad ? "Choose an image or a video such as MP4 or WebM." : "Choose an image.")
    if (file.size > CLIENT_FILE_MAX_BYTES) return toast.error("Choose a file up to 20 MB.")
    setUploading(true)
    try {
      const image = await uploadFileToStorage(file)
      onChange({ ...latest.current, image })
    } catch {
      toast.error("Couldn't upload that file.")
    } finally {
      setUploading(false)
      if (input.current) input.current.value = ""
    }
  }

  async function save() {
    if (!ready || saving) return
    await onSave()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Phones: one column that scrolls as a whole, the words above the preview; wide screens: two panes that scroll apart. */}
      <div className="flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto lg:flex-row">
        {/* What it says. */}
        <div className="min-w-0 shrink-0 space-y-5 p-5 sm:p-6 lg:min-h-0 lg:flex-1 lg:shrink lg:overflow-y-auto">
          <Textarea
            value={value.text}
            onChange={(event) => onChange({ ...value, text: event.target.value })}
            rows={8}
            aria-label={kind === "ad" ? "Ad text" : "Post text"}
            placeholder={kind === "ad" ? "What should the ad say?" : "What do you want to say?"}
            className="min-h-48 resize-none border-0 p-0 shadow-none focus-visible:ring-0"
          />

          {kind === "ad" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="social-ad-headline" className="surface-caption text-muted-foreground">Headline</Label>
                <Input
                  id="social-ad-headline"
                  value={value.headline ?? ""}
                  onChange={(event) => onChange({ ...value, headline: event.target.value })}
                  placeholder="Keep every location's marketing in sync"
                  maxLength={80}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="social-ad-cta" className="surface-caption text-muted-foreground">Button text</Label>
                <Input
                  id="social-ad-cta"
                  value={value.cta ?? ""}
                  onChange={(event) => onChange({ ...value, cta: event.target.value })}
                  placeholder="Learn more"
                  maxLength={20}
                />
              </div>
              {audiences.length > 0 && (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="social-ad-audience" className="surface-caption text-muted-foreground">Audience</Label>
                  <Select value={value.audienceId ?? "none"} onValueChange={(audienceId) => onChange({ ...value, audienceId: audienceId === "none" ? "" : audienceId })}>
                    <SelectTrigger id="social-ad-audience" className="w-full">
                      <SelectValue placeholder="Everyone" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Everyone</SelectItem>
                      {audiences.map((audience) => (
                        <SelectItem key={audience.id} value={audience.id}>{audience.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {ad && <p className="surface-caption text-muted-foreground">Media</p>}
          <div
            className="flex flex-wrap items-start gap-3"
            onDragOver={event => event.preventDefault()}
            onDrop={event => { event.preventDefault(); void upload(event.dataTransfer.files[0]) }}
          >
            {value.image && (
              <div className="relative">
                <div className="aspect-square w-40 overflow-hidden rounded-lg border border-border bg-muted">
                  {mediaKindForUrl(value.image) === "video" ? (
                    <video src={value.image} controls playsInline className="size-full object-cover" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={value.image} alt="" className="size-full object-cover" />
                  )}
                </div>
                <button
                  type="button"
                  aria-label="View full size"
                  title="View full size"
                  onClick={() => setLightbox(true)}
                  className="absolute bottom-2 left-2 grid size-7 place-items-center rounded-full bg-black/55 text-white outline-none transition-colors hover:bg-black/70 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Maximize2 className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Remove media"
                  title="Remove media"
                  onClick={() => onChange({ ...value, image: undefined })}
                  className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-foreground text-background"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <button
              type="button"
              disabled={uploading || saving}
              onClick={() => input.current?.click()}
              className="flex aspect-square w-40 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/30 px-2 text-center text-muted-foreground transition-colors hover:bg-muted/50"
            >
              {uploading ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-5" aria-hidden="true" />}
              <span className="surface-caption">{uploading ? "Uploading" : ad ? "Upload image or video" : "Select an image"}</span>
            </button>
          </div>
          <input ref={input} type="file" accept={ad ? "image/*,video/*" : "image/*"} className="hidden" onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = "" }} />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex min-w-0 items-center gap-1">
              {ad ? (uploading ? null : mediaTools) : <Button type="button" variant="ghost" size="icon" disabled={uploading || saving} onClick={() => input.current?.click()} aria-label="Add a file" title="Add a file">
                <Plus className="size-4" aria-hidden="true" />
              </Button>}
            </div>
            <p className={cn("surface-caption tabular-nums", over ? "text-destructive" : "text-muted-foreground")}>
              {value.text.length.toLocaleString()}{Number.isFinite(limit) ? ` / ${limit.toLocaleString()}` : ""}
            </p>
          </div>
        </div>

        {/* How it reads there. */}
        <aside aria-label={`${label} preview`} className="w-full shrink-0 border-t border-border bg-muted/40 p-5 sm:p-6 lg:min-h-0 lg:w-[38%] lg:overflow-y-auto lg:border-l lg:border-t-0">
          <p className="flex items-center gap-2 text-foreground">
            Preview
            <Info className="size-4 text-muted-foreground" aria-hidden="true" />
          </p>
          <div className="mt-4 overflow-hidden rounded-xl border border-border bg-background shadow-sm">
            <div className="flex items-center gap-3 p-4">
              <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-foreground">
                {brand.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={brand.logoUrl} alt="" className="size-full object-cover" />
                ) : (
                  initialsFor(brand.name)
                )}
              </span>
              <div className="min-w-0">
                <p className="truncate text-foreground">{brand.name || "Your brand"}</p>
                <p className="surface-caption text-muted-foreground">{kind === "ad" ? "Promoted · now" : "now · Public"}</p>
              </div>
            </div>
            <p className={cn("whitespace-pre-line px-4 pb-4 text-foreground", !value.text.trim() && "text-muted-foreground")}>
              {value.text.trim() || (kind === "ad" ? "Your ad text preview" : "Your post preview")}
            </p>
            {value.image && (mediaKindForUrl(value.image) === "video" ? (
              <video src={value.image} controls playsInline className="aspect-square w-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={value.image} alt="" className="aspect-square w-full object-cover" />
            ))}
            {kind === "ad" && (
              <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/60 px-4 py-3">
                <p className={cn("min-w-0 truncate", value.headline ? "text-foreground" : "text-muted-foreground")}>{value.headline || "Headline"}</p>
                <span className="shrink-0 rounded-full border border-border px-3 py-1 surface-caption">{value.cta || "Learn more"}</span>
              </div>
            )}
          </div>
          {over && <p className="mt-2 surface-caption text-destructive">{(value.text.length - limit).toLocaleString()} characters too long for {label}.</p>}
        </aside>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border bg-background px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">{footerStart}</div>
        <div className="flex flex-wrap items-center gap-2">
          {onScheduledAtChange && (
            <>
              <Label htmlFor="social-scheduled-at" className="sr-only">Date and time</Label>
              <Input
                id="social-scheduled-at"
                type="datetime-local"
                value={scheduledAt ?? ""}
                onChange={(event) => onScheduledAtChange(event.target.value)}
                className="h-9 w-auto"
              />
            </>
          )}
          <Button type="button" onClick={() => void save()} disabled={!ready || saving || uploading}>
            {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {saveLabel ?? "Save"}
          </Button>
        </div>
      </div>

      {/* The picture at full size, from the corner of its square. */}
      <MediaLightbox
        items={value.image ? [{ id: "draft-media", title: ad ? "Ad media" : "Post image", url: value.image, type: mediaKindForUrl(value.image) }] : []}
        activeId={lightbox && value.image ? "draft-media" : null}
        onChange={(id) => setLightbox(Boolean(id))}
      />
    </div>
  )
}

/**
 * The editor in a window of its own: the Edit Post dialog, and the same for an
 * ad, a campaign post or anything else that keeps a social draft.
 */
export function SocialPostDialog({
  open,
  onOpenChange,
  title = "Edit Post",
  kind = "post",
  initial,
  brand,
  platform,
  audiences,
  mediaTools,
  footerStart,
  scheduledAt,
  onScheduledAtChange,
  saveLabel,
  onSave,
  onDelete,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  kind?: "post" | "ad"
  initial: SocialDraft
  brand: SocialEditorBrand
  platform?: string
  audiences?: { id: string; name: string }[]
  mediaTools?: (selected: string | undefined, select: (url: string) => void, dirty: boolean, busy: boolean, setBusy: (busy: boolean) => void) => ReactNode
  footerStart?: ReactNode
  /** When it goes out, in the datetime-local shape. Passing a handler shows the picker. */
  scheduledAt?: string
  onScheduledAtChange?: (value: string) => void
  saveLabel?: string
  onSave: (draft: SocialDraft) => void | Promise<void>
  onDelete?: () => void
}) {
  const [draft, setDraft] = useState<SocialDraft>(initial)
  const [saving, setSaving] = useState(false)
  const [mediaBusy, setMediaBusy] = useState(false)
  const initialKey = JSON.stringify(initial)

  // Opening the window starts again from the draft it was given.
  useEffect(() => {
    if (open) {
      setDraft(JSON.parse(initialKey) as SocialDraft)
      setSaving(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKey])

  async function save() {
    setSaving(true)
    try {
      await onSave(draft)
      onOpenChange(false)
    } catch (error) {
      console.error("Error saving post:", error)
      toast.error("That didn't save.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <DialogHeader className="flex-row items-center justify-between space-y-0 border-b border-border px-5 py-4 pr-12">
          <DialogTitle>{title}</DialogTitle>
          {onDelete && (
            <Button type="button" variant="ghost" size="sm" className="mr-2 text-muted-foreground hover:text-destructive" onClick={onDelete}>
              Delete
            </Button>
          )}
        </DialogHeader>
        <DialogDescription className="sr-only">{title}</DialogDescription>
        <SocialPostEditor
          kind={kind}
          value={draft}
          onChange={setDraft}
          brand={brand}
          platform={platform}
          audiences={audiences}
          mediaTools={open && mediaTools?.(
            draft.image,
            image => setDraft(current => ({ ...current, image })),
            JSON.stringify({ ...draft, image: undefined }) !== JSON.stringify({ ...initial, image: undefined }),
            mediaBusy,
            setMediaBusy,
          )}
          footerStart={footerStart}
          scheduledAt={scheduledAt}
          onScheduledAtChange={onScheduledAtChange}
          onSave={save}
          saving={saving || mediaBusy}
          saveLabel={saveLabel}
        />
      </DialogContent>
    </Dialog>
  )
}

export function initialsFor(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "•"
}
