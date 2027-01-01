"use client"

import { useCarouselDrag } from "@/hooks/use-carousel-drag"

const logos = [
  { src: "/Logos/phd-bookbinding.svg", alt: "PhD Bookbinding" },
  { src: "/Logos/Stanbic_IBTC_Holdings_Logo.png", alt: "Stanbic IBTC" },
  { src: "/Logos/creed-consulting.png", alt: "Creed Consulting" },
  { src: "/Logos/Screenshot 2026-09-29 011612.png", alt: "aella microfinance bank" },
  { src: "/Logos/Screenshot 2026-09-29 011327.png", alt: "Honeywell Group" },
  { src: "/Logos/johnnie-walker-logo.png", alt: "Johnnie Walker" },
  { src: "/Logos/Flour-Mills-of-Nigeria.jpg", alt: "Flour Mills of Nigeria" },
]

function LogoGroup({ duplicate = false }: { duplicate?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-6 pr-6 sm:gap-8 sm:pr-8" aria-hidden={duplicate || undefined}>
      {logos.map((logo) => (
        <div key={`${duplicate ? "duplicate-" : ""}${logo.src}`} className="flex h-9 shrink-0 items-center sm:h-10">
          {/* Local logo files are intentionally rendered as authored so mixed SVG/raster assets keep their natural proportions. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo.src}
            alt={duplicate ? "" : logo.alt}
            className="h-full w-auto max-w-36 object-contain sm:max-w-44"
          />
        </div>
      ))}
    </div>
  )
}

export function HomeLogoCarousel() {
  const drag = useCarouselDrag(true)
  return (
    <section aria-labelledby="home-logos" className="mx-auto max-w-7xl px-4 py-5 sm:px-8 sm:py-6 md:px-20">
      <p id="home-logos" className="mb-4 text-center text-muted-foreground">Trusted by teams at</p>
      {/* The logos fade out at both edges. */}
      <div {...drag} className="cursor-grab active:cursor-grabbing select-none motion-safe:touch-pan-y motion-reduce:overflow-x-auto home-logo-strip relative mx-auto max-w-[52rem] overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        <div className="home-logo-track flex w-max items-center motion-reduce:animate-none">
          <LogoGroup />
          <LogoGroup duplicate />
        </div>
      </div>
    </section>
  )
}
