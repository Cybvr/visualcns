import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"
import { PLANS_GROUP } from "@/lib/cart"
import { PricingContent } from "./pricing-content"

export const metadata: Metadata = publicPageMetadata({
  title: "Pricing",
  description: "Simple plans to help your business grow.",
  path: "/pricing",
})

/** Pricing is the do-it-yourself plans; Enterprise and Development live on /enterprise. */
export default function PricingPage() {
  return <PricingContent only={PLANS_GROUP} />
}
