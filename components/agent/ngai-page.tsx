"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"

import { GaiaWorkspace, parseOpenParam } from "@/components/agent/ngai-workspace"

/** Gaia as a full page: the one Gaia UI. ?open= brings back the item that was open beside the chat. */
export function GaiaPage() {
  const param = useSearchParams().get("open")
  // The workspace updates the address as items open and close; the page keeps what it started with.
  const [initial] = useState(() => parseOpenParam(param))
  return <GaiaWorkspace initial={initial} />
}
