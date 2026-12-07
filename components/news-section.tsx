import Link from "next/link"

import type { BlogPost } from "@/lib/blog"

/** The news cards, reusable inside any section frame. */
export function NewsGrid({ posts, limit = 4 }: { posts: BlogPost[]; limit?: number }) {
  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {posts.slice(0, limit).map((item) => (
        <li key={item.slug}>
          <Link href={`/blog/${item.slug}`} className="group block">
            <div className="aspect-[16/10] overflow-hidden rounded-[0.75rem] bg-muted">
              {item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.image}
                  alt={item.imageAlt || ""}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                  style={item.imagePosition ? { objectPosition: item.imagePosition } : undefined}
                />
              ) : null}
            </div>
            {item.categories?.length ? <p className="mt-4 text-xs uppercase tracking-[0.18em] text-muted-foreground">{item.categories[0]}</p> : null}
            <h3 className="mt-2 line-clamp-2 text-lg tracking-[-0.01em] text-foreground transition-colors group-hover:text-primary">{item.title}</h3>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** A full "News & Insights" band, used on product and industry pages. */
export function NewsSection({ posts, title = "News & Insights", viewAllHref = "/blog", limit = 4 }: { posts: BlogPost[]; title?: string; viewAllHref?: string; limit?: number }) {
  if (posts.length === 0) return null

  return (
    <section aria-labelledby="news-heading" className="mx-auto max-w-6xl px-4 pb-16 pt-6 md:px-8 md:pb-24 md:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="news-heading" className="font-semibold tracking-tight">{title}</h2>
        {viewAllHref && (
          <Link href={viewAllHref} className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
            View all
          </Link>
        )}
      </div>
      <div className="mt-10">
        <NewsGrid posts={posts} limit={limit} />
      </div>
    </section>
  )
}
