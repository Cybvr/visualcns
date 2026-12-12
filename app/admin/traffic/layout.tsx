import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = { title: "Traffic" }

export default function TrafficLayout({ children }: { children: ReactNode }) {
  return children
}
