"use client"

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { ListFilter, Search } from "lucide-react"

import type { FilterBarProps, SortDirection } from "@/components/dashboard/filter-bar"
import { cn } from "@/lib/utils"

/** Where a page header lets the list put its search and filter buttons. The header's row must be positioned. */
export const PHONE_SEARCH_SLOT = "phone-search-slot"

/** One set of pills in the filter panel. The first option is the one that filters nothing. */
export type PhoneFilterGroup = {
  label: string
  options: Array<{ value: string; label: string }>
  value: string
  onChange: (value: string) => void
}

type MobileSearchBarProps = Pick<FilterBarProps, "query" | "onQueryChange" | "sorts" | "sortKey" | "onSortKeyChange" | "direction" | "onDirectionChange" | "placeholder" | "resultCount" | "defaultSortKey" | "defaultDirection" | "phoneFilters"> & {
  /** The page's own filter controls, shown in the panel under the sort. */
  filters?: ReactNode
  /** Buttons beside the search, usually a + for creating. */
  create?: ReactNode
  className?: string
}

const ICON_BUTTON = "relative flex size-11 shrink-0 items-center justify-center rounded-full text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** The header's slot, for the first list on the page that asks. Any other list keeps its search in place. */
function useSearchSlot() {
  const id = useId()
  const [slot, setSlot] = useState<HTMLElement | null>(null)

  useLayoutEffect(() => {
    let held: HTMLElement | null = null
    const read = () => {
      const found = document.getElementById(PHONE_SEARCH_SLOT)
      const next = found && (!found.dataset.owner || found.dataset.owner === id) ? found : null
      if (next === held) return
      if (next) next.dataset.owner = id
      held = next
      setSlot(next)
    }
    read()
    // The header comes and goes with the page, so follow it, and the list that holds it.
    const observer = new MutationObserver(read)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-owner"] })
    return () => {
      observer.disconnect()
      if (held?.dataset.owner === id) delete held.dataset.owner
    }
  }, [id])

  return slot
}

