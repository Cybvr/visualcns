"use client"

import { useCarouselDrag } from "@/hooks/use-carousel-drag"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"

import { getCaseStudyProjects, type CaseStudyProject } from "@/lib/case-studies"
import type { BlogPost } from "@/lib/blog"
import { tsToMillis } from "@/lib/timestamps"

type Card = { key: string; href: string; image?: string; imageAlt?: string; imagePosition?: string; label?: string; title: string; at: number }

/** News cards with case studies mixed in, newest first, in the same grid and card style. */
export function NewsCaseStudiesGrid({ posts, productLabel = "Product", limit = 12 }: { posts: BlogPost[]; productLabel?: string; limit?: number }) {
  const [projects, setProjects] = useState<CaseStudyProject[]>([])

  useEffect(() => {
    getCaseStudyProjects().then(setProjects).catch((error) => console.error("Error fetching case studies:", error))
  }, [])

  const news: Card[] = posts.map((post) => ({
    key: `post-${post.slug}`,
    href: `/blog/${post.slug}`,
    image: post.image,
    imageAlt: post.imageAlt,
    imagePosition: post.imagePosition,
    label: post.categories?.[0] === "Product" ? productLabel : post.categories?.[0],
    title: post.title,
    at: Date.parse(post.date) || 0,
  }))
  const work: Card[] = projects.map((project) => ({
    key: `case-${project.slug}`,
    href: `/case-studies/${project.slug}`,
    image: project.imageUrl,
    label: "Case study",
    title: project.title,
    at: tsToMillis(project.createdAt) || tsToMillis(project.updatedAt),
  }))

  // Newest first, posts and case studies together.
  const cards = [...news, ...work].sort((a, b) => b.at - a.at).slice(0, limit)

  // One dot per screenful of cards (three on desktop with 12 cards), the current one filled.
  const rowRef = useRef<HTMLUListElement>(null)
  const drag = useCarouselDrag()
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(0)

  const measure = useCallback(() => {
    const row = rowRef.current
    if (!row || row.clientWidth === 0) return
    setPages(Math.max(1, Math.ceil((row.scrollWidth - 1) / row.clientWidth)))
    const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2
    setPage(atEnd ? Math.ceil((row.scrollWidth - 1) / row.clientWidth) - 1 : Math.round(row.scrollLeft / row.clientWidth))
  }, [])

  useEffect(() => {
    measure()
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [measure, cards.length])

  const goTo = (index: number) => {
    const row = rowRef.current
    if (row) row.scrollTo({ left: index * row.clientWidth, behavior: "smooth" })
  }

  return (
    <div>
    {/* One sideways-scrolling row: four cards in view on wide screens, the rest a swipe away. */}
    <ul ref={rowRef} onScroll={measure} {...drag} className="select-none [&_a]:cursor-grab [&_a]:active:cursor-grabbing -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-6 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0">
      {cards.map((card) => (
        <li key={card.key} className="w-[80%] shrink-0 snap-start sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-4.5rem)/4)]">
          <Link href={card.href} className="group block">
            <div className="aspect-[16/10] overflow-hidden rounded-md bg-muted">
              {card.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={card.image}
                  alt={card.imageAlt || ""}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                  style={card.imagePosition ? { objectPosition: card.imagePosition } : undefined}
                />
              ) : null}
            </div>
            {card.label ? <p className="mt-4 type-caption text-muted-foreground">{card.label}</p> : null}
            <h3 className="mt-2 line-clamp-2 text-foreground transition-colors group-hover:text-primary">{card.title}</h3>
          </Link>
        </li>
      ))}
    </ul>
    {pages > 1 && (
      <div className="mt-6 flex justify-center gap-2">
        {Array.from({ length: pages }, (_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => goTo(index)}
            aria-label={`Show cards ${index + 1} of ${pages}`}
            aria-current={index === page}
            className={`size-2 rounded-full transition-colors ${index === page ? "bg-foreground" : "bg-foreground/20 hover:bg-foreground/40"}`}
          />
        ))}
      </div>
    )}
    </div>
  )
}
