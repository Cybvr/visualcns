import { collection, getDocs, type Timestamp } from "firebase/firestore"

import { db } from "./firebase"
import { tsToMillis } from "./tasks"

/** Feedback about the agency's work, sent from the public form at /feedback. */
export interface Feedback {
  id: string
  name: string
  email: string
  company?: string
  /** 1 to 5 stars. */
  overall: number
  quality?: number
  communication?: number
  onTime?: "yes" | "mostly" | "no"
  wentWell?: string
  couldImprove?: string
  /** 0 to 10. */
  recommend?: number
  testimonialOk?: boolean
  other?: string
  createdAt?: Timestamp
}

const COLLECTION_NAME = "feedback"
export const MAX_FEEDBACK_TEXT = 2000

/** Sends a response through /api/feedback, which saves it and emails the agency. */
export async function sendFeedback(data: Omit<Feedback, "id" | "createdAt">): Promise<void> {
  const response = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!response.ok) {
    const { error } = (await response.json().catch(() => ({}))) as { error?: string }
    throw new Error(error || "Couldn't send your feedback.")
  }
}

/** Every response, newest first. Readable by the agency's admins. */
export async function getAllFeedback(): Promise<Feedback[]> {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME))
  const items = snapshot.docs.map((d) => ({ ...(d.data() as object), id: d.id })) as Feedback[]
  return items.sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
}
