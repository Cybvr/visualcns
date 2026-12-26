import type { SVGProps } from "react"

/** Gaia's face and scarf as a simple line icon. At size-6 its lines match the Lucide icons beside it. */
export function GaiaCapybara(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="164 150 696 696" fill="none" stroke="currentColor" strokeWidth="56" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M365 232C450 184 574 184 659 232" />
      <path d="M365 232C330 160 250 165 250 235C250 270 272 292 303 300" />
      <path d="M659 232C694 160 774 165 774 235C774 270 752 292 721 300" />
      <path d="M303 300C262 365 226 430 226 511C226 620 350 685 512 685S798 620 798 511C798 430 762 365 721 300" />
      <path d="M336 368Q364 392 392 368" />
      <path d="M632 368Q660 392 688 368" />
      <path d="M512 408C442 408 420 462 420 525C420 580 446 606 512 606S604 580 604 525C604 462 582 408 512 408Z" />
      <path d="M226 640C200 690 215 720 251 742C320 785 410 800 512 800S704 785 773 742C809 720 824 690 798 640" />
    </svg>
  )
}
