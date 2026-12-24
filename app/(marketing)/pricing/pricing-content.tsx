import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PageHeading } from "@/components/page-heading"
import { PricingView } from "@/components/pricing-view"

export function PricingContent({ only }: { only?: string }) {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pb-20 pt-32">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-8 md:px-20">
          <PageHeading title="Pricing" subtitle="Everything you need to grow your business." />

          {/* Leave a small gap below the floating site header. */}
          <PricingView cartHref="/cart" freeHref="/signup" basePath="/pricing" only={only} stickyTop="top-[82px] md:top-[90px]" />
        </div>
      </main>
      <Footer />
    </div>
  )
}
