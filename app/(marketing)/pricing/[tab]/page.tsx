import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"

import { PRICING_TAB_ALIASES, PRICING_TABS } from "@/lib/cart"
import { publicPageMetadata } from "@/lib/public-page-metadata"

type Props = { params: Promise<{ tab: string }> }

export function generateStaticParams() {
  return Object.keys(PRICING_TABS).map((tab) => ({ tab }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tab } = await params
  const group = PRICING_TABS[tab]
  if (!group) return {}
  return publicPageMetadata({ title: `${group} pricing`, description: `VisualCNS ${group} pricing.`, path: `/pricing/${tab}` })
}

/**
 * The old per-tab addresses. Pricing is now the one plans page at /pricing, and
 * the Enterprise plans and Development work moved to /enterprise.
 */
export default async function PricingTabPage({ params }: Props) {
  const { tab } = await params
  const alias = PRICING_TAB_ALIASES[tab]
  if (alias === "enterprise" || tab === "enterprise" || tab === "development") permanentRedirect("/enterprise")
  if (alias || tab === "plans") permanentRedirect("/pricing")
  notFound()
}
