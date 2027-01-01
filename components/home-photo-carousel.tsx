"use client"

import { useCarouselDrag } from "@/hooks/use-carousel-drag"

import Image from "next/image"
import { useState } from "react"
import { Pause, Play } from "lucide-react"

const TALL = { width: 900, height: 1200 }
const SQUARE = { width: 1200, height: 1200 }

const photos = [
  { src: "/images/home/work-mechanic.jpg", alt: "A mechanic leaning over a car engine", ...TALL },
  { src: "/images/home/work-printmaker.jpg", alt: "A printmaker smoothing a colourful print", ...SQUARE },
  { src: "/images/home/work-barber.jpg", alt: "A barber trimming a client's hair", ...TALL },
  { src: "/images/home/work-cook.jpg", alt: "A cook tasting her food in a small kitchen", ...SQUARE },
  { src: "/images/home/work-dentist.jpg", alt: "A dentist smiling down at a patient", ...TALL },
  { src: "/images/home/work-florist.jpg", alt: "A florist tying a bunch of flowers", ...SQUARE },
  { src: "/images/home/work-bikes.jpg", alt: "A bike mechanic checking a wheel", ...TALL },
]

/** Businesses at work, drifting past edge to edge. */
export function HomePhotoCarousel() {
  const drag = useCarouselDrag(true)
  const [paused, setPaused] = useState(false)

  return (
    <section aria-label="Businesses at work" className="relative py-8 md:py-10">
      <div {...drag} className="cursor-grab active:cursor-grabbing select-none motion-safe:touch-pan-y overflow-hidden motion-reduce:overflow-x-auto">
        {/* Two identical copies, so the loop has no visible join. */}
        <div className="home-photo-track flex w-max" style={{ animationPlayState: paused ? "paused" : "running" }}>
          {[false, true].map((copy) => (
            <ul key={String(copy)} aria-hidden={copy || undefined} className="flex shrink-0 gap-3 pr-3 md:gap-6 md:pr-6">
              {photos.map(({ src, alt, width, height }) => (
                <li key={src} className="h-60 shrink-0 md:h-96">
                  <Image
                    src={src}
                    alt={copy ? "" : alt}
                    width={width}
                    height={height}
                    sizes="(min-width: 768px) 24rem, 15rem"
                    loading="eager"
                    className="h-full w-auto max-w-none rounded-xl bg-muted"
                  />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPaused(!paused)}
        aria-label={paused ? "Play" : "Pause"}
        className="absolute bottom-12 right-4 grid size-12 place-items-center rounded-full bg-black/45 text-white outline-none transition-colors hover:bg-black/60 focus-visible:ring-2 focus-visible:ring-white motion-reduce:hidden md:bottom-14 md:right-6"
      >
        {paused ? <Play className="size-5 fill-current" aria-hidden="true" /> : <Pause className="size-5 fill-current" aria-hidden="true" />}
      </button>
    </section>
  )
}
