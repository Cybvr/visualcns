import { mailCollection } from "./mailbox"
import { collection, deleteDoc, doc, getDocs, setDoc, updateDoc } from "firebase/firestore"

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

export async function getEmailDrafts(companyId: string): Promise<EmailDraftRecord[]> {
  if (!companyId) return []
  const snapshot = await getDocs(collection(db, mailCollection(companyId, COLLECTION_NAME)))
  return snapshot.docs
    .map((item) => ({ ...(item.data() as Omit<EmailDraftRecord, "id">), id: item.id }))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
}

export async function saveEmailDraft(draft: EmailDraftRecord): Promise<void> {
  const record = Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== undefined))
  await setDoc(doc(db, mailCollection(draft.companyId, COLLECTION_NAME), draft.id), record, { merge: true })
}

export async function deleteEmailDraft(workspaceId: string, id: string): Promise<void> {
  await deleteDoc(doc(db, mailCollection(workspaceId, COLLECTION_NAME), id))
}

export async function setEmailDraftTrashed(workspaceId: string, id: string, trashedAt: string | null): Promise<void> {
  await updateDoc(doc(db, mailCollection(workspaceId, COLLECTION_NAME), id), { trashedAt })
}
