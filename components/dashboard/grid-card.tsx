import Link from "next/link"
import { Check, EllipsisVertical } from "lucide-react"
import type { ComponentType, ReactNode } from "react"

import { hasItemActions, ItemActionsMenu, type ItemActions } from "@/components/dashboard/item-menu"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export type GridCardProps = {
  title: ReactNode
  /** A short line under the preview, such as a date. */
  subtitle?: ReactNode
  /** Small icon beside the title. */
  icon?: ReactNode
  /** Fills the preview tile. Falls back to `imageUrl`, then to `placeholder`. */
  preview?: ReactNode
  imageUrl?: string
  imageAlt?: string
  /** Large icon shown in the preview tile when there is no image. */
  placeholder?: ReactNode
  /** What the card can do, drawn as the standard menu. */
  actions?: ItemActions
  menuLabel?: string
  /** Keep the menu button visible even when the card is not hovered. */
  menuAlwaysVisible?: boolean
  selected?: boolean
  /** The list is picking items: show a tick circle on every card. */
  selecting?: boolean
  href?: string
  onClick?: () => void
  ariaLabel?: string
}

/**
 * One tile in a grid view: icon and title on top with a corner menu, then a
 * preview. Shared by the companies, contacts, documents, and projects pages.
 */
export function GridCard({
  title,
  subtitle,
  icon,
  preview,
  imageUrl,
  imageAlt = "",
  placeholder,
  actions,
  menuLabel = "More options",
  menuAlwaysVisible = false,
  selected = false,
  selecting = false,
  href,
  onClick,
  ariaLabel,
}: GridCardProps) {
  const overlayClass = "absolute inset-0 z-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"

  return (
    <div
      className={cn(
        "relative flex flex-col gap-1 rounded-2xl bg-sidebar-accent/25 px-2 py-1 transition-colors hover:bg-sidebar-accent/40",
        selected && "bg-sidebar-accent/40 ring-2 ring-primary/60",
        (href || onClick) && "cursor-pointer",
      )}
    >
      {href ? (
        <Link href={href} aria-label={ariaLabel} className={overlayClass} />
      ) : onClick ? (
        <button type="button" onClick={onClick} aria-label={ariaLabel} className={overlayClass} />
      ) : null}

      <div className="flex min-h-7 items-center gap-2.5 pl-1">
        {icon && <span className="pointer-events-none relative flex shrink-0 items-center">{icon}</span>}
        <p className="pointer-events-none relative min-w-0 flex-1 truncate text-sm font-medium text-foreground">{title}</p>
        {hasItemActions(actions) && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={menuLabel}
                title={menuLabel}
                className={`relative z-10 -mr-1 flex size-7 shrink-0 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-background/60 focus-visible:ring-2 focus-visible:ring-ring ${menuAlwaysVisible ? "!opacity-100" : ""}`}
              >
                <EllipsisVertical className="size-5" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end"><ItemActionsMenu actions={actions} /></DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="pointer-events-none relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-background">
        {preview ??
          (imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt={imageAlt} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
          ) : (
            placeholder
          ))}
        {selecting && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute left-2 top-2 flex size-6 items-center justify-center rounded-full border-2 shadow-sm",
              selected ? "border-primary bg-primary text-primary-foreground" : "border-white bg-black/30",
            )}
          >
            {selected && <Check className="size-4" strokeWidth={3} />}
          </span>
        )}
      </div>
      {subtitle !== undefined && <p className="pointer-events-none relative truncate px-1 text-xs text-muted-foreground">{subtitle}</p>}
    </div>
  )
}

/** The grid that holds GridCards: two across on phones (or one, with `single`), more on wider screens. */
export function GridCardList({ children, single = false, className }: { children: ReactNode; single?: boolean; className?: string }) {
  return <div className={cn("mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-4", single ? "grid-cols-1" : "grid-cols-2", className)}>{children}</div>
}

/**
 * The thumbnail for something with no picture: just its icon, the way a post
 * without an image looks. Never text — names, amounts and statuses belong in
 * the title and the list row.
 */
export function thumbnailIcon(Icon: ComponentType<{ className?: string }>) {
  return (
    <div className="flex size-full items-center justify-center bg-muted/30" aria-hidden="true">
      <Icon className="size-10 text-muted-foreground/45" />
    </div>
  )
}
