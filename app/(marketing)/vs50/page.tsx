import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Footer } from "@/components/footer"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { Vs50Header } from "@/components/vs50-header"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { VS50_PER_CATEGORY, VS50_TOTAL, VS50_YEAR, vs50CategoriesFor, type Vs50Honoree } from "@/lib/vs50"

import "./vs50.css"

const categories = vs50CategoriesFor(VS50_YEAR)

/** Photos scattered around the hero. Positions are kept clear of the centred headline. */
const HERO_PHOTOS = [
  { src: "/services/ai-design.png", left: "14%", top: "13%", width: 13, max: 10, ratio: "1 / 1" },
  { src: "/services/brand-design.png", left: "46%", top: "11%", width: 10, max: 7, ratio: "1 / 1" },
  { src: "/services/crm-relationship-design.png", left: "70%", top: "21%", width: 12, max: 10, ratio: "4 / 3" },
  { src: "/services/campaign-content-design.png", left: "-3%", top: "28%", width: 12, max: 8, ratio: "3 / 4" },
  { src: "/images/pass/use-cases/events.webp", left: "87%", top: "40%", width: 15, max: 13, ratio: "4 / 3" },
  { src: "/services/visualcns-ventures.png", left: "-4%", top: "52%", width: 10, max: 7, ratio: "3 / 4" },
  { src: "/images/sites-owner-reviewing-website.png", left: "92%", top: "61%", width: 11, max: 9, ratio: "1 / 1" },
  { src: "/services/product-experience-design.png", left: "9%", top: "71%", width: 21, max: 14, ratio: "1 / 1" },
  { src: "/images/pass/use-cases/head-offices.webp", left: "35%", top: "79%", width: 22, max: 14, ratio: "1 / 1" },
  { src: "/images/pass/use-cases/factories.webp", left: "63%", top: "77%", width: 21, max: 13, ratio: "1 / 1" },
]

export const metadata: Metadata = publicPageMetadata({
  title: `VS50 ${VS50_YEAR} | VisualCNS`,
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
      <Vs50Header
        year={VS50_YEAR}
        links={[
          { title: String(VS50_YEAR), href: "#list" },
          { title: "2017", href: "/vs50/2017" },
        ]}
      />

      <main>
        <section className="relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-secondary px-4 pt-16">
          <div aria-hidden="true">
            {HERO_PHOTOS.map((photo, index) => (
              <div
                key={photo.src}
                className="vs50-float absolute overflow-hidden rounded-lg shadow-sm"
                style={{
                  left: photo.left,
                  top: photo.top,
                  width: `min(${photo.width}vw, ${photo.max}rem)`,
                  aspectRatio: photo.ratio,
                  animationDelay: `${index * -1.3}s`,
                }}
              >
                <Image src={photo.src} alt="" fill sizes="(max-width: 768px) 25vw, 14rem" className="object-cover" priority={index < 4} />
              </div>
            ))}
          </div>

          <div className="relative z-10 max-w-2xl text-center">
            <h1 className="text-balance text-4xl font-normal leading-[1.1] tracking-tight md:text-6xl">
              Celebrating {VS50_TOTAL} game changers in <span className="text-muted-foreground">startup businesses</span>
            </h1>
            <Button asChild size="lg" variant="outline" className="mt-8 bg-background">
              <Link href="#list">See the list</Link>
            </Button>
          </div>
        </section>

        <section className="px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl">
            <PageHeading
              title={`About VS50 ${VS50_YEAR}`}
              subtitle="VS50 is our yearly list of 50 people who are changing the way startups are started and grown. Each year we choose ten people in each of five groups, based on the difference their work has made to other businesses."
            />
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="#list">See the list</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/contact">Nominate someone</Link>
              </Button>
            </div>
          </div>
        </section>

        <section id="list" className="scroll-mt-24 bg-secondary px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl space-y-20">
            {categories.map((category, categoryIndex) => (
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
