"use client"

import { EllipsisVertical } from "lucide-react"
import { Fragment, useEffect, useState, type ComponentType, type ReactNode } from "react"

import { CompanyEmptyState } from "@/components/company/empty-state"
import { MOBILE_LIST_CARD } from "@/components/dashboard/compact-list-row"
import { useFilterBar, type SortDirection, type SortOption } from "@/components/dashboard/filter-bar"
import { GridCard, GridCardList, type GridCardProps } from "@/components/dashboard/grid-card"
import { hasItemActions, ItemActionsMenu, type ItemActions } from "@/components/dashboard/item-menu"
import { ListSkeleton } from "@/components/dashboard/list-search"
import { MobileDataCard, type MobileDataCardProps } from "@/components/dashboard/mobile-data-card"
import { TableFilterBar, type TableFilterBarProps } from "@/components/dashboard/table-filter-bar"
import { TableBulkBar } from "@/components/dashboard/table-bulk-bar"
import { PhoneListItem, ThumbnailListItem } from "@/components/dashboard/thumbnail-list-item"
import { useViewMode, ViewToggle, type ViewMode } from "@/components/dashboard/view-toggle"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useIsMobile } from "@/hooks/use-mobile"
import { useLongPress } from "@/hooks/use-long-press"
import { useRowSelection } from "@/hooks/use-row-selection"
import { formatTimestamp, tsToMillis } from "@/lib/timestamps"

/** What a row shows in list view. The icon, open action and menu come from the card. */
export type CollectionRow = Pick<MobileDataCardProps, "subtitle" | "description" | "trailing">

/** One column of a list shown as a table: a header and what each row shows under it. */
export type CollectionColumn<T> = {
  header: string
  cell: (item: T) => ReactNode
  align?: "left" | "right"
  className?: string
}

/** The standard menu for one item. Kept under this name for the lists that already use it. */
export type CollectionItemActions = ItemActions

/** The date every card and row shows: "Oct 16, 2026". */
export function collectionDate(value: unknown) {
  const label = formatTimestamp(value)
  return label === "—" ? undefined : label
}

/** The same date on a phone row, without the year when it's this one: "Nov 27". */
function phoneDate(value: unknown) {
  const label = collectionDate(value)
  const thisYear = `, ${new Date().getFullYear()}`
  return label?.endsWith(thisYear) ? label.slice(0, -thisYear.length) : label
}

/** A date's month, for filtering: "2026-10" sorts in order. */
function monthKey(value: unknown) {
  const time = tsToMillis(value)
  if (!time) return ""
  const day = new Date(time)
  return `${day.getFullYear()}-${String(day.getMonth()).padStart(2, "0")}`
}

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number)
  return new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", ...(year === new Date().getFullYear() ? {} : { year: "numeric" }) })
}

/** Months offered as pills before the rest fold into "Older". */
const MONTH_PILLS = 5

/**
 * The one list every page uses: the shared filter bar (search, sort, the
 * page's filters, the grid/list switch and New) on top, then cards or rows,
 * with the same empty state, menus, dates and loading placeholders everywhere.
 */
