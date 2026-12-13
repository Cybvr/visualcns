"use client"

import Link from "next/link"
import { useState, type ReactNode } from "react"
import { Clock, EllipsisVertical, ImagePlus, Pencil, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { VideoThumbnail } from "@/components/ui/video-thumbnail"
import { cn } from "@/lib/utils"

/** One post as a queue row: when it goes out, who it goes out as, what it says and what it carries. */
export type PostCardPost = {
  /** A heading above the caption, for a draft that carries one. */
  title?: string
  /** What it says. */
  caption: string
  /** A line between the heading and the caption, such as an audience and a CTA. */
  meta?: ReactNode
  /** The picture or video beside the words, always drawn square. */
  mediaUrl?: string
  mediaType?: "image" | "video" | "link" | "text" | "folder"
  /** When it goes out, as an ISO string. Without it the row reads "No time / Unscheduled". */
  scheduledAt?: string
  /** When it was written, in milliseconds. The footer says "You created this 2 days ago". */
  createdAt?: number
  /** The pill under the time, e.g. Draft or Scheduled. */
  status?: ReactNode
  /** Where Publish and Edit open the post. Without it those buttons stay disabled. */
  href?: string
}

/**
 * A post in a queue: the time rail on the left, then who it goes out as, the caption,
 * a square of its media, and a footer with when it was written and what can be done.
 * Shared by the campaign page, marketing home and Social, so a queue looks the same
 * wherever it is shown.
 */
export function PostCard({ post, brand, actions, menu, headerAction, onPublish, onEdit, onMediaClick, hidePublish, onDuplicate, onDelete, className }: {
  post: PostCardPost
  /** Whose account it goes out from: the name and logo beside the caption. */
  brand: { name: string; logoUrl?: string }
  /** Replaces the default Publish now / Edit / ⋮ cluster. */
  actions?: ReactNode
  /** Extra items for the ⋮ menu, after Open and Copy caption. */
  menu?: ReactNode
  /** A menu of its own, top right beside the account name. */
  headerAction?: ReactNode
  /** Publishes in place, instead of opening the post at `href`. */
  onPublish?: () => void
  /** Edits in place, instead of opening the post at `href`. */
  onEdit?: () => void
  /** Makes the square of media the way to pick or replace a picture. */
  onMediaClick?: () => void
  /** Leaves out Publish, for a draft that has not gone anywhere yet. */
  hidePublish?: boolean
  /** Copies the post, as the ⋮ menu's Duplicate. */
  onDuplicate?: () => void
  /** Removes the post, as the ⋮ menu's Delete. */
  onDelete?: () => void
  className?: string
}) {
  const [expanded, setExpanded] = useState(false)
  const caption = post.caption.trim() || "Untitled post"
  const long = caption.length > 150
  const at = post.scheduledAt ? new Date(post.scheduledAt) : null
  const timed = Boolean(at && !Number.isNaN(at.getTime()))
  const hasMenu = Boolean(post.href || onDuplicate || onDelete || menu)
  const created = post.createdAt ? `You created this ${timeAgo(post.createdAt)}` : "Not created yet"
  // Always square, whatever shape the picture is. Clicking it picks or replaces it.
  const media = (size: string) => (
    post.mediaUrl ? (
            onMediaClick ? (
              <button
                type="button"
                onClick={onMediaClick}
                aria-label="Replace image"
                title="Replace image"
                className={cn("group shrink-0 overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring", size)}
              >
                {post.mediaType === "video" ? (
                  <VideoThumbnail src={post.mediaUrl} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.mediaUrl} alt="" loading="lazy" className="size-full object-cover transition-opacity group-hover:opacity-80" />
                )}
              </button>
            ) : (
              <span className={cn("shrink-0 overflow-hidden rounded-lg bg-muted", size)}>
                {post.mediaType === "video" ? (
                  <VideoThumbnail src={post.mediaUrl} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.mediaUrl} alt="" loading="lazy" className="size-full object-cover" />
                )}
              </span>
            )
          ) : onMediaClick ? (
            <button
              type="button"
              onClick={onMediaClick}
              aria-label="Add an image"
              title="Add an image"
              className={cn("flex shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 text-muted-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring", size)}
            >
              <ImagePlus className="size-5" aria-hidden="true" />
            </button>
          ) : null
  )
  const actionsNode = (
    actions ?? (
            <div className="flex items-center gap-1.5">
              {!hidePublish && (onPublish ? (
                <Button type="button" variant="outline" size="sm" onClick={onPublish} aria-label="Publish now" title="Publish now">
                  <Send className="size-4" aria-hidden="true" />
                  <span>Publish now</span>
                </Button>
              ) : (
                <PostAction href={post.href} label="Publish now" text="Publish now" icon={<Send className="size-4" aria-hidden="true" />} />
              ))}
              {onEdit ? (
                <Button type="button" variant="outline" size="icon" onClick={onEdit} aria-label="Edit post" title="Edit post">
                  <Pencil className="size-4" aria-hidden="true" />
                </Button>
              ) : (
                <PostAction href={post.href} label="Edit post" icon={<Pencil className="size-4" aria-hidden="true" />} />
              )}
              {hasMenu && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" size="icon" aria-label="More" title="More">
                      <EllipsisVertical className="size-4" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    {post.href && (
                      <DropdownMenuItem asChild>
                        <Link href={post.href}>Open in Social</Link>
                      </DropdownMenuItem>
                    )}
                    {onDuplicate && <DropdownMenuItem onSelect={onDuplicate}>Duplicate</DropdownMenuItem>}
                    {onDelete && (
                      <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>
                    )}
                    {menu}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )
  )
  return (
    <>
    {/* Phones, as in Buffer: the time and the words beside a square of the picture, the actions in a footer under a rule. */}
    <article className={cn("overflow-hidden rounded-2xl border border-border md:hidden", className)}>
      <div className="flex gap-3 p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {timed && at ? `${at.toLocaleDateString(undefined, { month: "short", day: "numeric" })} · ${at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "Unscheduled"}
            </span>
            {post.status}
          </div>
          {post.title ? <p className="mt-2 text-sm font-semibold leading-snug text-foreground">{post.title}</p> : null}
          <p className={cn("whitespace-pre-line text-sm leading-6 text-foreground line-clamp-3", post.title ? "mt-1" : "mt-2")}>{caption}</p>
        </div>
        {media("size-28")}
      </div>
      {/* As in Buffer, the footer is one ⋮ holding everything the post can do. */}
      <div className="flex items-center justify-end gap-1 border-t border-border px-2 py-1">
        {headerAction}
        {actions ?? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="More" title="More">
                <EllipsisVertical className="size-5" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {!hidePublish && (onPublish ? (
                <DropdownMenuItem onSelect={onPublish}>Publish now</DropdownMenuItem>
              ) : post.href ? (
                <DropdownMenuItem asChild><Link href={post.href}>Publish now</Link></DropdownMenuItem>
              ) : null)}
              {onEdit ? (
                <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
              ) : post.href ? (
                <DropdownMenuItem asChild><Link href={post.href}>Edit</Link></DropdownMenuItem>
              ) : null}
              {post.href && (
                <DropdownMenuItem asChild>
                  <Link href={post.href}>Open in Social</Link>
                </DropdownMenuItem>
              )}
              {onDuplicate && <DropdownMenuItem onSelect={onDuplicate}>Duplicate</DropdownMenuItem>}
              {onDelete && (
                <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>
              )}
              {menu}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </article>
    <article className={cn("flex gap-4 rounded-xl border border-border px-4 py-5 max-md:hidden sm:gap-6 sm:px-5", className)}>
      {/* When it goes out, and where it stands. */}
      <div className="w-20 shrink-0 sm:w-24">
        {timed && at ? (
          <p className="text-sm font-semibold tabular-nums text-foreground">
            {at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
          </p>
        ) : null}
        <p className={cn("text-xs text-muted-foreground", timed && at && "mt-0.5")}>
          {timed && at ? at.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Unscheduled"}
        </p>
        {post.status ? <div className="mt-1.5">{post.status}</div> : null}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <ProfileAvatar name={brand.name} src={brand.logoUrl} />
            <span className="truncate text-sm font-medium text-foreground">{brand.name || "Your brand"}</span>
          </div>
          {headerAction}
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            {post.title ? <p className="text-base font-semibold leading-snug text-foreground">{post.title}</p> : null}
            {post.meta ? <div className={cn("text-sm text-muted-foreground", post.title && "mt-1")}>{post.meta}</div> : null}
            <p className={cn("whitespace-pre-line text-sm leading-6 text-foreground", (post.title || post.meta) && "mt-1.5", !expanded && "line-clamp-3")}>{caption}</p>
            {long && !expanded && (
              <button type="button" onClick={() => setExpanded(true)} className="text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                see more
              </button>
            )}
          </div>
          {media("aspect-square w-full max-w-64 sm:aspect-auto sm:size-36")}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{created}</p>
          {actionsNode}
        </div>
      </div>
    </article>
    </>
  )
}

/** A link when the post can be opened, otherwise a quiet disabled button. */
function PostAction({ href, label, icon, text }: { href?: string; label: string; icon: ReactNode; text?: string }) {
  const content = <>{icon}{text ? <span>{text}</span> : null}</>
  return href ? (
    <Button asChild variant="outline" size={text ? "sm" : "icon"} aria-label={label} title={label}>
      <Link href={href}>{content}</Link>
    </Button>
  ) : (
    <Button type="button" variant="outline" size={text ? "sm" : "icon"} aria-label={label} title={label} disabled>
      {content}
    </Button>
  )
}

function initialsFor(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "•"
}

/** The account's picture, with its initials standing in when there is none (or it will not load). */
function ProfileAvatar({ name, src }: { name: string; src?: string }) {
  const [failed, setFailed] = useState(false)
  const broken = !src || failed
  return (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-muted text-xs font-semibold text-foreground">
      {broken ? (
        initialsFor(name)
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="size-full object-cover" />
      )}
    </span>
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
