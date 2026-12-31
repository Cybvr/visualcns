import { ArrowLeft, ArrowRight } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { industries } from "@/lib/industry-pages"
import { publicPageMetadata } from "@/lib/public-page-metadata"

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return industries.map(({ slug }) => ({ slug }))
}

async function getIndustry(params: Props["params"]) {
  const { slug } = await params
  const industry = industries.find((item) => item.slug === slug)
  if (!industry) notFound()
  return industry
}

export async function generateMetadata({ params }: Props) {
  const { name, slug, description } = await getIndustry(params)
  return publicPageMetadata({
    title: `${name} | VisualCNS`,
    description,
    path: `/industries/${slug}`,
  })
}

export default async function IndustryDetailPage({ params }: Props) {
  const { name, headline, description, sections, prompts, closing } = await getIndustry(params)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main>
        <section className="bg-foreground text-background">
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-36 md:px-8 md:pb-24 md:pt-44">
            <Link href="/industries" className="inline-flex items-center gap-2 opacity-70 hover:opacity-100">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Industries
            </Link>
            <p className="mt-8 type-caption">{name}</p>
            <h1 className="mt-3 max-w-4xl text-balance">{headline}</h1>
            <p className="mt-6 max-w-2xl opacity-80">{description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-background px-6 text-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-background"
              >
                Get started <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/pricing"
                className="opacity-85 underline-offset-4 hover:underline"
              >
                Explore pricing
              </Link>
            </div>
          </div>
        </section>
        <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-4 py-16 md:grid-cols-2 md:px-8 md:py-24">
          {sections.map(([heading, body]) => (
            <section key={heading} className="border-t border-border pt-6">
              <h2 className="text-balance">{heading}</h2>
              <p className="mt-4 text-muted-foreground">{body}</p>
            </section>
          ))}
        </div>
        <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 md:grid-cols-3 md:px-8">
          <h2>Ask Gaia</h2>
          <ul className="space-y-3 md:col-span-2">
            {prompts.map((prompt) => (
              <li key={prompt} className="w-fit rounded-2xl bg-muted px-5 py-3">{prompt}</li>
            ))}
          </ul>
        </section>
        <section className="px-4 pb-16 md:px-8">
          <div className="mx-auto max-w-6xl rounded-3xl bg-foreground px-6 py-14 text-center text-background">
            <h2>{closing}</h2>
            <p className="mx-auto mt-4 max-w-xl opacity-80">
              Share your website or describe your business. Gaia will research your market and prepare your first campaign.
            </p>
            <Link href="/signup" className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-background px-6 text-foreground hover:opacity-90">
              Get started <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
