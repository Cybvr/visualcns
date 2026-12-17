import type { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

import { Footer } from "@/components/footer"
import { EditorialNewsSection } from "@/components/news-section"
import { PageHeading } from "@/components/page-heading"
import { Vs50EditionDetails } from "@/components/vs50-edition-details"
import { Vs50Header } from "@/components/vs50-header"
import { Vs50Methodology } from "@/components/vs50-methodology"
import { getBlogPosts } from "@/lib/blog"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { cn } from "@/lib/utils"
import { VS50_2017_COVER, VS50_2026_COVER, VS50_PER_CATEGORY, VS50_YEAR, vs50CategoriesFor } from "@/lib/vs50"
import { VS50_2017_SOURCE, vs50Year2017 } from "@/lib/vs50-2017"

import styles from "./mosaic-grid.module.css"
import { Vs50Grid2017, type Vs50Profile } from "./vs50-2017-grid"

type EditionParams = { params: Promise<{ year: string }> }
type Group = { slug?: string; title?: string; description?: string; profiles: (Vs50Profile | undefined)[] }

const currentCategories = vs50CategoriesFor(VS50_YEAR)

const editions = [
  {
    year: VS50_YEAR,
    title: `VS50 ${VS50_YEAR}`,
    description: "Celebrating the founders, builders, backers, operators and community leaders moving new companies forward.",
    socialImage: VS50_2026_COVER,
    mosaicGrid: true,
    sources: currentCategories.flatMap(({ honorees }) =>
      honorees.flatMap(({ name, sourceUrl }) => sourceUrl ? [{ name, url: sourceUrl }] : []),
    ),
    groups: currentCategories.map((category) => ({
      slug: category.slug,
      title: category.title,
      description: category.description,
      profiles: Array.from({ length: VS50_PER_CATEGORY }, (_, index) => {
        const honoree = category.honorees[index]
        return honoree && { ...honoree, role: `${honoree.role}, ${honoree.company}` }
      }),
    })),
  },
  {
    year: 2017,
    title: "VS50 2017: Young Creative Artists",
    description: "Our 2017 list looked at creative people who made their mark through street culture, film, art, fashion, photography and design, and whose work reached well beyond where they started.",
    intro: [
      "The creative industry is a sector that encompasses visual arts, crafts, paintings, sculptures, photography, publishing, music, dance, film, radio, fashion to architecture. It is one of the most rapidly growing sectors globally. Social media has allowed creators widen the reach of their message, various creative fields have consequently integrated with other forms of expression. Whether it be within art, blogging, design or fashion, having a clear creative vision is necessary in creating an authentic and consistent message amidst the rapidly changing and unpredictable nature of the internet.",
      "For 2017 we are pleased to offer up a closer, in-depth look at some of our industries top influencers and creatives. We reflect on the individuals, who not only made a significant impact in their respective circles but have been able to break stereotypical and geographical boundaries to make their mark globally. We will explore their creative processes, where they get the inspirations for original ideas, the challenges they face since they launched their brand and the things that has helped them improve over the years. We will also discuss how they see their respective labels evolving in the future and hint at upcoming collaborations",
      "The following list merits the achievements of futurists that have inspired us through street culture, film and art and pushed our imagination through design and creative content.",
    ],
    socialImage: VS50_2017_COVER,
    originalPost: VS50_2017_SOURCE,
    sources: vs50Year2017.flatMap((person) =>
      person.sourceUrl ? [{ name: person.name, url: person.sourceUrl }] : [],
    ),
    credits: "Jide Pinheiro, Ifeoma Chukwuogo, Ebere Okereke and Michael Isaac",
    groups: [{ profiles: vs50Year2017 }] satisfies Group[],
  },
]

export function generateStaticParams() {
  return editions.map(({ year }) => ({ year: String(year) }))
}

async function getEdition(params: EditionParams["params"]) {
  const { year } = await params
  const edition = editions.find((entry) => String(entry.year) === year)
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

function ProfileCard({ profile, number, mosaic }: { profile?: Vs50Profile; number: number; mosaic?: boolean }) {
  const label = String(number).padStart(2, "0")
  if (!profile) {
    return (
      <li className={cn(
        "flex flex-col bg-background",
        mosaic ? "p-2 md:p-3" : "min-h-48 rounded-lg border border-dashed border-border p-4",
      )}>
        <span className="font-mono text-xs text-muted-foreground">{label}</span>
        <p className="mt-auto text-sm font-medium text-muted-foreground">To be announced</p>
      </li>
    )
  }

  const body = (
    <>
      {profile.imageUrl && (
        <div className="relative aspect-square">
          <Image
            src={profile.imageUrl}
            alt={profile.name}
            fill
            sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 20vw"
            className="object-cover"
          />
        </div>
      )}
      <div className={cn("flex flex-1 flex-col", mosaic ? "p-2 md:p-3" : "p-4")}>
        <span className="font-mono text-xs text-muted-foreground">{label}</span>
        <p className="mt-2 font-semibold tracking-[-0.01em]">{profile.name}</p>
        {profile.role && <p className="mt-1 text-sm text-muted-foreground">{profile.role}</p>}
        {profile.note && <p className="mt-3 text-sm leading-6">{profile.note}</p>}
      </div>
    </>
  )

  return (
    <li className={cn("flex flex-col overflow-hidden bg-background", !mosaic && "rounded-lg")}>
      {profile.link ? (
        <a href={profile.link} target="_blank" rel="noreferrer" className="flex flex-1 flex-col">
          {body}
        </a>
      ) : body}
    </li>
  )
}

export default async function Vs50EditionPage({ params }: EditionParams) {
  const edition = await getEdition(params)
  const groups: Group[] = edition.groups

  return (
    <div className="min-h-screen">
      <Vs50Header
        links={editions.map(({ year }) => ({
          title: String(year),
          href: year === edition.year ? "#list" : `/vs50/${year}`,
        }))}
      />

      <main className="pt-16">
        <section className="px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl">
            <PageHeading title={edition.title} subtitle={edition.intro ? undefined : edition.description} />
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
                First published on the Visual blog on 11 April 2017.{" "}
                <a href={edition.originalPost} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">
                  Read the original post
                </a>
                {" "}Some profiles include work published after 2017.
              </p>
            )}
          </div>
        </section>

        <section id="list" className="scroll-mt-24 bg-secondary px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl space-y-20">
            {groups.map((group, groupIndex) => {
              const previousCount = groups.slice(0, groupIndex).reduce((total, previous) => total + previous.profiles.length, 0)

              return (
                <div key={group.slug ?? edition.year} id={group.slug} className="scroll-mt-24">
                  {group.title && (
                    <div className="mb-8">
                      <p className="mb-2 text-sm font-medium text-muted-foreground">
                        {String(previousCount + 1).padStart(2, "0")}–{String(previousCount + group.profiles.length).padStart(2, "0")}
                      </p>
                      <h2 className="font-bold">{group.title}</h2>
                      <p className="mt-2 max-w-2xl text-muted-foreground">{group.description}</p>
                    </div>
                  )}
                  {edition.mosaicGrid ? (
                    <ol start={previousCount + 1} className={styles.mosaic}>
                      {group.profiles.map((profile, index) => (
                        <ProfileCard key={index} profile={profile} number={previousCount + index + 1} mosaic />
                      ))}
                    </ol>
                  ) : (
                    <Vs50Grid2017 profiles={group.profiles} start={previousCount} />
                  )}
                </div>
              )
            })}
          </div>
        </section>

        <Vs50Methodology />

        <Vs50EditionDetails
          sources={edition.sources.length > 0 ? (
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
