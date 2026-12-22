"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"

import { useFlow } from "@/components/company/sections/marketing-flow"
import { ListSearch, useListSearch } from "@/components/dashboard/list-search"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { VideoThumbnail } from "@/components/ui/video-thumbnail"
import { AUTOMATION_CONTENT, isOfferedContent, type AutomationContentType } from "@/lib/automations"
import { getInvoicesByCompanyId } from "@/lib/billing"
import { watchCustomers } from "@/lib/customers"
import { watchLeads } from "@/lib/leads"
import { getProjectsByCompanyId } from "@/lib/projects"
import { invoiceIsOpen } from "@/lib/invoice-reminders"
import { invoiceListAmount } from "@/lib/money"
import { watchProducts } from "@/lib/store/live"
import { cn } from "@/lib/utils"

/** One thing an automation can work on, whatever its type. */
export type ContentItem = {
  id: string
  title: string
  detail: string
  image?: string
  video?: string
  /** Finished, e.g. a paid invoice. Shown if it was chosen, but not offered. */
  done?: boolean
}

/** The company's own items of one type. Null while loading. */
export function useContentItems(companyId: string, type: AutomationContentType) {
  const [loaded, setLoaded] = useState<{ key: string; items: ContentItem[] } | null>(null)
  const [failedKey, setFailedKey] = useState("")
  const key = `${companyId}:${type}`
  // Audiences are kept in Marketing.
  const { flow, error: flowError } = useFlow()

  useEffect(() => {
    let active = true
    const show = (items: ContentItem[]) => {
      if (!active) return
      setFailedKey("")
      setLoaded({ key, items })
    }
    const fail = (error: unknown) => {
      console.error("Error loading what an automation can work on:", error)
      if (active) setFailedKey(key)
    }
    let stop: (() => void) | undefined
    if (type === "leads") {
      stop = watchLeads((rows) => show(rows.map((row) => ({ id: row.id, title: row.name || row.company || row.email || "Unnamed lead", detail: [row.company, row.stage].filter(Boolean).join(" · "), done: row.stage === "won" || row.stage === "lost" }))), fail)
    } else if (type === "customers") {
      stop = watchCustomers(companyId, (rows) => show(rows.map((row) => ({ id: row.id, title: row.name || row.email || "Unnamed customer", detail: row.name ? row.email : "" }))), fail)
    } else if (type === "campaigns" || type === "projects") {
      // Automations are projects too, but never something an automation works on.
      getProjectsByCompanyId(companyId).then((rows) => show(rows.filter((row) => !row.automation).map((row) => ({ id: row.id, title: row.title || "Untitled", detail: row.status, done: row.status === "done" })))).catch(fail)
    } else if (type === "products") {
      stop = watchProducts({ companyId }, false, (rows) => show(rows.map((row) => ({ id: row.id, title: row.title || "Untitled product", detail: row.status, image: row.image || undefined }))), fail)
    } else if (type === "invoices") {
      getInvoicesByCompanyId(companyId).then((rows) => show(rows.map((row) => {
        const open = invoiceIsOpen(row)
        return {
          id: row.id,
          title: [row.invoiceNumber, row.title].filter(Boolean).join(" · ") || "Untitled invoice",
          detail: `${invoiceListAmount(row)}${open ? "" : " · Closed"}`,
          done: !open,
        }
      }))).catch(fail)
    } else if (type === "everything") {
      show([])
    }
    return () => { active = false; stop?.() }
  }, [companyId, key, type])

  if (type === "audiences") {
    const items = !flow ? null : (flow.audiences ?? []).map((audience): ContentItem => ({ id: audience.id, title: audience.name, detail: audience.offer }))
    return { items, failed: Boolean(flowError) }
  }
  return { items: loaded?.key === key ? loaded.items : null, failed: failedKey === key }
}

function Thumbnail({ item }: { item: ContentItem }) {
  if (!item.image && !item.video) return null
  return (
    <span className="h-10 w-16 shrink-0 overflow-hidden rounded-md bg-muted sm:w-28">
      {item.video
        ? <VideoThumbnail src={item.video} />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={item.image} alt="" loading="lazy" className="size-full object-cover" />}
    </span>
  )
}

/** The soft rounded field used across automation settings. */
export const softField = "h-12 w-full rounded-xl border border-border bg-muted/50 px-4 text-base shadow-none md:text-sm"

/**
 * What an automation works with: a type, then everything of that type or only the
 * ones chosen. `ids` is undefined for everything, and [] for nothing.
 */
