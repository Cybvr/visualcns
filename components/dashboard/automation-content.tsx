"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"

import { useFlow } from "@/components/company/sections/marketing-flow"
import { ListSearch, useListSearch } from "@/components/dashboard/list-search"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { VideoThumbnail } from "@/components/ui/video-thumbnail"
import { AUTOMATION_CONTENT, type AutomationContentType } from "@/lib/automations"
import { getInvoicesByCompanyId } from "@/lib/billing"
import { creativeStatus, watchCompanyCampaignCreatives } from "@/lib/campaign-creatives"
import { watchCustomers } from "@/lib/customers"
import { invoiceIsOpen } from "@/lib/invoice-reminders"
import { invoiceListAmount } from "@/lib/money"
import { watchProducts } from "@/lib/store/live"

/** One thing an automation can work on, whatever its type. */
type ContentItem = {
  id: string
  title: string
  detail: string
  image?: string
  video?: string
  /** Finished, e.g. a paid invoice. Shown if it was chosen, but not offered. */
  done?: boolean
}

/** The company's own items of one type. Null while loading. */
function useContentItems(companyId: string, type: AutomationContentType) {
  const [loaded, setLoaded] = useState<{ key: string; items: ContentItem[] } | null>(null)
  const [failedKey, setFailedKey] = useState("")
  const key = `${companyId}:${type}`
  // Ads and audiences are kept in Marketing.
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
    if (type === "posts") {
      stop = watchCompanyCampaignCreatives(companyId, (rows) => show(rows
        .filter((row) => row.type === "text" && row.kind !== "media")
        .map((row) => ({
          id: row.id,
          title: row.title || row.body?.trim().split("\n")[0] || "Untitled post",
          detail: creativeStatus(row),
          image: row.mediaType === "video" ? undefined : row.mediaUrl,
          video: row.mediaType === "video" ? row.mediaUrl : undefined,
        }))), fail)
    } else if (type === "customers") {
      stop = watchCustomers(companyId, (rows) => show(rows.map((row) => ({ id: row.id, title: row.name || row.email || "Unnamed customer", detail: row.name ? row.email : "" }))), fail)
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
      })), fail)
    }
    return () => { active = false; stop?.() }
  }, [companyId, key, type])

  if (type === "ads" || type === "audiences") {
    const items = !flow ? null : type === "ads"
      ? (flow.ads ?? []).map((ad): ContentItem => ({ id: ad.id, title: ad.headline || "Untitled ad", detail: flow.audiences?.find((item) => item.id === ad.audienceId)?.name ?? "", image: ad.image }))
      : (flow.audiences ?? []).map((audience): ContentItem => ({ id: audience.id, title: audience.name, detail: audience.offer }))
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

/**
 * What an automation works on: a type, then everything of that type or only the
 * ones chosen. `ids` is undefined for everything, and [] for nothing.
 */
export function AutomationContentPicker({ companyId, type, ids, onType, onIds }: {
  companyId: string
  type: AutomationContentType
  ids: string[] | undefined
  onType: (type: AutomationContentType) => void
  onIds: (ids: string[] | undefined) => void
}) {
  const { items, failed } = useContentItems(companyId, type)
  const [choosing, setChoosing] = useState(false)
  // An unticked row stays in view until it is removed, so it can be ticked again.
  const [listed, setListed] = useState<string[]>(ids ?? [])
  const { label, plural, singular } = AUTOMATION_CONTENT[type]
  const rows = ids ? listed.map((id) => items?.find((item) => item.id === id) ?? { id, title: `This ${singular} is no longer available`, detail: "" }) : []

  function choose(next: string[] | undefined) {
    setListed(next ?? [])
    onIds(next)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="automation-content">What should this automation work on?</Label>
        <Select value={type} onValueChange={(value) => { setListed([]); onType(value as AutomationContentType) }}>
          <SelectTrigger id="automation-content" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(AUTOMATION_CONTENT).map(([key, item]) => <SelectItem key={key} value={key}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground" aria-live="polite">{ids ? `${ids.length} selected` : `All ${plural}`}</p>
          <div className="flex items-center gap-2">
            {ids && <Button type="button" variant="ghost" size="sm" onClick={() => choose(undefined)}>Use all</Button>}
            <Button type="button" variant="outline" size="sm" disabled={!items} onClick={() => setChoosing(true)}>Choose {plural}</Button>
          </div>
        </div>
        {failed && !items ? (
          <p role="alert" className="mt-2 text-destructive">Your {plural} couldn&apos;t be loaded.</p>
        ) : ids && !items ? (
          <div className="mt-2 h-12 animate-pulse rounded-md bg-muted/50" role="status" aria-label={`Loading ${plural}`} />
        ) : rows.length > 0 && (
          <ul className="mt-2 divide-y divide-border border-b border-border">
            {rows.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-2">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <Checkbox
                    checked={ids?.includes(item.id) ?? false}
                    onChange={(event) => onIds(event.currentTarget.checked ? [...(ids ?? []), item.id] : (ids ?? []).filter((id) => id !== item.id))}
                  />
                  <Thumbnail item={item} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-foreground">{item.title}</span>
                    {item.detail && <span className="block truncate text-xs text-muted-foreground">{item.detail}</span>}
                  </span>
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${item.title}`}
                  title="Remove"
                  onClick={() => { setListed(listed.filter((id) => id !== item.id)); onIds((ids ?? []).filter((id) => id !== item.id)) }}
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {ids?.length === 0 && <p className="mt-2 text-muted-foreground">Nothing is selected, so this automation has nothing to do.</p>}
      </div>
      {choosing && items && (
        <ChooseDialog
          title={`Choose ${plural}`}
          label={label}
          plural={plural}
          items={items.filter((item) => !item.done || ids?.includes(item.id))}
          chosen={ids ?? []}
          onClose={() => setChoosing(false)}
          onDone={(next) => { choose(next); setChoosing(false) }}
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
          <DialogDescription>The automation will only work on the ones you tick.</DialogDescription>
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
