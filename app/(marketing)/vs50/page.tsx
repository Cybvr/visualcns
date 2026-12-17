import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Footer } from "@/components/footer"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { Vs50Header } from "@/components/vs50-header"
import { Vs50Methodology } from "@/components/vs50-methodology"
import { adminRestFirestore } from "@/lib/firebase-admin"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { VS50_EDITION_YEARS, VS50_TOTAL, VS50_YEAR } from "@/lib/vs50"

import "./vs50.css"

export const revalidate = 300

const editionTitles: Record<number, string> = {
  [VS50_YEAR]: "Startup Game Changers",
  2019: "Creative Artists",
  2017: "Young Creative Artists",
}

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
  title: "VS50 | VisualCNS",
  description: "VS50 celebrates 50 game changers in startup businesses: the founders, builders, backers, operators and community leaders moving new companies forward.",
  path: "/vs50",
  image: "/vs50/logo.png",
})

export default async function Vs50Page() {
  const db = adminRestFirestore()
  const collection = db.collection("vs50Editions")
  const snapshots = await db.getAll(...VS50_EDITION_YEARS.map((year) => collection.doc(String(year))))
  const editions = snapshots.map((snapshot, index) => ({
    year: VS50_EDITION_YEARS[index],
    title: editionTitles[VS50_EDITION_YEARS[index]],
    image: snapshot.get("socialImage") as string,
  }))
  return (
    <div className="min-h-screen">
      <Vs50Header
        links={editions.map(({ year }) => ({ title: String(year), href: `/vs50/${year}` }))}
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
              <Link href={`/vs50/${VS50_YEAR}#list`}>View {VS50_YEAR} List</Link>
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
                <Link href={`/vs50/${VS50_YEAR}#list`}>View {VS50_YEAR} List</Link>
              </Button>
            </div>
          </div>
        </section>

        <section id="list" aria-labelledby="editions" className="scroll-mt-24 bg-secondary px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl">
            <h2 id="editions" className="mb-8 font-bold">VS50 editions</h2>
            <ul className="grid gap-4 sm:grid-cols-2">
              {editions.map((edition) => (
                <li key={edition.year}>
                  <Link
                    href={`/vs50/${edition.year}`}
                    className="group block overflow-hidden rounded-lg bg-background focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    <div className={`relative overflow-hidden bg-black ${edition.year === 2019 ? "aspect-[964/444]" : "aspect-video"}`}>
                      <Image
                        src={edition.image}
                        alt=""
                        unoptimized
                        fill
                        sizes="(max-width: 639px) 100vw, 50vw"
                        className="object-contain motion-safe:transition-transform motion-safe:group-hover:scale-105"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-4 p-5">
                      <div>
                        <h3 className="text-lg font-semibold">VS50 {edition.year}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">{edition.title}</p>
                      </div>
                      <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <Vs50Methodology />
      </main>

      <Footer />
    </div>
  )
}
