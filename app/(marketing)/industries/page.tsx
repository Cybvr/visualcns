import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { industries } from "@/lib/industry-pages"

export const metadata = publicPageMetadata({
  title: "Industries | VisualCNS",
  description: "See how Gaia finds potential customers and prepares marketing campaigns for your industry.",
  path: "/industries",
})

export default function IndustriesPage() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="px-4 pb-24 pt-32 md:px-20">
        <div className="mx-auto max-w-7xl">
          <h1 className="max-w-4xl text-balance">
            Industries we serve
          </h1>
          <div className="mt-16 grid gap-5 md:grid-cols-2">
            {industries.map((industry) => (
              <Link
                key={industry.slug}
                href={`/industries/${industry.slug}`}
                className="group rounded-[2rem] border border-border p-7"
              >
                <h2>{industry.name}</h2>
                <p className="mt-4 text-muted-foreground">{industry.description}</p>
                <ArrowUpRight className="mt-8 size-7 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
              </Link>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