export function CollectionView<T>({
  items,
  getKey,
  searchFields,
  searchPlaceholder,
  viewKey,
  actions,
  createAction,
  filters,
  sorts,
  defaultSort,
  defaultDirection = "desc",
  loading = false,
  empty,
  card,
  gridItem,
  gridClassName,
  row,
  listItem,
  columns,
  tableClassName,
  before,
  cardsAfter,
  hasExtraCards = false,
  initialView = "grid",
  fixedView,
  listStyle = "compact",
  hideToolbar = false,
  className = "mt-5",
  onSearch,
  date,
  itemActions,
  selection,
  keepTableOnMobile = false,
  cardsOnMobile = false,
  hidePhoneThumbnail = false,
}: {
  items: T[]
  getKey: (item: T) => string
  /** Every string a row can be found by. */
  searchFields: (item: T) => Array<string | number | null | undefined>
  searchPlaceholder: string
  /** Remembers grid or list per page in this browser. */
  viewKey: string
  /** The page's own buttons, on the right of the filter bar. */
  actions?: ReactNode
  /** The filter bar's New button. */
  createAction?: TableFilterBarProps["createAction"]
  /** Controls that narrow the list, such as status pills, beside the view switch. */
  filters?: ReactNode
  /** How the list can be ordered. With none, items keep the order they came in. */
  sorts?: SortOption<T>[]
  defaultSort?: string
  defaultDirection?: SortDirection
  loading?: boolean
  empty: { icon: ComponentType<{ className?: string }>; title: string; description?: string; action?: ReactNode }
  /** The item as a card. Its icon, title, open action and menu are reused for the list row. */
  card: (item: T) => GridCardProps
  /** Optional tile for this collection's grid; list rows still use `card`. */
  gridItem?: (item: T) => ReactNode
  gridClassName?: string
  /** Extra text for the list row. Falls back to the card's subtitle. */
  row?: (item: T) => CollectionRow
  /** Optional complete list-row renderer for collections that need a richer compact layout. */
  listItem?: (item: T) => ReactNode
  /** Show the list as a table with these columns, each value in its own column. Phones keep the one-line rows. */
  columns?: CollectionColumn<T>[]
  /** Optional classes on the table element in column view (e.g. `table-fixed`). */
  tableClassName?: string
  /** Shown between the filter bar and the items, e.g. totals or a folder path. */
  before?: ReactNode
  /** More cards at the end of the grid, filtered by the search text. */
  cardsAfter?: (query: string) => ReactNode
  /** True when `cardsAfter` has anything, so the page doesn't count as empty. */
  hasExtraCards?: boolean
  initialView?: ViewMode
  /** Use one layout and hide the switch. */
  fixedView?: ViewMode
  /** The list can use compact data rows or media-first thumbnail rows. */
  listStyle?: "compact" | "thumbnail"
  /** Hide the filter bar while keeping the shared list. */
  hideToolbar?: boolean
  className?: string
  /** Hears the search text, for pages that step through the matching items elsewhere. */
  onSearch?: (query: string) => void
  /** When the item last changed. Shown on the right of its list row; cards show none. */
  date?: (item: T) => unknown
  /** The item's menu, built in the standard order. Used in place of the card's own `actions`. */
  itemActions?: (item: T) => CollectionItemActions
  /** Selection and confirmed bulk delete. Press and hold an item to start, then tap to add more; list rows also have checkboxes. */
  selection?: { noun: string; onDelete: (items: T[]) => Promise<void> }
  /** Keep column tables on phones when their cells contain selection controls. */
  keepTableOnMobile?: boolean
  /** On phones, show listItem as it is (such as post cards) instead of plain rows. */
  cardsOnMobile?: boolean
  hidePhoneThumbnail?: boolean
}) {
  const [savedView, setSavedView] = useViewMode(viewKey, initialView)
  // Phones in list view get one row per item: thumbnail, title and details, and a menu.
  const phone = useIsMobile()
  // Phones always get the list: no grid, and no switch between them.
  const view = fixedView ?? (phone ? "list" : savedView)
  // Every list sorts. Pages that pass no sorts get Name, plus Date when rows have one.
  const builtInSorts: SortOption<T>[] = [
    ...(date ? [{ value: "date", label: "Date", get: (item: T) => { const value = date(item); return value instanceof Date ? value.getTime() : typeof value === "number" ? value : typeof value === "string" ? Date.parse(value) || value : undefined }, ascLabel: "Oldest", descLabel: "Newest" }] : []),
    { value: "name", label: "Name", get: (item: T) => { const title = card(item).title; return typeof title === "string" || typeof title === "number" ? String(title).toLowerCase() : undefined }, ascLabel: "A-Z", descLabel: "Z-A" },
  ]
  const activeSorts = sorts && sorts.length ? sorts : builtInSorts
  // Phones filter by month and by image, each offered only when it would split the list.
  const [pickedMonth, setPickedMonth] = useState("any")
  const [pickedImage, setPickedImage] = useState("any")
  const months = phone && date ? Array.from(new Set(items.map((item) => monthKey(date(item))).filter(Boolean))).sort().reverse() : []
  const shownMonths = months.slice(0, MONTH_PILLS)
  const monthOptions = months.length > 1 ? [{ value: "any", label: "Any time" }, ...shownMonths.map((key) => ({ value: key, label: monthLabel(key) })), ...(months.length > MONTH_PILLS ? [{ value: "older", label: "Older" }] : [])] : []
  const month = monthOptions.some((option) => option.value === pickedMonth) ? pickedMonth : "any"
  const hasImage = (item: T) => Boolean(card(item).imageUrl)
  const mixedImages = phone && !hidePhoneThumbnail && items.some(hasImage) && !items.every(hasImage)
  const image = mixedImages ? pickedImage : "any"
  const phoneFilters = [
    ...(monthOptions.length ? [{ label: "Date", options: monthOptions, value: month, onChange: setPickedMonth }] : []),
    ...(mixedImages ? [{ label: "Image", options: [{ value: "any", label: "Any" }, { value: "with", label: "With image" }, { value: "without", label: "No image" }], value: image, onChange: setPickedImage }] : []),
  ]
  const narrowed = month === "any" && image === "any" ? items : items.filter((item) => {
    if (month !== "any") {
      const key = date ? monthKey(date(item)) : ""
      if (month === "older" ? !key || shownMonths.includes(key) : key !== month) return false
    }
    return image === "any" || hasImage(item) === (image === "with")
  })
  const { query, results, bar } = useFilterBar({ items: narrowed, search: searchFields, sorts: activeSorts, defaultSort: sorts && sorts.length ? defaultSort : date ? "date" : "name", defaultDirection: sorts && sorts.length ? defaultDirection : date ? "desc" : "asc" })
  const isEmpty = items.length === 0 && !hasExtraCards
  const selected = useRowSelection(results, getKey)
  const [deleting, setDeleting] = useState(false)
  // Custom list rows and thumbnail rows can't show selection, so holding only selects in the grid and compact list.
  const canSelect = Boolean(selection) && (phone || (view === "grid" ? !gridItem : listStyle === "compact" && !listItem))
  const selecting = canSelect && selected.selectedCount > 0
  const longPress = useLongPress(canSelect ? (id) => { if (!selected.isSelected(id)) selected.toggle(id) } : undefined)

  useEffect(() => {
    selected.clear()
  }, [view, selected.clear])

  async function deleteSelected() {
    if (!selection || deleting || selected.selectedCount === 0) return
    setDeleting(true)
    try {
      await selection.onDelete(results.filter((item) => selected.isSelected(getKey(item))))
      selected.clear()
    } catch (error) {
      console.error(`Couldn't delete selected ${selection.noun}s`, error)
    } finally {
      setDeleting(false)
    }
  }

  useEffect(() => {
    onSearch?.(query)
    // Only the text matters; callers pass inline functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  function cardFor(item: T): GridCardProps {
    const base = card(item)
    const id = getKey(item)
    return {
      ...base,
      ...(selecting && {
        href: undefined,
        onClick: () => selected.toggle(id),
        ariaLabel: `${selected.isSelected(id) ? "Deselect" : "Select"} ${typeof base.title === "string" ? base.title : selection?.noun ?? "item"}`,
      }),
      selected: canSelect ? selected.isSelected(id) : base.selected,
      selecting,
      // Cards show no date line when the page has dates; the date is for list rows.
      subtitle: date ? undefined : base.subtitle,
      actions: itemActions ? itemActions(item) : base.actions,
    }
  }

  return (
    <section className={className}>
      {!hideToolbar && (
        <TableFilterBar
          {...bar}
          placeholder={searchPlaceholder}
          phoneFilters={phoneFilters}
          mobileFilters={filters}
          controls={!phone && (filters || !fixedView) && (
            <>
              {filters}
              {!fixedView && <ViewToggle view={view} onChange={setSavedView} />}
            </>
          )}
          actions={actions}
          createAction={createAction}
        />
      )}
      {before}
      {selection && canSelect && !loading && results.length > 0 && (
        <TableBulkBar count={selected.selectedCount} noun={selection.noun} deleting={deleting} onClear={selected.clear} onDelete={() => void deleteSelected()} />
      )}
      {!phone && view === "list" && selection && canSelect && !loading && results.length > 0 && (
        <>
          <label className="flex min-h-12 items-center gap-3 border-b border-border px-3 text-sm text-muted-foreground">
            <Checkbox aria-label={`Select all ${selection.noun}s`} checked={selected.allSelected} indeterminate={selected.someSelected} onChange={selected.toggleAll} />
            {selected.selectedCount ? `${selected.selectedCount} selected` : `${results.length} ${selection.noun}${results.length === 1 ? "" : "s"}`}
          </label>
        </>
      )}
      {loading ? (
        <ListSkeleton view={view} count={4} toolbar={false} label={`Loading ${searchPlaceholder.replace(/^Search /, "")}`} />
      ) : isEmpty ? (
        <CompanyEmptyState {...empty} />
      ) : results.length === 0 && !(view === "grid" && cardsAfter && hasExtraCards) ? (
        <p className="px-3 py-8 text-center text-sm text-muted-foreground">{query.trim() ? "Nothing matches your search." : "Nothing matches these filters."}</p>
      ) : phone && view === "list" && !(keepTableOnMobile && columns) && !(cardsOnMobile && listItem) ? (
        <div className="flex flex-col">
          {results.map((item) => {
            const props = cardFor(item)
            const extra = row?.(item)
            const when = date ? phoneDate(date(item)) : undefined
            const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : undefined)
            const detail = text(extra?.subtitle) ?? text(props.subtitle)
            const id = getKey(item)
            return (
              <div key={id} className="contents select-none [-webkit-touch-callout:none]" {...longPress(id)}>
                <PhoneListItem
                  hideThumbnail={hidePhoneThumbnail}
                  title={props.title}
                  subtitle={[detail, when].filter(Boolean).join(" · ") || undefined}
                  preview={props.preview}
                  imageUrl={props.imageUrl}
                  imageAlt={props.imageAlt}
                  icon={props.placeholder ?? props.icon}
                  href={props.href}
                  onClick={props.onClick ? () => props.onClick?.() : undefined}
                  ariaLabel={props.ariaLabel}
                  actions={props.actions}
                  menuLabel={props.menuLabel}
                  selected={props.selected}
                />
              </div>
            )
          })}
          {cardsAfter?.(query)}
        </div>
      ) : view === "list" && columns ? (
        <Table className={["mt-2 text-sm", tableClassName].filter(Boolean).join(" ")}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((column) => (
                <TableHead key={column.header} className={[column.align === "right" ? "text-right" : "", column.className ?? ""].join(" ")}>{column.header}</TableHead>
              ))}
              {results.some((item) => hasItemActions(cardFor(item).actions)) && <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((item) => {
              const { onClick, ariaLabel, actions: menuActions, menuLabel = "More options" } = cardFor(item)
              const hasMenu = results.some((other) => hasItemActions(cardFor(other).actions))
              return (
                <TableRow
                  key={getKey(item)}
                  className={onClick ? "cursor-pointer" : undefined}
                  onClick={onClick ? () => onClick() : undefined}
                  onKeyDown={onClick ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onClick() } } : undefined}
                  tabIndex={onClick ? 0 : undefined}
                  aria-label={onClick ? ariaLabel : undefined}
                >
                  {columns.map((column) => (
                    <TableCell key={column.header} className={[column.align === "right" ? "text-right" : "", column.className ?? ""].join(" ")}>{column.cell(item)}</TableCell>
                  ))}
                  {hasMenu && (
                    <TableCell className="w-10 text-right" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                      {hasItemActions(menuActions) && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" aria-label={menuLabel} title={menuLabel} className="flex size-8 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                              <EllipsisVertical className="size-5" aria-hidden="true" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end"><ItemActionsMenu actions={menuActions} /></DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      ) : view === "grid" ? (
        <GridCardList className={gridClassName}>
          {results.map((item) => gridItem ? <Fragment key={getKey(item)}>{gridItem(item)}</Fragment> : (
            <div key={getKey(item)} className="contents select-none [-webkit-touch-callout:none]" {...longPress(getKey(item))}>
              <GridCard {...cardFor(item)} />
            </div>
          ))}
          {cardsAfter?.(query)}
        </GridCardList>
      ) : listStyle === "thumbnail" ? (
        <div className="space-y-3">
          {results.map((item) => {
            const { title, preview, imageUrl, imageAlt, icon, href, onClick, ariaLabel, actions: menuActions, menuLabel, subtitle } = cardFor(item)
            const extra = row?.(item)
            return (
              <ThumbnailListItem
                key={getKey(item)}
                title={title}
                preview={preview}
                imageUrl={imageUrl}
                imageAlt={imageAlt}
                icon={icon}
                subtitle={extra ? extra.subtitle : date ? undefined : subtitle}
                description={extra?.description}
                trailing={extra?.trailing !== undefined || date ? (
                  <span className="flex items-center justify-end gap-3">
                    {extra?.trailing}
                    {date ? collectionDate(date(item)) : null}
                  </span>
                ) : undefined}
                href={href}
                onClick={onClick ? () => onClick() : undefined}
                ariaLabel={ariaLabel}
                actions={menuActions}
                menuLabel={menuLabel}
              />
            )
          })}
        </div>
      ) : (
        // Custom rows sit in one rounded card on phones, like every other phone list.
        <div className={listItem && !(phone && cardsOnMobile) ? MOBILE_LIST_CARD : undefined}>
          {listItem ? results.map((item) => <Fragment key={getKey(item)}>{listItem(item)}</Fragment>) : results.map((item) => {
            const { title, icon, href, onClick, ariaLabel, actions: menuActions, menuLabel, subtitle } = cardFor(item)
            const extra = row?.(item)
            const id = getKey(item)
            const checked = selection ? selected.isSelected(id) : false
            const itemLabel = typeof title === "string" ? title : selection?.noun ?? "item"
            return (
              <div key={id} className="contents select-none [-webkit-touch-callout:none]" {...longPress(id)}>
              <MobileDataCard
                surface="list"
                variant="inline"
                iconShape="circle"
                icon={icon && <span className="flex [&_svg]:size-5">{icon}</span>}
                title={title}
                subtitle={extra ? extra.subtitle : date ? undefined : subtitle}
                description={extra?.description}
                // The date sits on the right when the page has one, after anything the row adds itself.
                trailing={extra?.trailing !== undefined || date ? (
                  <span className="flex items-center justify-end gap-3">
                    {extra?.trailing}
                    {date ? collectionDate(date(item)) : null}
                  </span>
                ) : undefined}
                href={selecting ? undefined : href}
                onClick={selecting ? (event) => selected.toggle(id, event.shiftKey) : onClick ? () => onClick() : undefined}
                ariaLabel={selecting ? `${checked ? "Deselect" : "Select"} ${itemLabel}` : ariaLabel}
                actions={menuActions}
                menuLabel={menuLabel}
                checkbox={selection ? {
                  checked,
                  onChange: () => selected.toggle(id),
                  label: `${checked ? "Deselect" : "Select"} ${itemLabel}`,
                } : undefined}
                selected={selection ? checked : undefined}
                pressed={selection ? checked : undefined}
              />
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
