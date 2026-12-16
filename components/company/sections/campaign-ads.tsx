"use client"

import Link from "next/link"
import { useEffect } from "react"

import { useOptionalAgent } from "@/components/agent/agent-context"
import { useOptionalCompanyPage } from "@/components/company/company-page-context"
import { useFlow } from "@/components/company/sections/marketing-flow"
import { AdPostCard } from "@/components/company/sections/marketing-cards"
import { Button } from "@/components/ui/button"

/**
 * The company's ads, listed under a campaign's Ads tab, on the same card as the
 * rest of the queue. Ads are written for an audience in Marketing, so they are
 * company-wide; this shows the list its Ads page keeps.
 */
export function CampaignAds() {
  const { flow, act, error } = useFlow()
  const agent = useOptionalAgent()
  const companyPage = useOptionalCompanyPage()

  if (error) return <p className="py-6 text-sm text-destructive">{error}</p>
  if (!flow) return <div className="h-32 w-full animate-pulse rounded-xl bg-muted/50" aria-busy="true" />

  const ads = flow.ads ?? []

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
        ads.map((ad, index) => <AdPostCard key={ad.id} ad={ad} index={index} flow={flow} act={act} />)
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
