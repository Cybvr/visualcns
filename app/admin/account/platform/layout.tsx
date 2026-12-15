import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = { title: "Platform settings" }

export default function PlatformLayout({ children }: { children: ReactNode }) {
  return children
}
