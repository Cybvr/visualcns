"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { GmailPlugin } from "@/components/company/gmail-plugin"
import { GoogleAdsPlugin } from "@/components/company/google-ads-plugin"
import { GoogleWebsitePlugin } from "@/components/company/google-website-plugin"
import { GoogleWorkspacePlugin } from "@/components/company/google-workspace-plugin"
import { LIBRARY_GRID, LIBRARY_ICON } from "@/components/company/library-grid"
import { MetaAdsPlugin } from "@/components/company/meta-ads-plugin"
import { PLUGIN_SLOTS, PluginSlotsContext } from "@/components/company/plugin-row"
import { SocialPlugins } from "@/components/company/social-plugins"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const SECTIONS = [
  { key: "connected", title: "Active" },
  { key: "available", title: "Available" },
]

/** The longest one slow plugin can hold back the rest. */
const SETTLE_MS = 4000

/**
 * The services a company has connected, or can. Each plugin loads on its own and
 * puts its row in a fixed slot of the "Active" or "Available" grid, so the order
 * stays the same whichever loads first. A grid with no rows is hidden, and both are
 * until the first load is done, so rows don't jump from one to the other.
 */
export function PluginsView({ query = "" }: { query?: string }) {
  const { canSeeVisitors, company } = useCompanyPage()
  const root = useRef<HTMLDivElement>(null)
  const [targets, setTargets] = useState<Record<string, HTMLElement>>({})
  const [attention, setAttention] = useState<Record<string, ReactNode>>({})
  const [showing, setShowing] = useState(false)
  const icons = Object.entries(attention)
  // Once the last one is sorted out, the full list comes back.
  const onlyAttention = showing && icons.length > 0

  const onAttention = useCallback((id: string, icon: ReactNode | null) => {
    setAttention(({ [id]: _, ...others }) => icon === null ? others : { ...others, [id]: icon })
  }, [])

  const [settled, setSettled] = useState(false)
  const loading = useRef(new Set<string>())
  const onLoading = useCallback((id: string, on: boolean) => {
    if (on) { loading.current.add(id); return }
    loading.current.delete(id)
    // Checked a moment later, as one plugin can hand over from one loading row to another.
    window.setTimeout(() => { if (!loading.current.size) setSettled(true) })
  }, [])
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const found: Record<string, HTMLElement> = {}
    root.current?.querySelectorAll<HTMLElement>("[data-plugin-slot]").forEach((element) => { found[element.dataset.pluginSlot!] = element })
    setTargets(found)
  }, [])

  return (
    <div ref={root} className="group/plugins @container flex w-full flex-col gap-8 pb-8 pt-1">
      {!settled && (
        <div className={LIBRARY_GRID} aria-busy="true" aria-label="Loading plugins">
          {Array.from({ length: 6 }, (_, index) => <div key={index} className="py-2"><Skeleton className="h-11 w-full rounded-lg" /></div>)}
        </div>
      )}
      {settled && icons.length > 0 && (
        <div className="flex items-center gap-3 rounded-lg bg-muted px-4 py-3">
          <span className="flex shrink-0 -space-x-2" aria-hidden="true">
            {icons.slice(0, 3).map(([id, icon]) => <span key={id} className={cn(LIBRARY_ICON, "size-9")}>{icon}</span>)}
          </span>
          <p className="min-w-0 flex-1 text-foreground">{icons.length === 1 ? "1 plugin needs a look" : `${icons.length} plugins need a look`}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowing(!onlyAttention)}>{onlyAttention ? "Show all" : "Show"}</Button>
        </div>
      )}
      {SECTIONS.map((section) => (
        <section key={section.key} aria-labelledby={`plugins-${section.key}`} className={settled ? "[&:not(:has([role=listitem]))]:hidden" : "hidden"}>
          <h3 id={`plugins-${section.key}`} className="text-foreground">{section.title}</h3>
          <div role="list" className={cn(LIBRARY_GRID, "mt-2")}>
            {PLUGIN_SLOTS.map((slot) => <div key={slot} data-plugin-slot={`${section.key}:${slot}`} className="contents" />)}
          </div>
        </section>
      ))}
      {query && <p className="py-8 text-center text-muted-foreground group-has-[[role=listitem]]/plugins:hidden">No plugins match your search.</p>}
      <PluginSlotsContext.Provider value={{ targets, query, onlyAttention, onAttention, settled, onLoading }}>
        <GoogleWebsitePlugin service="ga4" />
        {/* The mailbox, Google listing and social accounts are for the company's own people and VisualCNS. */}
        {canSeeVisitors && <>
          <GmailPlugin />
          <GoogleWorkspacePlugin key={`${company.id}:drive`} service="drive" />
          <GoogleWorkspacePlugin key={`${company.id}:calendar`} service="calendar" />
          <SocialPlugins />
          <MetaAdsPlugin />
          <GoogleAdsPlugin key={`${company.id}:googleads`} />
        </>}
      </PluginSlotsContext.Provider>
    </div>
  )
}
