import type { ReactNode } from "react"

/** Shared full-width header and scrolling body for admin records. */
export function AdminDetailPage({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <main className="flex w-full min-w-0 flex-col lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <header className="sticky top-0 z-30 mb-5 shrink-0 bg-card px-4 pt-4 print:hidden sm:px-6 lg:static">
        {header}
      </header>
      <div className="min-h-0 min-w-0 flex-1 px-4 pb-16 sm:px-6 lg:overflow-y-auto">
        {children}
      </div>
    </main>
  )
}