export function AutomationContentPicker({ companyId, type, ids, onType, onIds }: {
  companyId: string
  type: AutomationContentType
  ids: string[] | undefined
  /** Left out when a template already chose the type. */
  onType?: (type: AutomationContentType) => void
  onIds: (ids: string[] | undefined) => void
}) {
  const { items, failed } = useContentItems(companyId, type)
  const [choosing, setChoosing] = useState(false)
  const { label, plural, singular } = AUTOMATION_CONTENT[type]
  const total = items?.filter((item) => !item.done).length
  const chips = (ids ?? []).map((id) => items?.find((item) => item.id === id) ?? { id, title: `This ${singular} is no longer available`, detail: "" })
  const segment = (active: boolean) => cn(
    "h-10 flex-1 rounded-lg text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
    active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
  )

  return (
    <div className="space-y-3">
      {onType && (
        <Select value={type} onValueChange={(value) => onType(value as AutomationContentType)}>
          <SelectTrigger aria-label="Content" className={softField}>
            <span className="min-w-0 flex-1 truncate text-left text-foreground">{label}</span>
            {total !== undefined && type !== "everything" && <span className="shrink-0 text-muted-foreground">{total} {total === 1 ? "item" : "items"}</span>}
          </SelectTrigger>
          <SelectContent>
            {Object.entries(AUTOMATION_CONTENT).filter(([key]) => isOfferedContent(key as AutomationContentType) || key === type).map(([key, item]) => <SelectItem key={key} value={key}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      )}

      {type === "everything" ? null : <>
      <div role="radiogroup" aria-label={`Which ${plural}`} className="flex gap-1 rounded-xl bg-muted p-1">
        <button type="button" role="radio" aria-checked={!ids} className={segment(!ids)} onClick={() => onIds(undefined)}>All</button>
        <button type="button" role="radio" aria-checked={Boolean(ids)} className={segment(Boolean(ids))} onClick={() => { if (!ids) onIds([]) }}>Selected</button>
      </div>

      {failed && !items ? (
        <p role="alert" className="text-destructive">Couldn&apos;t load {plural}</p>
      ) : !ids ? (
        <p className="text-muted-foreground" aria-live="polite">{total === undefined ? `All ${plural}` : `All ${total} ${plural}`}</p>
      ) : (
        <>
          <p className="text-muted-foreground" aria-live="polite">{ids.length}{total !== undefined ? ` of ${total}` : ""} selected</p>
          {chips.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {chips.map((item) => (
                <li key={item.id} className="flex max-w-full items-center gap-1 rounded-full bg-muted py-1.5 pl-4 pr-1.5 text-foreground">
                  <span className="min-w-0 truncate">{item.title}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => onIds(ids.filter((id) => id !== item.id))}
                    className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            disabled={!items}
            onClick={() => setChoosing(true)}
            className="flex h-12 w-full items-center justify-center rounded-xl border border-dashed border-border text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            Select {plural}
          </button>
          {ids.length === 0 && <p className="text-muted-foreground">None selected</p>}
        </>
      )}
      </>}
      {choosing && items && (
        <ChooseDialog
          title={`Select ${plural}`}
          label={label}
          plural={plural}
          items={items.filter((item) => !item.done || ids?.includes(item.id))}
          chosen={ids ?? []}
          onClose={() => setChoosing(false)}
          onDone={(next) => { onIds(next); setChoosing(false) }}
        />
      )}
    </div>
  )
}

function ChooseDialog({ title, label, plural, items, chosen, onClose, onDone }: {
  title: string
  label: string
  plural: string
  items: ContentItem[]
  chosen: string[]
  onClose: () => void
  onDone: (ids: string[]) => void
}) {
  // Anything deleted since it was chosen drops out here.
  const [picked, setPicked] = useState(() => chosen.filter((id) => items.some((item) => item.id === id)))
  const { query, setQuery, results } = useListSearch(items, (item) => [item.title, item.detail])
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          
        </DialogHeader>
        {items.length > 0 && <ListSearch value={query} onChange={setQuery} placeholder={`Search ${plural}`} />}
        <ul aria-label={label} className="-mx-2 max-h-[50vh] overflow-y-auto text-sm">
          {results.map((item) => (
            <li key={item.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/50">
                <Checkbox checked={picked.includes(item.id)} onChange={(event) => setPicked(event.currentTarget.checked ? [...picked, item.id] : picked.filter((id) => id !== item.id))} />
                <Thumbnail item={item} />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-foreground">{item.title}</span>
                  {item.detail && <span className="block truncate text-xs text-muted-foreground">{item.detail}</span>}
                </span>
              </label>
            </li>
          ))}
          {!results.length && <li className="px-2 py-6 text-center text-muted-foreground">{items.length ? `No ${plural} match your search.` : `You don't have any ${plural} yet.`}</li>}
        </ul>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="button" disabled={!picked.length} onClick={() => onDone(picked)}>{picked.length ? `Use ${picked.length} selected` : "Use selected"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
