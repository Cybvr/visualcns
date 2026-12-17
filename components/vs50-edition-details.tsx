import type { ReactNode } from "react"

export function Vs50EditionDetails({
  sources,
  credits,
}: {
  sources?: ReactNode
  credits?: ReactNode
}) {
  return (
    <>
      <section id="sources" aria-labelledby="sources-heading" className="px-4 py-12 sm:px-8 md:px-20">
        <div className="mx-auto max-w-7xl">
          <h2 id="sources-heading" className="text-2xl font-semibold tracking-tight">Sources</h2>
          <div className="mt-4 text-sm">
            {sources ?? <p className="text-muted-foreground">To be announced</p>}
          </div>
        </div>
      </section>
      <section id="credits" aria-labelledby="credits-heading" className="px-4 py-12 sm:px-8 md:px-20">
        <div className="mx-auto max-w-7xl">
          <h2 id="credits-heading" className="text-2xl font-semibold tracking-tight">Credits</h2>
          <div className="mt-4 text-sm">
            {credits ?? <p className="text-muted-foreground">To be announced</p>}
          </div>
        </div>
      </section>
    </>
  )
}
