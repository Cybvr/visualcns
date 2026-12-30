import { GuideShelf, guideSlugs, checkSlug } from "@/components/guide-shelf"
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
  const filtered = active ? posts.filter((post) => post.categories.includes(active)) : posts.filter(post => !guideSlugs.includes(post.slug) && post.slug !== checkSlug)
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const requestedPage = typeof page === "string" && /^\d+$/.test(page) ? Number(page) : 1
  const currentPage = Math.min(pageCount, Math.max(1, requestedPage))
  const start = (currentPage - 1) * PAGE_SIZE
  return { posts, active, categories, currentPage, pageCount, visible: filtered.slice(start, start + PAGE_SIZE) }
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<BlogParams> }) {
  const { active, currentPage } = blogPage(await searchParams)
  return publicPageMetadata({
    title: currentPage > 1 ? `VisualCNS Blog – Page ${currentPage}` : "Small business tools and guides | VisualCNS Blog",
    description: "Free tools and practical guides for small businesses. Check your local visibility, respond to reviews and make your website easier to use.",
    path: blogHref(active, currentPage),
  })
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<BlogParams>
}) {
  const { posts, active, categories, currentPage, pageCount, visible } = blogPage(await searchParams)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-8 md:px-20 md:pt-32">
        <p className="mb-2 font-semibold text-primary">VisualCNS Blog</p>
        <h1 className="mb-6 tracking-tight md:mb-8">{active ?? (currentPage === 1 ? "Free tools & guides" : "All articles")}</h1>
        {!active && currentPage === 1 && <>
          <GuideShelf posts={posts} />
          <h2 className="mb-5 mt-14">More from the blog</h2>
        </>}

        {/* One scrolling row, so the pills never stack on small screens. */}
        <nav
          aria-label="Blog categories"
          className="-mx-4 mb-10 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 md:mx-0 md:mb-12 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {[undefined, ...categories].map((c) => (
            <Link
              key={c ?? "all"}
              href={blogHref(c)}
              aria-current={active === c ? "page" : undefined}
              className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors ${
                active === c
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:border-primary"
              }`}
            >
              {c ?? "All"}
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
                <CardHeader className="px-5 py-6 text-left">
                  <p className="type-caption text-primary">
                    {post.categories.join(" · ")}
                  </p>
                  <CardTitle className="mt-2">{post.title}</CardTitle>
                  <p className="mt-3 type-caption text-muted-foreground">
                    {post.updated ? "Updated " + post.updated : post.date}
                    {post.readTime ? ` · ${post.readTime}` : null}
                  </p>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
        {pageCount > 1 && <nav aria-label="Blog pages" className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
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
