import type { Metadata } from "next"
import Image from "next/image"

import { Footer } from "@/components/footer"
import { PageHeading } from "@/components/page-heading"
import { Vs50Header } from "@/components/vs50-header"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { VS50_YEAR } from "@/lib/vs50"
import { VS50_2017_SOURCE, vs50Year2017 } from "@/lib/vs50-2017"

export const metadata: Metadata = publicPageMetadata({
  title: "VS50 2017 | VisualCNS",
  description: "VS50 2017: young creative artists in street culture, film, art, fashion and design.",
  path: "/vs50/2017",
})

export default function Vs50Year2017Page() {
  return (
    <div className="min-h-screen">
      <Vs50Header
        links={[
          { title: String(VS50_YEAR), href: `/vs50/${VS50_YEAR}` },
          { title: "2017", href: "#list" },
        ]}
      />

      <main className="pt-16">
        <section className="px-4 py-20 sm:px-8 md:px-20">
          <div className="mx-auto max-w-7xl">
            <PageHeading title="VS50 2017: Young Creative Artists" />
            <div className="mt-6 grid gap-5 text-base leading-7 text-muted-foreground md:grid-cols-2 md:gap-10">
              <p>
                The creative industry is a sector that encompasses visual arts, crafts, paintings, sculptures, photography, publishing, music, dance, film, radio, fashion to architecture. It is one of the most rapidly growing sectors globally. Social media has allowed creators widen the reach of their message, various creative fields have consequently integrated with other forms of expression. Whether it be within art, blogging, design or fashion, having a clear creative vision is necessary in creating an authentic and consistent message amidst the rapidly changing and unpredictable nature of the internet.
              </p>
              <div className="space-y-5">
                <p>
                  For 2017 we are pleased to offer up a closer, in-depth look at some of our industries top influencers and creatives. We reflect on the individuals, who not only made a significant impact in their respective circles but have been able to break stereotypical and geographical boundaries to make their mark globally. We will explore their creative processes, where they get the inspirations for original ideas, the challenges they face since they launched their brand and the things that has helped them improve over the years. We will also discuss how they see their respective labels evolving in the future and hint at upcoming collaborations
                </p>
                <p>
                  The following list merits the achievements of futurists that have inspired us through street culture, film and art and pushed our imagination through design and creative content.
                </p>
              </div>
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              First published on the Visual blog on 11 April 2017.{" "}
              <a href={VS50_2017_SOURCE} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">
                Read the original post
              </a>
              {" "}Some profiles include work published after 2017.
            </p>
          </div>
        </section>

        <section id="list" className="scroll-mt-24 bg-secondary px-4 py-20 sm:px-8 md:px-20">
          <ol className="mx-auto grid max-w-7xl grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {vs50Year2017.map((person, index) => (
              <li key={person.name} className="flex flex-col overflow-hidden rounded-lg bg-background">
                <div className="relative aspect-square">
                  <Image
                    src={person.imageUrl}
                    alt={person.name}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <span className="font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                  <p className="mt-2 font-semibold tracking-[-0.01em]">{person.name}</p>
                  {person.role && <p className="mt-1 text-sm text-muted-foreground">{person.role}</p>}
                  {person.note && <p className="mt-3 text-sm leading-6">{person.note}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="px-4 py-12 sm:px-8 md:px-20" aria-labelledby="sources">
          <div className="mx-auto max-w-7xl">
            <h2 id="sources" className="text-2xl font-semibold tracking-tight">Sources</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {vs50Year2017.map((person) => person.sourceUrl && (
                <li key={person.name}>
                  <a
                    href={person.sourceUrl}
                    className="[overflow-wrap:anywhere] underline underline-offset-4 hover:text-muted-foreground"
                    aria-label={`Source for ${person.name}: ${person.sourceUrl}`}
                  >
                    {person.sourceUrl}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="px-4 py-12 sm:px-8 md:px-20" aria-labelledby="credits">
          <div className="mx-auto max-w-7xl">
            <h2 id="credits" className="text-2xl font-semibold tracking-tight">CREDITS</h2>
            <p className="mt-4 text-sm">Jide Pinheiro, Ifeoma Chukwuogo, Ebere Okereke and Michael Isaac</p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
