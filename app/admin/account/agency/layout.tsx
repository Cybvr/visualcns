import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = { title: "Platform settings" }

export default function AgencyLayout({ children }: { children: ReactNode }) {
  return children
}
