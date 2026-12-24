import type { ReactNode } from "react"
import Script from "next/script"
import { MetaPixel } from "@/components/meta-pixel"
import { VisitBeacon } from "@/components/visit-beacon"

// Many of these pages list blog posts; refresh them so scheduled posts show up without a deploy.
export const revalidate = 300

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="marketing-surface">
      <Script src="https://www.googletagmanager.com/gtag/js?id=G-XMQJPMYVSW" strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-XMQJPMYVSW');
      `}</Script>
      <MetaPixel />
      <VisitBeacon />
      {children}
    </div>
  )
}
