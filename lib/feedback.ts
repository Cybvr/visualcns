import { addDoc, collection, getDocs, Timestamp } from "firebase/firestore"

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

export async function sendFeedback(data: Omit<Feedback, "id" | "createdAt">): Promise<void> {
  const payload: Record<string, unknown> = { ...data, createdAt: Timestamp.now() }
  for (const key of ["name", "email", "company", "wentWell", "couldImprove", "other"] as const) {
    const text = data[key]?.trim().slice(0, MAX_FEEDBACK_TEXT)
    if (text) payload[key] = text
    else delete payload[key]
  }
  for (const [key, value] of Object.entries(payload)) if (value === undefined) delete payload[key]
  await addDoc(collection(db, COLLECTION_NAME), payload)
}

/** Every response, newest first. Readable by super admins only. */
export async function getAllFeedback(): Promise<Feedback[]> {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME))
  const items = snapshot.docs.map((d) => ({ ...(d.data() as object), id: d.id })) as Feedback[]
  return items.sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
}
