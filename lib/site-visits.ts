import { collection, getDocs, limit as limitTo, orderBy, query, type Timestamp } from "firebase/firestore"

import { db } from "./firebase"

/** One public page view, logged by /api/visits. No IP or personal data is stored. */
export interface SiteVisit {
  id: string
  path: string
  referrer?: string
  title?: string
  /** Two-letter country from the host's geo header, or "" when unknown. */
  country?: string
  device?: "mobile" | "tablet" | "desktop"
  browser?: string
  agencyId?: string
  createdAt?: Timestamp
}

const COLLECTION_NAME = "siteVisits"

/** The most recent page views, newest first. Readable only by the site's admins. */
export async function getRecentSiteVisits(max = 5000): Promise<SiteVisit[]> {
  const snapshot = await getDocs(query(collection(db, COLLECTION_NAME), orderBy("createdAt", "desc"), limitTo(max)))
  return snapshot.docs.map((d) => ({ ...(d.data() as object), id: d.id })) as SiteVisit[]
}
