import { ArrowLeft, ArrowRight } from "lucide-react"
import { publicPageMetadata } from "@/lib/public-page-metadata"

import Link from "next/link"
import Image from "next/image"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { getBlogCategories, getBlogPosts } from "@/lib/blog"

const PAGE_SIZE = 9

type BlogParams = { category?: string | string[]; page?: string | string[] }

function blogHref(category?: string, page = 1) {
  const params = new URLSearchParams()
  if (category) params.set("category", category)
  if (page > 1) params.set("page", String(page))
  return params.size ? `/blog?${params}` : "/blog"
}

function blogPage({ category, page }: BlogParams) {
  const posts = getBlogPosts()
  const categories = getBlogCategories()
  const active = categories.find((item) => item === category)
  const filtered = active ? posts.filter((post) => post.categories.includes(active)) : posts
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const requestedPage = typeof page === "string" && /^\d+$/.test(page) ? Number(page) : 1
  const currentPage = Math.min(pageCount, Math.max(1, requestedPage))
  const start = (currentPage - 1) * PAGE_SIZE
  return { active, categories, currentPage, pageCount, visible: filtered.slice(start, start + PAGE_SIZE) }
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<BlogParams> }) {
  const { active, currentPage } = blogPage(await searchParams)
  return publicPageMetadata({
    title: currentPage > 1 ? `VisualCNS Blog – Page ${currentPage}` : "VisualCNS Blog",
    description: "Ideas and stories about brands, software, products, and business from VisualCNS.",
    path: blogHref(active, currentPage),
  })
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<BlogParams>
}) {
  const { active, categories, currentPage, pageCount, visible } = blogPage(await searchParams)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-8 md:px-20 md:pt-32">
        <h1 className="mb-6 text-4xl tracking-[-0.03em] md:mb-8 md:text-5xl">Blog</h1>

        {/* One scrolling row on phones so the filters never push the posts off screen; wraps on wider screens. */}
        <nav aria-label="Blog categories" className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 md:mx-0 md:mb-12 md:flex-wrap md:overflow-visible md:px-0">
          <Link
            href="/blog"
            className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
              !active
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:border-primary hover:text-primary"
            }`}
          >
            All
          </Link>
          {categories.map((c) => (
            <Link
              key={c}
              href={blogHref(c)}
              className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                active === c
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:border-primary hover:text-primary"
              }`}
            >
              {c}
            </Link>
          ))}
        </nav>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((post) => (
            <Link key={post.slug} href={`/blog/${post.slug}`} className="block">
              <Card className="h-full gap-0 overflow-hidden bg-transparent p-0 text-left transition-colors hover:border-primary">
                {post.image ? (
                  <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                    <Image
                      src={post.image}
                      alt={post.imageAlt ?? post.title}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition-transform duration-300 hover:scale-[1.02]"
                      style={{ objectPosition: post.imagePosition }}
                    />
                  </div>
                ) : (
                  <div aria-hidden className="flex aspect-[16/10] items-center justify-center bg-muted">
                    <img src="/logoblue.svg" alt="" className="w-1/3 opacity-40" />
                  </div>
                )}
                <CardHeader className="px-0 py-6 text-left">
                  <p className="text-xs uppercase tracking-[0.14em] text-primary">
                    {post.categories.join(" · ")}
                  </p>
                  <CardTitle className="mt-2 text-base font-normal">{post.title}</CardTitle>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {post.date}
                    {post.readTime ? ` · ${post.readTime}` : null}
                  </p>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
        {pageCount > 1 && <nav aria-label="Blog pages" className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm">
          {currentPage > 1 && <Link href={blogHref(active, currentPage - 1)} rel="prev" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 hover:bg-muted">
            <ArrowLeft className="size-4" aria-hidden="true" /> Previous
          </Link>}
          <span className="text-muted-foreground tabular-nums">Page {currentPage} of {pageCount}</span>
          {currentPage < pageCount && <Link href={blogHref(active, currentPage + 1)} rel="next" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 hover:bg-muted">
            Next <ArrowRight className="size-4" aria-hidden="true" />
          </Link>}
        </nav>}
      </main>
      <Footer />
    </div>
  )
}
