"use client"

import { Ngai } from "@/components/agent/ngai"

/** Help: the company's Ngai, as a full page. */
export default function HelpPage() {
  return <Ngai scope={{ kind: "company" }} />
}
