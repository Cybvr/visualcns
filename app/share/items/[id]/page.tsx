import type { Metadata } from "next"

import { ItemPreview } from "@/components/social/item-preview"
import { loadShare } from "@/lib/server/marketing-shares"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Shared with you", robots: { index: false, follow: false } }

/** An email, post or ad whose link anyone can open. No login. */
export default async function SharedItemPage({ params }: { params: Promise<{ id: string }> }) {
  const item = await loadShare((await params).id)
  if (!item) return <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4"><p className="text-muted-foreground">This link is no longer available.</p></main>
  return (
    <main className="dashboard-body min-h-screen bg-muted/30 px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-xl">
        <ItemPreview item={item} />
        <p className="mt-6 text-center surface-caption">Shared by VisualHQ</p>
      </div>
    </main>
  )
}
