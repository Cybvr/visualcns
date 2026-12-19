import type { SVGProps } from "react"

// Same leaf and spacing as public/gaia/icon.svg, without the launcher background.
const leaf = "M0 312V207C0 83 90 0 224 0H355V80C355 215 264 312 125 312Z"

export function GaiaMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 718 656" fill="currentColor" aria-hidden="true" {...props}>
      <path d={leaf} />
      <path d={leaf} transform="translate(363 0)" />
      <path d={leaf} transform="translate(0 344)" />
      <path d={leaf} transform="translate(363 344)" />
    </svg>
  )
}
