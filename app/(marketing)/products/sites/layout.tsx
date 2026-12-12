import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = publicPageMetadata({
  title: "VisualCNS Sites",
  description:
    "Build a business website your way: start with a template, make it your own, and publish when you are ready. AI assistance is optional. Included in every Enterprise plan.",
  path: "/products/sites",
})

export default function SitesLayout({ children }: { children: ReactNode }) {
  return children
}
