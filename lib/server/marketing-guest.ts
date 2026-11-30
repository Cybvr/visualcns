import { createHash } from "crypto"

import { hostOf, type FlowState } from "@/lib/marketing-flow"

/** Guest Marketing runs, kept per website so a site pasted again costs nothing. */
export const GUEST_COLLECTION = "marketingGuestRuns"
export const GUEST_FRESH_FOR_MS = 7 * 24 * 60 * 60 * 1000

export type GuestRun = { website?: string; research?: FlowState["research"] | null; competitors?: FlowState["competitors"] | null; savedAt?: number }

export function guestDocId(website: string) {
  return createHash("sha256").update(hostOf(website).toLowerCase()).digest("hex").slice(0, 40)
}
