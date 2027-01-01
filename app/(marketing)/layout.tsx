import type { ReactNode } from "react"
import { Figtree } from "next/font/google"
import { CookieConsent } from "@/components/cookie-consent"
import { VisitBeacon } from "@/components/visit-beacon"

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" })

// Many of these pages list blog posts; refresh them so scheduled posts show up without a deploy.
export const revalidate = 300

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`marketing-surface ${figtree.variable} ${figtree.className}`}>
      <VisitBeacon />
      {children}
      <CookieConsent />
    </div>
  )
}
