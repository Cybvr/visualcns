"use client"

import { useEffect, useRef, useState } from "react"

import { useCompanyPage } from "@/components/company/company-page-context"
import { GmailPlugin } from "@/components/company/gmail-plugin"
import { GoogleWebsitePlugin } from "@/components/company/google-website-plugin"
import { GoogleWorkspacePlugin } from "@/components/company/google-workspace-plugin"
import { MetaAdsPlugin } from "@/components/company/meta-ads-plugin"
import { MyAiPlugin } from "@/components/company/my-ai-plugin"
import { OwnKeysPlugin } from "@/components/company/own-keys-plugin"
import { PLUGIN_SLOTS, PluginSlotsContext } from "@/components/company/plugin-row"
import { SocialPlugins } from "@/components/company/social-plugins"

const SECTIONS = [
  { key: "connected", title: "Connected" },
  { key: "available", title: "Available plugins" },
]

/**
 * The services a company has connected, or can. Each plugin loads on its own and
 * puts its row in a fixed slot of the "Connected" or "Available plugins" card, so the order
 * stays the same whichever loads first. A card with no rows is hidden.
 */
export function PluginsView() {
  const { canSeeVisitors, company } = useCompanyPage()
  const root = useRef<HTMLDivElement>(null)
  const [targets, setTargets] = useState<Record<string, HTMLElement>>({})

  useEffect(() => {
    const found: Record<string, HTMLElement> = {}
    root.current?.querySelectorAll<HTMLElement>("[data-slot]").forEach((element) => { found[element.dataset.slot!] = element })
    setTargets(found)
  }, [])

  return (
    <div ref={root} className="flex w-full flex-col gap-8 pb-8 pt-1">
      {SECTIONS.map((section) => (
        <section key={section.key} aria-labelledby={`plugins-${section.key}`} className="[&:not(:has([role=listitem]))]:hidden">
          <h2 id={`plugins-${section.key}`} className="px-1 surface-caption text-muted-foreground">{section.title}</h2>
          <div role="list" className="mt-3 overflow-hidden rounded-3xl border border-border bg-card">
            {PLUGIN_SLOTS.map((slot) => <div key={slot} data-slot={`${section.key}:${slot}`} className="contents" />)}
          </div>
        </section>
      ))}
      <PluginSlotsContext.Provider value={targets}>
        <GoogleWebsitePlugin service="ga4" />
        {/* The mailbox, Google listing and social accounts are for the company's own people and VisualCNS. */}
        {canSeeVisitors && <>
          <GmailPlugin />
          <GoogleWorkspacePlugin key={`${company.id}:drive`} service="drive" />
          <GoogleWorkspacePlugin key={`${company.id}:calendar`} service="calendar" />
          <SocialPlugins />
          <MetaAdsPlugin />
          <MyAiPlugin />
          <OwnKeysPlugin />
        </>}
      </PluginSlotsContext.Provider>
    </div>
  )
}
