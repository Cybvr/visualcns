"use client"

import Link from "next/link"
import { useEffect, useState } from "react"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useAuth } from "@/components/auth-provider"
import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { EditAdDialog, useFlow } from "@/components/company/sections/marketing-flow"
import { PostCard } from "@/components/dashboard/post-card"
import { Button } from "@/components/ui/button"
import type { Ad } from "@/lib/marketing-flow"

/**
 * The company's ads, listed under a campaign's Ads tab, on the same card as the
 * rest of the queue. Ads are written for an audience in Marketing, so they are
 * company-wide; this shows the list its Ads page keeps.
 */
export function CampaignAds() {
  const { flow, act, error } = useFlow()
  const agent = useOptionalAgent()
  const companyPage = useOptionalCompanyPage()
  const { user, appUser } = useAuth()
  const [editing, setEditing] = useState<Ad | null>(null)

  const profileName = appUser?.displayName || user?.displayName || "Your profile"
  const profileAvatar = appUser?.photoURL || user?.photoURL

  if (error) return <p className="py-6 text-sm text-destructive">{error}</p>
  if (!flow) return <div className="h-32 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />

  const ads = flow.ads ?? []
  const audienceOf = (ad: Ad) => flow.audiences?.find((item) => item.id === ad.audienceId)?.name

  return (
    <div className="space-y-3">
      {ads.length === 0 ? (
        <div className="rounded-xl border border-border p-5">
          <p className="text-sm font-medium text-foreground">No ads yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Ads written for this automation will show here.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={() => agent?.setOpen(true)}>Write ads with Ngai</Button>
            {companyPage && (
              <Button asChild type="button" size="sm" variant="outline">
                <Link href={companyPage.sectionHref("ads")}>Open Ads</Link>
              </Button>
            )}
          </div>
        </div>
      ) : (
        ads.map((ad) => (
          <PostCard
            key={ad.id}
            brand={{ name: profileName, logoUrl: profileAvatar ?? undefined }}
            onEdit={() => setEditing(ad)}
            onDelete={() => void act({ action: "remove", step: "ads", id: ad.id })}
            post={{
              title: ad.headline || "Untitled ad",
              caption: ad.text,
              mediaUrl: ad.image,
              mediaType: "image",
              status: (
                <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
                  {ad.cta || "Learn more"}
                </span>
              ),
              meta: audienceOf(ad),
            }}
          />
        ))
      )}

      {editing && (
        <EditAdDialog ad={editing} flow={flow} act={act} open onOpenChange={(open) => { if (!open) setEditing(null) }} />
      )}
    </div>
  )
}

/** Reports how many ads the company has, for the tab's count. */
export function CampaignAdsCount({ onChange }: { onChange: (count: number) => void }) {
  const { flow } = useFlow()
  useEffect(() => { onChange(flow?.ads?.length ?? 0) }, [flow, onChange])
  return null
}
