"use client"

import Link from "next/link"
import { Ellipsis, EllipsisVertical } from "lucide-react"
import type { MouseEvent, ReactNode } from "react"

import { hasItemActions, ItemActionsMenu, type ItemActions } from "@/components/dashboard/item-menu"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export type ThumbnailListItemProps = {
  title: ReactNode
  subtitle?: ReactNode
  description?: ReactNode
  /** A wide media preview, normally an image or video thumbnail. */
  preview?: ReactNode
  imageUrl?: string
  imageAlt?: string
  icon?: ReactNode
  trailing?: ReactNode
  actions?: ItemActions
  menuLabel?: string
  href?: string
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  ariaLabel?: string
  /** "sm" is a smaller thumbnail, for narrow columns. */
  size?: "default" | "sm"
  flat?: boolean
}

/** A media-first list item: large thumbnail, content column, then actions. */
export function ThumbnailListItem({
  title,
  subtitle,
  description,
  preview,
  imageUrl,
  imageAlt = "",
  icon,
  trailing,
  actions,
  menuLabel = "More options",
  href,
  onClick,
  ariaLabel,
  size = "default",
  flat = false,
}: ThumbnailListItemProps) {
  const overlayClass = cn("absolute inset-0 z-0 outline-none focus-visible:ring-2 focus-visible:ring-ring", !flat && "rounded-xl")

  return (
    <div className={cn(
      "relative flex min-w-0 items-center gap-3 transition-colors",
      flat ? "py-2 hover:bg-muted/30" : "rounded-xl bg-muted/50 hover:bg-muted",
      !flat && (size === "sm" ? "p-2 pr-1" : "p-3"),
      (href || onClick) && "cursor-pointer",
    )}>
      {href ? <Link href={href} aria-label={ariaLabel} className={overlayClass} /> : onClick ? <button type="button" onClick={onClick} aria-label={ariaLabel} className={overlayClass} /> : null}
      <div className={cn("pointer-events-none relative flex aspect-[4/3] shrink-0 items-center justify-center overflow-hidden", !flat && "rounded-lg bg-border", size === "sm" ? "w-16 [&_svg]:size-6" : "w-28 sm:w-32")}>
        {preview ?? (imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={imageAlt} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : icon)}
      </div>
      <div className="pointer-events-none relative min-w-0 flex-1">
        {/* div, not p: the dashboard-body rule forces p to inherit its font size. */}
        <div className={cn(flat ? "surface-title" : "text-sm font-medium text-foreground", size === "sm" ? "truncate" : "line-clamp-2")}>{title}</div>
        {subtitle !== undefined && <div className={size === "sm" ? "surface-caption mt-0.5 truncate" : "mt-1 line-clamp-2 text-sm text-muted-foreground"}>{subtitle}</div>}
        {description !== undefined && <div className={cn("mt-1 line-clamp-1", flat ? "surface-caption" : "text-xs text-muted-foreground")}>{description}</div>}
      </div>
      {trailing !== undefined && <div className="relative shrink-0">{trailing}</div>}
      {hasItemActions(actions) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={menuLabel} title={menuLabel} className="relative z-10 flex size-8 shrink-0 [&_svg]:size-4 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring">
              <EllipsisVertical className="size-5" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end"><ItemActionsMenu actions={actions} /></DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

/** The phone row every list uses: square thumbnail, title with details under it, and a round "…" menu. */
export function PhoneListItem({
  title,
  subtitle,
  preview,
  imageUrl,
  imageAlt = "",
  icon,
  actions,
  menuLabel = "More options",
  href,
  onClick,
  ariaLabel,
  selected = false,
  hideThumbnail = false,
}: Omit<ThumbnailListItemProps, "description" | "trailing" | "size"> & { selected?: boolean; hideThumbnail?: boolean }) {
  const overlayClass = "absolute inset-0 z-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
  return (
    <div className={cn("relative flex min-w-0 items-center gap-4 rounded-2xl py-2", selected && "bg-primary/10")}>
      {href ? <Link href={href} aria-label={ariaLabel} className={overlayClass} /> : onClick ? <button type="button" onClick={onClick} aria-label={ariaLabel} className={overlayClass} /> : null}
      {!hideThumbnail && <div className="pointer-events-none relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted ring-1 ring-border/60 [&_svg]:size-7 [&_svg]:text-muted-foreground">
        {preview ?? (imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={imageAlt} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : icon)}
      </div>}
      <div className="pointer-events-none relative min-w-0 flex-1">
        <div className="truncate text-(length:--surface-body-size) leading-(--surface-body-line-height) font-medium text-foreground">{title}</div>
        {subtitle !== undefined && subtitle !== null && subtitle !== "" && <div className="mt-1 truncate text-sm text-muted-foreground">{subtitle}</div>}
      </div>
      {hasItemActions(actions) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={menuLabel} title={menuLabel} className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground outline-none transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring">
              <Ellipsis className="size-5" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end"><ItemActionsMenu actions={actions} /></DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
