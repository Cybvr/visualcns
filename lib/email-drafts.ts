import { collection, deleteDoc, doc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore"

import { db } from "./firebase"

const COLLECTION_NAME = "emailDrafts"

export type EmailDraftRecord = {
  id: string
  companyId: string
  createdBy: string
  to?: string
  /** Comma-separated addresses to copy. */
  cc?: string
  listId?: string
  subject?: string
  /** The line inboxes show after the subject. */
  previewText?: string
  body?: string
  messageKind?: "transactional" | "marketing"
  brandedEmail?: boolean
  /** The compose context (recipient, document, cta) so a draft reopens where it was started. */
  context?: Record<string, unknown> | null
  updatedAt: string
  trashedAt?: string | null
}

export async function getEmailDrafts(companyId: string, allCompanyDrafts = false): Promise<EmailDraftRecord[]> {
  if (!companyId && !allCompanyDrafts) return []
  const draftsQuery = allCompanyDrafts
    ? query(collection(db, COLLECTION_NAME))
    : query(collection(db, COLLECTION_NAME), where("companyId", "==", companyId))
  const snapshot = await getDocs(draftsQuery)
  return snapshot.docs
    .map((item) => ({ ...(item.data() as Omit<EmailDraftRecord, "id">), id: item.id }))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
}

export async function saveEmailDraft(draft: EmailDraftRecord): Promise<void> {
  const record = Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== undefined))
  await setDoc(doc(db, COLLECTION_NAME, draft.id), record, { merge: true })
}

export async function deleteEmailDraft(id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION_NAME, id))
}

export async function setEmailDraftTrashed(id: string, trashedAt: string | null): Promise<void> {
  await updateDoc(doc(db, COLLECTION_NAME, id), { trashedAt })
}
