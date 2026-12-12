import { notFound, permanentRedirect } from "next/navigation"

import { PRICING_TAB_ALIASES, PRICING_TABS } from "@/lib/cart"
import { CompanyPricing } from "../company-pricing"

/** A company's pricing tab with its own address, e.g. /dashboard/acme/pricing/development. */
export default async function CompanyPricingTabPage({ params }: { params: Promise<{ clientSlug: string; tab: string }> }) {
  const { clientSlug, tab } = await params
  // Old addresses, e.g. /pricing/sites, now live on the plans tab.
  if (PRICING_TAB_ALIASES[tab]) permanentRedirect(`/dashboard/${encodeURIComponent(clientSlug)}/pricing/${PRICING_TAB_ALIASES[tab]}`)
  if (!PRICING_TABS[tab]) notFound()
  return <CompanyPricing tab={tab} />
}