function Pills({ label, options, value, onChange }: PhoneFilterGroup) {
  return (
    <div role="group" aria-label={label}>
      <div className="text-[13px] leading-5 text-muted-foreground">{label}</div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-11 rounded-full border-[1.5px] px-4 text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              option.value === value ? "border-foreground" : "border-border",
            )}
          >
            {/* A span: the dashboard sets one text size on every button. */}
            <span className="block text-sm">{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** The sort as pills: one row when every order has its own name (Newest, Oldest, A-Z), otherwise what to sort by, then the order. */
function sortGroups({ sorts, sortKey, onSortKeyChange, direction, onDirectionChange }: Pick<MobileSearchBarProps, "sorts" | "sortKey" | "onSortKeyChange" | "direction" | "onDirectionChange">): PhoneFilterGroup[] {
  if (!sorts.length) return []
  const order = (sort: (typeof sorts)[number]) => {
    const up = { value: "asc", label: sort.ascLabel ?? "Ascending" }
    const down = { value: "desc", label: sort.descLabel ?? "Descending" }
    // Names read A to Z first; dates and numbers read from the top.
    return /^a\b/i.test(up.label) && sort.ascLabel !== undefined ? [up, down] : [down, up]
  }
  const labels = sorts.flatMap((sort) => [sort.ascLabel, sort.descLabel])
  if (sorts.length === 1 || (labels.every(Boolean) && new Set(labels).size === labels.length)) {
    return [{
      label: "Sort by",
      options: sorts.flatMap((sort) => order(sort).map((option) => ({ value: `${option.value}:${sort.value}`, label: option.label }))),
      value: `${direction}:${sortKey}`,
      onChange: (value) => {
        const split = value.indexOf(":")
        onDirectionChange(value.slice(0, split) as SortDirection)
        onSortKeyChange(value.slice(split + 1))
      },
    }]
  }
  const active = sorts.find((sort) => sort.value === sortKey) ?? sorts[0]
  return [
    { label: "Sort by", options: sorts.map(({ value, label }) => ({ value, label })), value: active.value, onChange: onSortKeyChange },
    { label: "Order", options: order(active), value: direction, onChange: (value) => onDirectionChange(value as SortDirection) },
  ]
}

/**
 * Phones: a search and a filter button in the page's header. Search turns the header into a field with Cancel;
 * filter opens a panel with the sort and filters. Where the header has no room for them, the field shows in place.
 */
export function MobileSearchBar({ query, onQueryChange, sorts, sortKey, onSortKeyChange, direction, onDirectionChange, placeholder = "Search", resultCount, defaultSortKey, defaultDirection, phoneFilters = [], filters, create, className }: MobileSearchBarProps) {
  const slot = useSearchSlot()
  const [searching, setSearching] = useState(false)
  const [filtering, setFiltering] = useState(false)
  const searchButton = useRef<HTMLButtonElement>(null)

  const sorting = sortGroups({ sorts, sortKey, onSortKeyChange, direction, onDirectionChange })
  const narrowed = phoneFilters.some((group) => group.value !== group.options[0]?.value)
  const hasPanel = sorting.length > 0 || phoneFilters.length > 0 || Boolean(filters)

  function reset() {
    if (defaultSortKey !== undefined) onSortKeyChange(defaultSortKey)
    if (defaultDirection) onDirectionChange(defaultDirection)
    phoneFilters.forEach((group) => { if (group.options[0]) group.onChange(group.options[0].value) })
  }

  function cancel() {
    onQueryChange("")
    setSearching(false)
    requestAnimationFrame(() => searchButton.current?.focus())
  }

  const field = (autoFocus: boolean) => (
    <input
      type="search"
      // Opened by tapping Search, so the keyboard should come up.
      autoFocus={autoFocus}
      value={query}
      onChange={(event) => onQueryChange(event.target.value)}
      onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur() }}
      placeholder={placeholder}
      aria-label={placeholder}
      className="h-11 min-w-0 flex-1 rounded-xl bg-muted px-3.5 text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
    />
  )

  const filterButton = hasPanel && (
    <button type="button" onClick={() => setFiltering(true)} aria-label={narrowed ? "Filters, on" : "Filters"} aria-haspopup="dialog" className={ICON_BUTTON}>
      <ListFilter className="size-5" aria-hidden="true" />
      {narrowed && <span className="absolute right-2 top-2 size-2 rounded-full bg-primary" aria-hidden="true" />}
    </button>
  )

  const panel = hasPanel && (
    <DialogPrimitive.Root open={filtering} onOpenChange={setFiltering}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="dashboard-body font-dashboard fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[20px] bg-card text-foreground outline-none data-[state=closed]:animate-out data-[state=closed]:duration-200 data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:duration-300 data-[state=open]:slide-in-from-bottom [&_*]:font-dashboard"
        >
          <div className="flex shrink-0 items-center justify-between px-6 pb-3 pt-5">
            <DialogPrimitive.Title className="text-lg! font-medium! tracking-normal!">Filters</DialogPrimitive.Title>
            <button type="button" onClick={reset} className="-mr-3 h-11 rounded-full px-3 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="text-[15px]">Reset</span></button>
          </div>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 pb-4">
            {[...sorting, ...phoneFilters].map((group) => <Pills key={group.label} {...group} />)}
            {filters && <div className="grid gap-3">{filters}</div>}
          </div>
          <div className="shrink-0 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <DialogPrimitive.Close className="h-12 w-full rounded-full bg-foreground text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
              <span className="text-[15px]">{resultCount === undefined ? "Show items" : `Show ${resultCount} item${resultCount === 1 ? "" : "s"}`}</span>
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )

  if (!slot) {
    return (
      <div data-mobile-search className={cn("flex items-center gap-1 pb-2", className)}>
        {field(false)}
        {filterButton}
        {create}
        {panel}
      </div>
    )
  }

  return createPortal(
    <div data-mobile-search className="flex items-center sm:hidden">
      {searching ? (
        // Covers the header's row: the title and its buttons come back on Cancel.
        <div role="search" className="absolute inset-0 z-10 flex items-center gap-1 bg-card max-md:px-[var(--phone-search-inset,0px)]">
          {field(true)}
          {filterButton}
          <button type="button" onClick={cancel} className="-mr-2 h-11 shrink-0 rounded-full px-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="text-[15px]">Cancel</span></button>
        </div>
      ) : (
        <>
          <button ref={searchButton} type="button" onClick={() => setSearching(true)} aria-label={placeholder} className={ICON_BUTTON}>
            <Search className="size-5" aria-hidden="true" />
          </button>
          {filterButton}
          {/* The page's own buttons drop their fill to sit with the icons. */}
          {create && <div className="flex items-center [&_button]:rounded-full [&_button]:bg-transparent [&_button]:text-foreground [&_button]:shadow-none [&_a]:rounded-full [&_a]:bg-transparent [&_a]:text-foreground [&_a]:shadow-none">{create}</div>}
        </>
      )}
      {panel}
    </div>,
    slot,
  )
}
