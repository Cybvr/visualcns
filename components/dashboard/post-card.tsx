"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { EllipsisVertical, ImageIcon, Loader2, Pencil, Send, type LucideIcon } from "lucide-react"

import { hasItemActions, ItemActionsMenu, type ItemActions } from "@/components/dashboard/item-menu"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { VideoThumbnail } from "@/components/ui/video-thumbnail"
import { cn } from "@/lib/utils"

/** One thing to send out: a social post, an ad or an email. */
export type PostCardPost = {
  /** The pill at the top, e.g. "Post 1". */
  label?: string
  /** Where it stands, beside the pill, e.g. "Not scheduled". */
  status?: ReactNode
  title?: string
  /** What it says. The card shows the first two lines. */
  caption: string
  mediaUrl?: string
  mediaType?: "image" | "video" | "link" | "text" | "folder"
  /** When it goes out, as an ISO string. Shown after the status. */
  scheduledAt?: string
  /** The line beside the buttons, e.g. "Audience: Cafes". */
  note?: ReactNode
  /** When it was written, in milliseconds. Stands in for the note: "You created this 2 days ago". */
  createdAt?: number
  /** Where the post opens, offered in the ⋮ menu. */
  href?: string
}

/**
 * A post, ad or email as a row: its picture, what it says and where it stands,
 * then the one thing to do next, Edit and ⋮. Shared by Social, the campaign page
 * and the Marketing results, so all three read the same wherever they are shown.
 */
export function PostCard({ post, noun = "post", icon: Icon = ImageIcon, actionLabel = "Schedule", onAction, onEdit, openOnClick = false, onMediaClick, mediaBusy, headerAction, menu, onDuplicate, onDelete, className }: {
  post: PostCardPost
  /** What it is called in button labels and the delete question. */
  noun?: string
  /** Drawn in the picture's place when there is none. */
  icon?: LucideIcon
  /** The main button's words, e.g. Schedule, Launch or Send. */
  actionLabel?: string
  /** The main button. Without it there is none. */
  onAction?: () => void
  onEdit?: () => void
  openOnClick?: boolean
  /** Makes the picture the way to pick or replace one. */
  onMediaClick?: () => void
  /** A picture is on its way. */
  mediaBusy?: boolean
  /** A menu of its own, top right. */
  headerAction?: ReactNode
  /** Extra items for the ⋮ menu. */
  menu?: ReactNode
  onDuplicate?: () => void | Promise<void>
  /** Removes it, once the delete question is answered. */
  onDelete?: () => void | Promise<void>
  className?: string
}) {
  const at = post.scheduledAt ? new Date(post.scheduledAt) : null
  const when = at && !Number.isNaN(at.getTime()) ? at.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""
  const note = post.note ?? (post.createdAt ? `You created this ${timeAgo(post.createdAt)}` : null)
  const menuActions: ItemActions = {
    noun,
    name: post.title || `This ${noun}`,
    onDuplicate,
    onDelete,
    extra: (post.href || menu) ? (
      <>
        {post.href && <DropdownMenuItem asChild><Link href={post.href}>Open in Posts</Link></DropdownMenuItem>}
        {menu}
      </>
    ) : undefined,
  }

  const mediaClass = "relative flex aspect-[3/2] w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground @md:w-36"
  const media = (
    <>
      {!post.mediaUrl ? (
        <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
      ) : post.mediaType === "video" ? (
        <VideoThumbnail src={post.mediaUrl} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.mediaUrl} alt="" loading="lazy" className="size-full object-cover" />
      )}
      {mediaBusy && (
        <span className="absolute inset-0 flex items-center justify-center bg-background/70 text-foreground" role="status" aria-label="Adding picture">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        </span>
      )}
    </>
  )

  return (
    <article className={cn("@container relative rounded-xl border border-border bg-card", className)}>
      {openOnClick && onEdit && (
        <button type="button" onClick={onEdit} aria-label={`Open ${post.title || noun}`} className="absolute inset-0 z-10 cursor-pointer rounded-xl outline-none hover:ring-1 hover:ring-border focus-visible:ring-2 focus-visible:ring-ring" />
      )}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-3 p-3 @md:gap-x-5 @md:gap-y-2 @md:p-4">
        {onMediaClick ? (
          <button type="button" onClick={onMediaClick} disabled={mediaBusy} aria-label={post.mediaUrl ? "Replace picture" : "Add a picture"} title={post.mediaUrl ? "Replace picture" : "Add a picture"} className={cn(mediaClass, "self-start outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring", openOnClick && "z-20")}>
            {media}
          </button>
        ) : (
          <div className={cn(mediaClass, "self-start")}>{media}</div>
        )}

        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              {post.label && <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5">{post.label}</span>}
              <span className="text-sm">{[post.status, when].filter(Boolean).map((part, index) => <span key={index}>{index > 0 && " · "}{part}</span>)}</span>
            </div>
            {openOnClick && headerAction ? <div className="relative z-20">{headerAction}</div> : headerAction}
          </div>
          {post.title && <h4 className="mt-1 text-base font-semibold leading-snug text-foreground">{post.title}</h4>}
          <div className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{post.caption.trim() || `Nothing written yet.`}</div>
        </div>

        <div className="col-span-2 flex items-center justify-between gap-3 text-sm @md:col-span-1 @md:col-start-2">
          <div className="min-w-0 truncate text-muted-foreground">{note}</div>
          <div className={cn("flex shrink-0 items-center gap-1.5", openOnClick && "relative z-20")}>
            {onAction && (
              <Button type="button" variant="outline" className="text-sm" onClick={onAction}>
                <Send className="size-4" aria-hidden="true" />{actionLabel}
              </Button>
            )}
            {/* Their own slot name keeps these round: the dashboard squares off every "button". */}
            {onEdit && (
              <Button data-slot="icon-button" type="button" variant="outline" size="icon" onClick={onEdit} aria-label={`Edit ${noun}`} title={`Edit ${noun}`}>
                <Pencil className="size-4" aria-hidden="true" />
              </Button>
            )}
            {hasItemActions(menuActions) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" size="icon" aria-label="More" title="More">
                    <EllipsisVertical className="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <ItemActionsMenu actions={menuActions} />
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

/** "2 days ago", for the line that says when the post was written. */
function timeAgo(ms: number) {
  const diff = Date.now() - ms
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return "just now"
  const [value, unit] = diff < hour ? [Math.round(diff / minute), "minute"] : diff < day ? [Math.round(diff / hour), "hour"] : [Math.round(diff / day), "day"]
  return `${value} ${unit}${value === 1 ? "" : "s"} ago`
}
