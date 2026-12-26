import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { publicPageMetadata } from "@/lib/public-page-metadata"
import { getSolutions } from "@/lib/solutions"

export const metadata = publicPageMetadata({
  title: "Solutions | VisualCNS",
  description: "Solutions built for SMBs, AEO Teams, Content Teams, Agencies, and Brand Teams.",
  path: "/solutions",
})

export default function SolutionsPage() {
  const solutions = getSolutions()

  return (
    <div className="min-h-screen">
      <Header />
      <main className="px-12 pb-24 pt-32 md:px-20">
        <div className="mx-auto max-w-7xl">
          <p className="text-muted-foreground">Solutions</p>
          <h1 className="mt-5 max-w-4xl text-balance">
            Built for how your team works.
          </h1>
          <div className="mt-16 grid gap-5 md:grid-cols-2">
            {solutions.map((solution) => (
              <Link
                key={solution.slug}
                href={`/solutions/${solution.slug}`}
                className="group rounded-[2rem] border border-border p-7"
              >
                <h2>{solution.name}</h2>
                <p className="mt-4 text-muted-foreground">{solution.description}</p>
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
