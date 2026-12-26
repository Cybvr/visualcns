"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Check, Copy, Download, Ellipsis, FolderInput, Globe2, ImageIcon, Link2, Loader2, LockKeyhole, Mail, MessageCircle, MessageSquare, Share, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { useProjects } from "@/components/company/sections/use-projects"
import type { ItemSection } from "@/components/company/use-open-item"
import { useItemActionDialogs } from "@/components/dashboard/item-menu"
import { useHideHeader, useHideMobileFooter, useRecordTitle } from "@/components/dashboard/page-title-context"
import { ItemPreview, type PreviewItem } from "@/components/social/item-preview"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { BottomSheet, SheetAction } from "@/components/ui/bottom-sheet"
import { Button } from "@/components/ui/button"
import { VideoThumbnail } from "@/components/ui/video-thumbnail"
import { CLIENT_FILE_MAX_BYTES, uploadFileToStorage } from "@/lib/documents"
import { mediaKindForUrl } from "@/lib/media"

/*
 * The page one email, post or ad is written on. Each kind brings its own fields and saving;
 * the layout, picture, share sheet and menu are the same for all of them.
 */

/** The fields every kind has. */
export type ItemDraft = { title: string; body: string; image: string }

/** What is on the page against what was last saved. */
export function useItemDraft<T extends ItemDraft>(initial: T) {
  const [draft, setDraft] = useState(initial)
  const [saved, setSaved] = useState(initial)
  return {
    draft,
    dirty: JSON.stringify(draft) !== JSON.stringify(saved),
    change: (patch: Partial<T>) => setDraft((current) => ({ ...current, ...patch })),
    markSaved: setSaved,
  }
}

/** Where the page came from and which project it is in, both kept in its address. */
export function useItemRoute(section: ItemSection) {
  const { sectionHref } = useCompanyPage()
  const params = useSearchParams()
  const project = params.get("project") ?? ""
  const from = params.get("from") ?? ""
  const list = project ? `${sectionHref("marketing-projects")}/${encodeURIComponent(project)}?tab=${section}` : sectionHref(section)
  // Only an address in this app.
  const back = /^\/(?![/\\])/.test(from) ? from : list
  const hrefFor = (id: string, toProject = project, keepFrom = true) => {
    const query = new URLSearchParams({ ...(toProject ? { project: toProject } : {}), ...(keepFrom && from ? { from } : {}) }).toString()
    return `${sectionHref(section)}/${encodeURIComponent(id)}${query ? `?${query}` : ""}`
  }
  return { project, back, hrefFor }
}

/** The bar across the top: back, what it is, and its buttons. */
export function ItemHeader({ onBack, label, children }: { onBack: () => void; label: string; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 bg-card pt-[env(safe-area-inset-top)]">
      <div className="mx-auto grid h-16 w-full max-w-3xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:px-6">
        <Button type="button" variant="ghost" size="icon" className="-ml-2 size-10 text-foreground" aria-label="Back" onClick={onBack}><ArrowLeft className="size-dashboard-icon" aria-hidden="true" /></Button>
        <p className="truncate" aria-live="polite">{label}</p>
        <div className="-mr-2 flex justify-end gap-1 text-foreground">{children}</div>
      </div>
    </header>
  )
}

/** One of the lines under the words: its name, then its value. */
export function ItemRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-3">
      <span className="w-24 shrink-0">{label}</span>
      <div className="min-w-0 flex-1 text-foreground">{children}</div>
    </div>
  )
}

export function ItemRowInput({ label, placeholder, value, onChange, maxLength, type }: { label: string; placeholder: string; value: string; onChange: (value: string) => void; maxLength?: number; type?: string }) {
  return (
    <ItemRow label={label}>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={label} maxLength={maxLength} className="min-h-14 w-full bg-transparent outline-none placeholder:text-muted-foreground" />
    </ItemRow>
  )
}

