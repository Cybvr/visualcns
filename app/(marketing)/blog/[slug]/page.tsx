import { VisibilityCheck } from "@/components/visibility-check"
import { checkSlug } from "@/components/guide-shelf"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft, ArrowUpRight } from "lucide-react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { getBlogPostBySlug, getBlogPosts } from "@/lib/blog"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = getBlogPostBySlug(slug)
  if (!post) return {}
  return publicPageMetadata({
    title: `${post.title} | VisualCNS`,
    description: post.excerpt,
    path: `/blog/${slug}`,
    ...(post.image ? { image: post.image } : {}),
  })
}

// Rendered per request so a scheduled post opens the moment it is due, with no cached 404.
export const dynamic = "force-dynamic"

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = getBlogPostBySlug(slug)
  if (!post) notFound()

  const relatedPosts = getBlogPosts()
    .filter((candidate) => candidate.slug !== post.slug)
    .sort((a, b) => {
      const aMatch = a.categories.some((category) => post.categories.includes(category))
      const bMatch = b.categories.some((category) => post.categories.includes(category))
      return Number(bMatch) - Number(aMatch)
    })
    .slice(0, 5)

  const byline = post.author === post.source ? post.author : `${post.author} · ${post.source}`

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="mx-auto max-w-7xl px-6 pb-24 pt-32 sm:px-12 md:px-20">
        <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-20">
          <article>
            <Link href="/blog" className="inline-flex items-center gap-2 type-caption text-muted-foreground transition-colors hover:text-primary">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Blog
            </Link>

            <header className="mt-10 max-w-4xl">
              <p className="type-caption text-primary">{post.categories.join(" · ")}</p>
              <h1 className="mt-3">{post.title}</h1>
              <p className="mt-6 type-caption text-muted-foreground">
                {post.updated ? "Updated " + post.updated : post.date}
                {post.readTime ? ` · ${post.readTime}` : null}
              </p>
            </header>

            {post.image && slug !== checkSlug ? (
              <figure className="mt-12">
                <div className="relative aspect-video overflow-hidden bg-muted">
                  <Image
                    src={post.image}
                    alt={post.imageAlt ?? post.title}
                    fill
                    priority
                    sizes="(min-width: 1280px) 832px, (min-width: 1024px) calc(100vw - 26rem), 100vw"
                    className="object-cover"
                    style={{ objectPosition: post.imagePosition }}
                  />
                </div>
                {post.imageCredit ? (
                  <figcaption className="mt-2 type-caption text-muted-foreground">Image: {post.imageCredit}</figcaption>
                ) : null}
              </figure>
            ) : null}

            <div className="mt-10 max-w-2xl">
              <p className="text-foreground">{post.excerpt}</p>
              {slug === checkSlug && <VisibilityCheck />}
              {post.body ? (
                <div className="mt-10">
                  {post.body.map((section, i) => {
                    const List = section.ordered ? "ol" : "ul"
                    return (
                    <section key={i} className="mt-10 first:mt-0">
                      {section.heading ? <h2 className="mb-4">{section.heading}</h2> : null}
                      {section.paragraphs.map((paragraph, j) => (
                        <p key={j} className="mt-4 text-muted-foreground first:mt-0">{paragraph}</p>
                      ))}
                      {section.list ? (
                        <List className={`mt-4 ${section.ordered ? "list-decimal" : "list-disc"} space-y-2 pl-5 text-muted-foreground`}>
                          {section.list.map((item, j) => <li key={j}>{item}</li>)}
                        </List>
                      ) : null}
                    </section>
                    )
                  })}
                </div>
              ) : (
                <a
                  href={post.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-8 inline-flex items-center gap-2 transition-colors hover:text-primary"
                >
                  Read the full article
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              )}
              {post.reference && <a className="mt-6 block text-primary underline" href={post.reference.href}>{post.reference.name} ↗</a>}
              {post.categories.includes("Guides") && <Link className="mt-8 block rounded-xl bg-primary p-5 text-primary-foreground" href={"/blog/" + checkSlug}>Check your local visibility for free →</Link>}
              <p className="mt-12 border-t border-border pt-6 text-muted-foreground">By {byline}</p>
            </div>
          </article>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="border-t border-border pt-5">
              <h2 className="type-caption text-muted-foreground">More articles</h2>
              <nav aria-label="More articles" className="mt-5">
                <ul>
                  {relatedPosts.map((relatedPost) => (
                    <li key={relatedPost.slug} className="border-t border-border py-5 last:border-b">
                      <Link href={`/blog/${relatedPost.slug}`} className="group flex items-start gap-4">
                        {/* The title sits in the same link, so the thumbnail is decorative. */}
                        <div aria-hidden="true" className="relative flex aspect-video w-32 shrink-0 items-center justify-center overflow-hidden bg-muted lg:w-24">
                          {relatedPost.image ? (
                            <Image
                              src={relatedPost.image}
                              alt=""
                              fill
                              sizes="128px"
                              className="object-cover"
                              style={{ objectPosition: relatedPost.imagePosition }}
                            />
                          ) : (
                            <img src="/logoblue.svg" alt="" className="w-1/2 opacity-40" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="type-caption text-muted-foreground transition-colors group-hover:text-primary">
                            {relatedPost.categories[0]}
                          </p>
                          <h3 className="mt-2 transition-colors group-hover:text-primary">
                            {relatedPost.title}
                          </h3>
                          <p className="mt-3 type-caption text-muted-foreground">{relatedPost.date}</p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  )
}
