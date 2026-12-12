import type { ReactNode } from "react"
import { MetaPixel } from "@/components/meta-pixel"
import { VisitBeacon } from "@/components/visit-beacon"

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="marketing-surface">
      <MetaPixel />
      <VisitBeacon />
      {children}
    </div>
  )
}
