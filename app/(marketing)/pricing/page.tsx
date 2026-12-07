import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"
import { PricingContent } from "./pricing-content"

export const metadata: Metadata = publicPageMetadata({
  title: "Pricing",
  description: "Simple plans to help your business grow.",
  path: "/pricing",
})

export default function PricingPage() {
  return <PricingContent />
}
