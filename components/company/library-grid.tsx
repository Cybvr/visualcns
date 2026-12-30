"use client"

import { createContext, useContext, type ReactNode } from "react"
import { Ellipsis } from "lucide-react"

import { hasItemActions, ItemActionsMenu, type ItemActions } from "@/components/dashboard/item-menu"
import type { ViewMode } from "@/components/dashboard/view-toggle"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

/** Follows the page's own width, not the screen's, since Gaia can be open beside it. */
export const LIBRARY_GRID = "grid grid-cols-1 gap-x-8 gap-y-1 @2xl:grid-cols-2 @5xl:grid-cols-3"

/** The bordered square in front of every tile, holding its icon or picture. */
export const LIBRARY_ICON = "grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-card text-muted-foreground"

/** Whether sections lay their tiles out in columns or one under another. */
export const LibraryViewContext = createContext<ViewMode>("grid")

/** How many tiles a section shows before "Show all". */
export const SECTION_LIMIT = 9

export type LibraryEntry = {
  key: string
  title: string
  /** Muted, after the title: the campaign it belongs to. */
  by?: string
  detail: string
  icon: ReactNode
  imageUrl?: string
  unread?: boolean
  disabled?: boolean
  onOpen: () => void
  actions?: ItemActions
}

function LibraryTile({ entry }: { entry: LibraryEntry }) {
  return (
    <li className="group/tile flex min-w-0 items-center gap-1 rounded-lg hover:bg-muted/50">
      <button type="button" disabled={entry.disabled} onClick={entry.onOpen} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
        <span className={LIBRARY_ICON} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {entry.imageUrl ? <img src={entry.imageUrl} alt="" loading="lazy" className="size-full object-cover" /> : entry.icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-foreground">{entry.title}</span>
            {entry.unread && <span className="size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">New message</span></span>}
            {entry.by && <span className="max-w-[40%] shrink-0 truncate text-muted-foreground">{entry.by}</span>}
          </span>
          <span className="block truncate surface-caption">{entry.detail}</span>
        </span>
      </button>
      {hasItemActions(entry.actions) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" disabled={entry.disabled} aria-label={`Options for ${entry.title}`} title="Options" className="size-8 shrink-0 text-muted-foreground focus-visible:opacity-100 data-[state=open]:opacity-100 md:opacity-0 md:group-hover/tile:opacity-100">
              <Ellipsis className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-40"><ItemActionsMenu actions={entry.actions} /></DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}

/** A heading and its tiles. With onShowAll, only the first few show, and "Show all" opens the rest. */
export function LibrarySection({ id, title, entries, onShowAll }: { id: string; title: string; entries: LibraryEntry[]; onShowAll?: () => void }) {
  const view = useContext(LibraryViewContext)
  if (!entries.length) return null
  const shown = onShowAll ? entries.slice(0, SECTION_LIMIT) : entries
  return (
    <section aria-labelledby={`library-${id}`}>
      <div className="flex items-center justify-between gap-4">
        <h3 id={`library-${id}`} className="text-foreground">{title}</h3>
        {shown.length < entries.length && (
          <button type="button" onClick={onShowAll} className="shrink-0 rounded-sm text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">Show all {entries.length}</button>
        )}
      </div>
      <ul className={cn(view === "grid" ? LIBRARY_GRID : "grid grid-cols-1", "mt-2")}>{shown.map((entry) => <LibraryTile key={entry.key} entry={entry} />)}</ul>
    </section>
  )
}

/** Whether an entry has every word of the search in it. */
export function matchesSearch(query: string, ...fields: (string | undefined)[]) {
  const text = fields.join(" ").toLowerCase()
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}
