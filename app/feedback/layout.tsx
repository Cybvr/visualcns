import type { ReactNode } from "react"

import { AuthProvider } from "@/components/auth-provider"

export const metadata = { title: "Feedback" }

export default function FeedbackLayout({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>
}
