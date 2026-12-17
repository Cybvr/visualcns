import type { Metadata } from "next"
import { cache } from "react"
import { ArrowRight } from "lucide-react"
import { notFound } from "next/navigation"

import { Footer } from "@/components/footer"
import { EditorialNewsSection } from "@/components/news-section"
import { PageHeading } from "@/components/page-heading"
import { Vs50EditionDetails } from "@/components/vs50-edition-details"
import { Vs50Header } from "@/components/vs50-header"
import { Vs50Methodology } from "@/components/vs50-methodology"
import { Vs50Share } from "@/components/vs50-share"
import { getBlogPosts } from "@/lib/blog"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { cn } from "@/lib/utils"
import { adminRestFirestore } from "@/lib/firebase-admin"
import { VS50_EDITION_YEARS } from "@/lib/vs50"

import { Vs50Grid2017, type Vs50Profile } from "./vs50-2017-grid"
import { Vs50MosaicTabs } from "./vs50-2026-grid"

type EditionParams = { params: Promise<{ year: string }> }
type Group = { slug?: string; title?: string; description?: string; profiles: (Vs50Profile | undefined)[] }

type Edition = {
  year: number
  title: string
  description: string
  socialImage: string
  groups: Group[]
  sources: { name: string; url: string }[]
  mosaicGrid?: boolean
  intro?: string[]
  originalPost?: string
  credits?: string
  photoCredits?: {
    name: string
    author: string
    sourceUrl: string
    license: string
    licenseUrl: string
  }[]
}

export const dynamic = "force-dynamic"

const readEdition = cache(async (year: string) => {
  const db = adminRestFirestore()
  const [snapshot] = await db.getAll(db.collection("vs50Editions").doc(year))
  return (snapshot.data() as Edition | undefined) ?? null
})

const smallBusinessFigures = [
  { value: "72.2%", description: "Reported that their business grew over the previous year." },
  { value: "26%", description: "Hired additional staff over the same period." },
  { value: "23%", description: "Accessed funding from a financial institution or investor." },
  { value: "14.7%", description: "Sold products or services outside Nigeria." },
]

async function getEdition(params: EditionParams["params"]) {
  const { year } = await params
  if (!VS50_EDITION_YEARS.some((editionYear) => String(editionYear) === year)) notFound()
  const edition = await readEdition(year)
  if (!edition) notFound()
  return edition
}

export async function generateMetadata({ params }: EditionParams): Promise<Metadata> {
  const edition = await getEdition(params)

  return publicPageMetadata({
    title: `${edition.title} | VisualCNS`,
    description: edition.description,
    path: `/vs50/${edition.year}`,
    image: edition.socialImage,
  })
}

export default async function Vs50EditionPage({ params }: EditionParams) {
  const edition = await getEdition(params)
  const groups: Group[] = edition.groups
  const showSmallBusinessFigures = edition.year === 2026

  return (
    <div className="min-h-screen">
      <Vs50Header
        links={VS50_EDITION_YEARS.map((year) => ({
          title: String(year),
          href: year === edition.year ? "#list" : `/vs50/${year}`,
        }))}
      />

      <main className="pt-16">
        <section className="px-4 py-20 sm:px-8 md:px-20">
          <div className={cn("mx-auto max-w-7xl", showSmallBusinessFigures && "grid gap-12 lg:grid-cols-2")}>
            <div>
              <PageHeading
                title={edition.mosaicGrid ? (
                  <span className="font-[family-name:var(--font-vs50-display)] text-5xl font-extrabold uppercase leading-[0.85] tracking-tight md:text-7xl">
                    {edition.title}
                  </span>
                ) : edition.title}
                subtitle={edition.intro ? undefined : edition.description}
              />
              {edition.intro && (
                <div className="mt-6 grid gap-5 text-base leading-7 text-muted-foreground md:grid-cols-2 md:gap-10">
                  <p>{edition.intro[0]}</p>
                  <div className="space-y-5">
                    {edition.intro.slice(1).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                  </div>
                </div>
              )}
              {edition.originalPost && (
                <p className="mt-6 text-sm text-muted-foreground">
                  {edition.year === 2017 && "First published on the Visual blog on 11 April 2017. "}
                  <a href={edition.originalPost} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">
                    {edition.year === 2017 ? "Read the original post" : "Explore the original Wix archive"}
                  </a>
                  {edition.year === 2017 && " Some profiles include work published after 2017."}
                </p>
              )}
              <Vs50Share path={`/vs50/${edition.year}`} title={edition.title} />
            </div>

            {showSmallBusinessFigures && (
              <section aria-labelledby="small-business-heading">
                <h2 id="small-business-heading" className="font-[family-name:var(--vs-font)] text-xl font-black leading-tight tracking-[-0.03em]">
                  The state of small business in Nigeria
                </h2>
                <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5">
                  {smallBusinessFigures.map(({ value, description }) => (
                    <div key={value} className="border-t border-border pt-3">
                      <dt className="font-[family-name:var(--vs-font)] text-4xl font-black leading-none tabular-nums tracking-[-0.04em] sm:text-5xl">{value}</dt>
                      <dd className="mt-1 text-sm leading-5 text-muted-foreground">{description}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 text-xs leading-5 text-muted-foreground">
                  Based on FATE Foundation’s August 2026 survey of 10,721 businesses across Nigeria. Most respondents were nano or micro enterprises.{" "}
                  <a href="https://thefateinstitute.org/soe2026/" className="underline underline-offset-4 hover:text-foreground">
                    Read the 2026 State of Entrepreneurship report
                  </a>
                </p>
                <a href="#list" className="mt-4 inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4">
                  Explore VS50 2026
                  <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </section>
            )}
          </div>
        </section>

        <section id="list" className="scroll-mt-24 bg-secondary px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl">
            {edition.mosaicGrid ? (
              <Vs50MosaicTabs groups={groups} />
            ) : (
              groups.map((group) => <Vs50Grid2017 key={edition.year} profiles={group.profiles} start={0} year={edition.year} />)
            )}
          </div>
        </section>

        <Vs50Methodology />

        <Vs50EditionDetails
          sources={edition.sources.length > 0 ? (
            <>
              <ul className="space-y-2">
                {edition.sources.map(({ name, url }) => (
                  <li key={name}>
                    <a
                      href={url}
                      className="[overflow-wrap:anywhere] underline underline-offset-4 hover:text-muted-foreground"
                      aria-label={`Source for ${name}: ${url}`}
                    >
                      {url}
                    </a>
                  </li>
                ))}
              </ul>
              {edition.photoCredits && edition.photoCredits.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-base font-semibold">Photo credits</h3>
                  <p className="mt-2 text-muted-foreground">Photos are cropped to fit the cards.</p>
                  <ul className="mt-3 space-y-2">
                    {edition.photoCredits.map(({ name, author, sourceUrl, license, licenseUrl }) => (
                      <li key={name}>
                        <a href={sourceUrl} className="underline underline-offset-4">{name}</a>
                        {" by "}{author}{" · "}
                        <a href={licenseUrl} className="underline underline-offset-4">{license}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : undefined}
          credits={edition.credits && <p>{edition.credits}</p>}
        />

        <div className="mx-auto max-w-7xl px-4 sm:px-8 md:px-20">
          <EditorialNewsSection posts={getBlogPosts()} productLabel="Changelog" />
        </div>
      </main>

      <Footer />
    </div>
  )
}