export function ItemRowButton({ label, placeholder, value, onClick }: { label: string; placeholder: string; value: string; onClick: () => void }) {
  return (
    <ItemRow label={label}>
      <button type="button" onClick={onClick} aria-label={`${label}: ${value || placeholder}`} className="min-h-14 w-full truncate text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {value || <span className="text-muted-foreground">{placeholder}</span>}
      </button>
    </ItemRow>
  )
}

/** Divided rows inside a sheet. */
export function SheetRows({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border [&>button]:px-1">{children}</div>
}

export function ItemPage({
  noun, status, banner, draft, onChange, dirty, onSave, saved, preview, titlePlaceholder, bodyPlaceholder, titleMax, bodyMax, video = false, mediaTools, rows, main, shareId, onShareChange, onDuplicate, onMove, onDelete, route, projectId, id,
}: {
  noun: string
  status: string
  /** A line under the header, e.g. where it was sent. */
  banner?: { text: string; onOpen: () => void }
  draft: ItemDraft
  onChange: (patch: Partial<ItemDraft>) => void
  dirty: boolean
  /** Saves what is on the page. Throws when it couldn't. */
  onSave: () => Promise<void>
  /** It exists already, rather than being a new one nobody saved. */
  saved: boolean
  preview: PreviewItem
  titlePlaceholder: string
  bodyPlaceholder: string
  titleMax: number
  bodyMax: number
  /** Takes a video as well as a picture. */
  video?: boolean
  /** More ways to get a picture, shown in the picture's sheet once the item is saved. */
  mediaTools?: (select: (url: string) => void, busy: boolean, setBusy: (busy: boolean) => void) => ReactNode
  rows: ReactNode
  /** The share sheet's black button. */
  main: { label: string; onClick: () => void }
  shareId?: string
  onShareChange: (anyone: boolean) => Promise<void>
  onDuplicate: () => Promise<void>
  onMove: (projectId: string) => Promise<void>
  onDelete?: () => Promise<void>
  route: ReturnType<typeof useItemRoute>
  /** The project it is in, when that isn't the one in the address. */
  projectId?: string
  id: string
}) {
  const { company } = useCompanyPage()
  const router = useRouter()
  const dialogs = useItemActionDialogs()
  const { projects } = useProjects()
  const [sheet, setSheet] = useState<"share" | "access" | "menu" | "move" | "media" | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [mediaBusy, setMediaBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  useHideHeader(true)
  useHideMobileFooter(true)
  useRecordTitle(draft.title || noun)

  const empty = !draft.title.trim() && !draft.body.trim() && !draft.image
  const working = busy || mediaBusy
  const name = draft.title.trim() || "Untitled"
  const isVideo = Boolean(draft.image) && mediaKindForUrl(draft.image) === "video"
  const mediaWord = isVideo ? "video" : "image"
  const link = typeof window === "undefined" ? "" : window.location.origin + (shareId ? `/share/items/${shareId}` : `${window.location.pathname.split("/").slice(0, -1).join("/")}/${encodeURIComponent(id)}${route.project ? `?project=${encodeURIComponent(route.project)}` : ""}`)
  const currentProject = projectId ?? (route.project || projects?.find((project) => project.flowId === company.id)?.id)

  // Closing the tab with something unsaved asks first, as Back does.
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  async function run(task: () => Promise<unknown>) {
    if (working) return false
    setBusy(true)
    try {
      await task()
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That didn't save.")
      return false
    } finally {
      setBusy(false)
    }
  }
  /** Sharing, copying and moving all work on the saved item, so what is on the page is saved first. */
  const saveFirst = async () => { if (dirty || !saved) await onSave() }

  async function openShare() {
    if (empty) return void toast.error("Write something first.")
    if (await run(saveFirst)) setSheet("share")
  }

  async function upload(picked: File | undefined) {
    if (!picked || working) return
    const kind = picked.type.startsWith("image/") ? "image" : picked.type.startsWith("video/") && mediaKindForUrl(picked.name) === "video" ? "video" : null
    if (!kind || (kind === "video" && !video)) return void toast.error(video ? "Choose an image, or a video such as MP4." : "Choose an image.")
    if (picked.size > CLIENT_FILE_MAX_BYTES) return void toast.error("Choose a file up to 20 MB.")
    setMediaBusy(true)
    try {
      onChange({ image: await uploadFileToStorage(picked) })
      setSheet(null)
    } catch {
      toast.error("Couldn't upload that file.")
    } finally {
      setMediaBusy(false)
    }
  }

  async function downloadImage() {
    setSheet(null)
    try {
      const response = await fetch(draft.image)
      if (!response.ok) throw new Error()
      const url = URL.createObjectURL(await response.blob())
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `${name.toLowerCase().replace(/\W+/g, "-").slice(0, 40) || "image"}.${isVideo ? "mp4" : response.headers.get("content-type")?.split("/")[1]?.replace("jpeg", "jpg") || "jpg"}`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch {
      // Some hosts don't let a page read the file; opening it still lets it be saved.
      window.open(draft.image, "_blank", "noopener")
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      toast.success("Link copied.")
    } catch {
      toast.error("Couldn't copy the link.")
    }
  }

  async function shareElsewhere() {
    if (!navigator.share) return copyLink()
    await navigator.share({ title: name, url: link }).catch(() => undefined)
  }

  const words = encodeURIComponent(`${name}\n${link}`)
  const places = [
    { label: "WhatsApp", icon: MessageCircle, href: `https://wa.me/?text=${words}` },
    { label: "Email", icon: Mail, href: `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(link)}` },
    { label: "Messages", icon: MessageSquare, href: `sms:?&body=${words}` },
    { label: "More", icon: Ellipsis, onClick: () => void shareElsewhere() },
  ]
  const round = "grid size-14 place-items-center rounded-full bg-muted text-foreground transition-colors group-hover:bg-muted/70"
  const openMedia = () => (draft.image || (mediaTools && saved) ? setSheet("media") : file.current?.click())

  return (
    <div className="flex min-h-full min-w-0 flex-1 flex-col">
      <ItemHeader label={`${noun} · ${status}`} onBack={() => (dirty && !empty ? setLeaving(true) : router.push(route.back))}>
        <Button type="button" variant="ghost" size="icon" className="size-10" aria-label="Share" disabled={working} onClick={() => void openShare()}><Share className="size-dashboard-icon" aria-hidden="true" /></Button>
        <Button type="button" variant="ghost" size="icon" className="size-10" aria-label="More" onClick={() => setSheet("menu")}><Ellipsis className="size-dashboard-icon" aria-hidden="true" /></Button>
      </ItemHeader>

      <div className="mx-auto w-full max-w-3xl flex-1 px-4 pb-8 pt-2 sm:px-6">
        {banner && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-muted px-4 text-foreground">
            <span className="min-w-0 truncate">{banner.text}</span>
            <button type="button" onClick={banner.onOpen} className="min-h-11 shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"><strong>Open</strong></button>
          </div>
        )}
        {previewing ? <ItemPreview item={preview} /> : (
          <>
            <button type="button" onClick={openMedia} disabled={working} aria-label={draft.image ? `Change ${mediaWord}` : "Add image"} className="relative flex aspect-video w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {mediaBusy ? <Loader2 className="size-6 animate-spin" aria-hidden="true" />
                : !draft.image ? <><ImageIcon className="size-6" aria-hidden="true" />Add image</>
                : isVideo ? <VideoThumbnail src={draft.image} />
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={draft.image} alt="" className="size-full object-cover" />}
            </button>
            {/* Sized by the heading it sits in. */}
            <h1 className="mt-6 text-foreground">
              <textarea value={draft.title} onChange={(event) => onChange({ title: event.target.value.replace(/\n/g, " ") })} rows={1} maxLength={titleMax} placeholder={titlePlaceholder} aria-label={titlePlaceholder} className="block w-full resize-none bg-transparent outline-none [field-sizing:content] placeholder:text-muted-foreground" />
            </h1>
            <textarea value={draft.body} onChange={(event) => onChange({ body: event.target.value })} maxLength={bodyMax} placeholder={bodyPlaceholder} aria-label={bodyPlaceholder} className="surface-body-field mt-6 block min-h-40 w-full resize-none bg-transparent text-foreground outline-none [field-sizing:content] placeholder:text-muted-foreground" />
            <div className="mt-4 divide-y divide-border border-t border-border">{rows}</div>
          </>
        )}
      </div>

      <div className="sticky bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex w-full max-w-3xl gap-3 px-4 py-3 sm:px-6">
          {/* The label keeps it outlined; without one the dashboard draws every button black. */}
          <Button type="button" variant="outline" aria-label={previewing ? "Edit" : "Preview"} className="h-auto min-h-11 flex-1 rounded-full border border-border bg-transparent text-foreground md:min-h-10 md:rounded-lg" onClick={() => setPreviewing((on) => !on)}>{previewing ? "Edit" : "Preview"}</Button>
          <Button type="button" className="flex-1" disabled={working || empty || (saved && !dirty)} onClick={() => void run(onSave).then((ok) => { if (ok) toast.success("Saved.") })}>{busy ? "Saving" : "Save"}</Button>
        </div>
      </div>
      <input ref={file} type="file" accept={video ? "image/*,video/*" : "image/*"} className="hidden" onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = "" }} />

      <BottomSheet
        open={sheet === "share"}
        onOpenChange={(open) => { if (!open) setSheet(null) }}
        title={name}
        description={noun}
        leading={(
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
            {!draft.image ? <ImageIcon className="size-5" aria-hidden="true" /> : isVideo ? <VideoThumbnail src={draft.image} />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={draft.image} alt="" className="size-full object-cover" />}
          </span>
        )}
      >
        <Button type="button" className="w-full" onClick={() => { setSheet(null); main.onClick() }}>{main.label}</Button>
        <div className="my-5 grid grid-cols-4 text-center text-foreground">
          {places.map(({ label, icon: Icon, href, onClick }) => {
            const inside = <><span className={round}><Icon className="size-dashboard-icon" aria-hidden="true" /></span><span className="surface-caption">{label}</span></>
            const className = "group flex flex-col items-center gap-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            return href
              ? <a key={label} href={href} target={href.startsWith("https") ? "_blank" : undefined} rel="noreferrer" className={className}>{inside}</a>
              : <button key={label} type="button" onClick={onClick} className={className}>{inside}</button>
          })}
        </div>
        <div className="border-t border-border">
          <SheetRows>
            <SheetAction icon={<Link2 aria-hidden="true" />} onClick={() => void copyLink()}>Copy link</SheetAction>
            <SheetAction icon={shareId ? <Globe2 aria-hidden="true" /> : <LockKeyhole aria-hidden="true" />} trailing={<span className="text-muted-foreground">Change</span>} onClick={() => setSheet("access")}>
              {shareId ? "Anyone with the link can open it" : "Only your team can open it"}
            </SheetAction>
          </SheetRows>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "access"} onOpenChange={(open) => { if (!open) setSheet("share") }} title="Who can open the link">
        <SheetRows>
          {([[false, "Only your team", LockKeyhole], [true, "Anyone with the link", Globe2]] as const).map(([anyone, label, Icon]) => (
            <SheetAction key={label} icon={<Icon aria-hidden="true" />} disabled={working} trailing={Boolean(shareId) === anyone ? <Check aria-label="Chosen" /> : undefined} onClick={() => void run(async () => { if (Boolean(shareId) !== anyone) await onShareChange(anyone) }).then((ok) => { if (ok) setSheet("share") })}>{label}</SheetAction>
          ))}
        </SheetRows>
      </BottomSheet>

      <BottomSheet open={sheet === "menu"} onOpenChange={(open) => { if (!open) setSheet(null) }} title={noun}>
        <SheetRows>
          <SheetAction icon={<Share aria-hidden="true" />} disabled={working} onClick={() => void openShare()}>Share</SheetAction>
          <SheetAction icon={<Download aria-hidden="true" />} disabled={!draft.image} trailing={draft.image ? undefined : <span className="text-muted-foreground">None added</span>} onClick={() => void downloadImage()}>Download {mediaWord}</SheetAction>
          <SheetAction icon={<Copy aria-hidden="true" />} disabled={empty || working} onClick={() => void run(async () => { await saveFirst(); await onDuplicate() }).then((ok) => { if (ok) { setSheet(null); toast.success("Duplicated.") } })}>Duplicate</SheetAction>
          <SheetAction icon={<FolderInput aria-hidden="true" />} disabled={empty} onClick={() => setSheet("move")}>Move to project</SheetAction>
          {onDelete && dialogs && (
            <SheetAction icon={<Trash2 aria-hidden="true" />} destructive disabled={!saved} onClick={() => {
              setSheet(null)
              dialogs.remove({ noun: noun.toLowerCase(), name, onDelete: async () => {
                try {
                  await onDelete()
                  router.push(route.back)
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Couldn't delete that.")
                }
              } })
            }}>Delete</SheetAction>
          )}
        </SheetRows>
      </BottomSheet>

      <BottomSheet open={sheet === "move"} onOpenChange={(open) => { if (!open) setSheet(null) }} title="Move to project">
        {!projects ? <p role="status">Loading projects</p> : (
          <SheetRows>
            {projects.filter((project) => project.status !== "suggested" && project.status !== "dismissed").map((project) => (
              <SheetAction key={project.id} icon={<FolderInput aria-hidden="true" />} disabled={working} trailing={project.id === currentProject ? <Check aria-label="In this project" /> : undefined} onClick={() => {
                if (project.id === currentProject) return setSheet(null)
                void run(async () => {
                  await saveFirst()
                  await onMove(project.id)
                }).then((ok) => { if (ok) { setSheet(null); toast.success(`Moved to ${project.title}.`) } })
              }}>{project.title}</SheetAction>
            ))}
          </SheetRows>
        )}
      </BottomSheet>

      <BottomSheet open={sheet === "media"} onOpenChange={(open) => { if (!open) setSheet(null) }} title={draft.image ? (isVideo ? "Video" : "Image") : "Add image"}>
        <SheetRows>
          <SheetAction icon={mediaBusy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ImageIcon aria-hidden="true" />} disabled={working} onClick={() => file.current?.click()}>{draft.image ? "Replace" : video ? "Upload an image or video" : "Upload"}</SheetAction>
          {draft.image && <SheetAction icon={<Trash2 aria-hidden="true" />} destructive disabled={working} onClick={() => { onChange({ image: "" }); setSheet(null) }}>Remove</SheetAction>}
        </SheetRows>
        {saved && mediaTools && <div className="mt-4 border-t border-border pt-4">{mediaTools((image) => { onChange({ image }); setSheet(null) }, mediaBusy, setMediaBusy)}</div>}
      </BottomSheet>

      <AlertDialog open={leaving} onOpenChange={setLeaving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>What you changed since the last save will be lost.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep writing</AlertDialogCancel>
            <AlertDialogAction onClick={() => router.push(route.back)}>Leave</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** Shown while an item loads, or when it is gone. */
export function ItemMissing({ loading, message, route }: { loading: boolean; message: string; route: ReturnType<typeof useItemRoute> }) {
  const router = useRouter()
  useHideHeader(true)
  useHideMobileFooter(true)
  return (
    <div className="min-w-0 flex-1">
      <ItemHeader label="" onBack={() => router.push(route.back)} />
      <div className="mx-auto w-full max-w-3xl px-4 pt-2 sm:px-6">
        {loading ? <div className="aspect-video w-full animate-pulse rounded-2xl bg-muted" aria-busy="true" /> : <p role="status">{message}</p>}
      </div>
    </div>
  )
}
