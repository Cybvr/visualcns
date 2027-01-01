import { cn } from "@/lib/utils"

const SOURCES = {
  bright: "bg-[url('/patterns/dither.png')]",
  // Two close blues, for white text to sit on top.
  deep: "bg-[url('/patterns/dither-deep.png')]",
}

/**
 * The VisualCNS dither pattern. Decorative: size and place it with className.
 * The tile repeats without a seam and is drawn at 5px a square, so keep thin strips to multiples of 5px.
 */
export function BrandPattern({ tone = "bright", className }: { tone?: keyof typeof SOURCES; className?: string }) {
  return <div aria-hidden="true" className={cn("bg-[length:1600px_1200px] [image-rendering:pixelated]", SOURCES[tone], className)} />
}
