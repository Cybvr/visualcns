import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { VS50_PER_CATEGORY, VS50_TOTAL, vs50Categories, type Vs50Honoree } from "@/lib/vs50"

export const metadata: Metadata = publicPageMetadata({
  title: "VS50 | VisualCNS",
  description: "VS50 celebrates 50 game changers in startup businesses: the founders, builders, backers, operators and community leaders moving new companies forward.",
  path: "/vs50",
})

function HonoreeCard({ honoree, number }: { honoree?: Vs50Honoree; number: number }) {
  const label = String(number).padStart(2, "0")

  if (!honoree) {
    return (
      <li className="flex min-h-48 flex-col rounded-lg border border-dashed border-border bg-background p-6">
        <span className="font-mono text-sm text-muted-foreground">{label}</span>
        <p className="mt-auto text-base font-medium text-muted-foreground">To be announced</p>
      </li>
    )
  }

  const body = (
    <>
      <div className="flex items-center justify-between gap-4">
        <span className="font-mono text-sm text-muted-foreground">{label}</span>
        {honoree.imageUrl && (
          <Image src={honoree.imageUrl} alt="" width={96} height={96} className="size-12 rounded-full object-cover" />
        )}
      </div>
      <div className="mt-auto pt-8">
        <p className="text-lg font-semibold tracking-[-0.01em]">{honoree.name}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {honoree.role}, {honoree.company}
        </p>
        <p className="mt-4 text-sm leading-6">{honoree.note}</p>
      </div>
    </>
  )

  return (
    <li className="flex min-h-48 flex-col rounded-lg bg-background p-6">
      {honoree.link ? (
        <a href={honoree.link} target="_blank" rel="noreferrer" className="flex h-full flex-col">
          {body}
        </a>
      ) : (
        body
      )}
    </li>
  )
}

export default function Vs50Page() {
  return (
    <div className="min-h-screen">
      <Header />

      <main>
        <section className="px-4 pb-20 pt-32 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl">
            <p className="mb-4 font-mono text-[0.6875rem] uppercase tracking-[0.24em] text-muted-foreground">VS50</p>
            <PageHeading
              title={`Celebrating ${VS50_TOTAL} game changers in startup businesses`}
              subtitle="VS50 recognises the people changing how new companies start, grow and last. Fifty names across five groups, chosen for the difference their work has made."
            />
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="#list">See the list</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/contact">Nominate someone</Link>
              </Button>
            </div>

            <nav aria-label="VS50 groups" className="mt-12 flex flex-wrap gap-2">
              {vs50Categories.map((category) => (
                <Link
                  key={category.slug}
                  href={`#${category.slug}`}
                  className="rounded-full border border-border px-4 py-2 text-sm hover:bg-secondary"
                >
                  {category.title}
                </Link>
              ))}
            </nav>
          </div>
        </section>

        <section id="list" className="scroll-mt-24 bg-secondary px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl space-y-20">
            {vs50Categories.map((category, categoryIndex) => (
              <div key={category.slug} id={category.slug} className="scroll-mt-24">
                <div className="mb-8">
                  <p className="mb-2 text-sm font-medium text-muted-foreground">
                    {String(categoryIndex * VS50_PER_CATEGORY + 1).padStart(2, "0")}–
                    {String((categoryIndex + 1) * VS50_PER_CATEGORY).padStart(2, "0")}
                  </p>
                  <h2 className="font-bold">{category.title}</h2>
                  <p className="mt-2 max-w-2xl text-muted-foreground">{category.description}</p>
                </div>

                <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {Array.from({ length: VS50_PER_CATEGORY }, (_, index) => (
                    <HonoreeCard
                      key={index}
                      honoree={category.honorees[index]}
                      number={categoryIndex * VS50_PER_CATEGORY + index + 1}
                    />
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        <section className="px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl text-center">
            <h2 className="mb-4 font-bold">Know someone who belongs on VS50?</h2>
            <p className="mx-auto mb-8 max-w-xl text-muted-foreground">
              Tell us who they are and what they changed. We read every nomination.
            </p>
            <Button size="lg" asChild>
              <Link href="/contact">
                Nominate someone
                <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
