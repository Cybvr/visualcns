import { publicPageMetadata } from "@/lib/public-page-metadata"
import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = publicPageMetadata({
  title: "Gaia — Build apps and websites by chatting",
  description:
    "Describe what you want and Gaia builds it: web apps, websites, online stores, dashboards and portfolios, live in minutes. No code.",
  path: "/ngai",
})

export default function GaiaLayout({ children }: { children: ReactNode }) {
  return children
}
