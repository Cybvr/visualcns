"use client"

import { useRef } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { getProduct, otherProducts } from "@/lib/products"

/**
 * A swipeable row of product cards, shared by a product page's "other products"
 * and an industry's related products. It takes slugs so a server component can
 * pass just strings across the boundary.
 */
export function ProductCarousel({ heading, description, slugs }: { heading: string; description?: string; slugs: string[] }) {
  const track = useRef<HTMLUListElement>(null)
  const items = slugs.flatMap((slug) => {
    const product = getProduct(slug)
    return product ? [product] : []
  })
  if (items.length === 0) return null

  const scroll = (direction: 1 | -1) => track.current?.scrollBy({ left: direction * 320, behavior: "smooth" })

  return (
    <section aria-labelledby="product-carousel-heading" className="px-4 pb-4 md:px-8 md:pb-6">
      <div className="mx-auto max-w-6xl rounded-3xl bg-gradient-to-br from-primary/20 via-primary/5 to-transparent p-6 md:p-10">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 id="product-carousel-heading" className="font-semibold tracking-tight">{heading}</h2>
            {description && <p className="mt-2 max-w-xl text-sm text-muted-foreground">{description}</p>}
          </div>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scroll(-1)}
              aria-label="Previous products"
              className="grid size-9 place-items-center rounded-full border border-border text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scroll(1)}
              aria-label="More products"
              className="grid size-9 place-items-center rounded-full border border-border text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <ul
          ref={track}
          className="-mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-8 sm:px-8 md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {items.map((product) => {
            const Logo = product.logo
            return (
              <li key={product.slug} className="w-64 shrink-0 snap-start">
                <Link
                  href={product.href}
                  className="group flex h-full min-h-56 flex-col rounded-2xl border border-border bg-card p-5 outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Logo className="size-7" />
                  <div className="mt-auto pt-6">
                    <span className="block text-lg font-semibold text-foreground transition-colors group-hover:text-primary">{product.name}</span>
                    <span className="mt-2 block text-sm leading-6 text-muted-foreground">{product.blurb}</span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/** The rest of the catalogue, same family first, at the foot of every product page. */
export function OtherProducts({ currentSlug }: { currentSlug: string }) {
  return (
    <ProductCarousel
      heading="Do more with your business"
      description="Run more of your business with the tools you already have."
      slugs={otherProducts(currentSlug, 20).map((product) => product.slug)}
    />
  )
}
