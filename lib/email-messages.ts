import { collection, deleteDoc, doc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore"

import { db } from "./firebase"
import type { EmailAttachmentInfo } from "./email-attachments"

const COLLECTION_NAME = "emailMessages"

export type EmailMessageKind = "transactional" | "marketing"
export type EmailMessageStatus = "sent" | "failed" | "scheduled"
export type EmailRecipient = {
  email: string
  name?: string
  companyId?: string
}

export type EmailMessageRecord = {
  id: string
  companyId: string
  createdBy: string
  providerId: string
  to: string
  /** People copied on the email. */
  cc?: string[]
  subject: string
  createdAt: string
  from?: string
  replyTo?: string
  threadId?: string
  inReplyTo?: string
  references?: string[]
  bodyHtml?: string
  bodyText?: string
  attachments?: EmailAttachmentInfo[]
  recipients?: EmailRecipient[]
  projectId?: string
  projectName?: string
  documentType?: string
  documentId?: string
  documentTitle?: string
  companyName?: string
  messageKind?: EmailMessageKind
  status?: EmailMessageStatus
  /** ISO time a scheduled email is queued to send. Set when status is "scheduled". */
  scheduledAt?: string
  trashedAt?: string | null
}

/** A company's sent emails. Pass createdBy for client accounts: they only see emails they sent themselves. */
export async function getEmailMessages(companyId: string, createdBy?: string): Promise<EmailMessageRecord[]> {
  if (!companyId) return []
  const filters = [where("companyId", "==", companyId)]
  if (createdBy) filters.push(where("createdBy", "==", createdBy))
  const snapshot = await getDocs(query(collection(db, COLLECTION_NAME), ...filters))
  return snapshot.docs
    .map((message) => ({ ...(message.data() as Omit<EmailMessageRecord, "id">), id: message.id }))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

/** The last email sent about one record, e.g. a client's report. Admins only. */
export async function getLastEmailAbout(documentType: string, documentId: string): Promise<EmailMessageRecord | null> {
  const snapshot = await getDocs(query(collection(db, COLLECTION_NAME), where("documentType", "==", documentType), where("documentId", "==", documentId)))
  return snapshot.docs
    .map((message) => ({ ...(message.data() as Omit<EmailMessageRecord, "id">), id: message.id }))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] ?? null
}

export async function getAllEmailMessages(): Promise<EmailMessageRecord[]> {
  const snapshot = await getDocs(query(collection(db, COLLECTION_NAME)))
  return snapshot.docs
    .map((message) => ({ ...(message.data() as Omit<EmailMessageRecord, "id">), id: message.id }))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

export async function saveEmailMessage(message: EmailMessageRecord): Promise<void> {
  const record = Object.fromEntries(Object.entries(message).filter(([, value]) => value !== undefined))
  await setDoc(doc(db, COLLECTION_NAME, message.id), record, { merge: true })
}

/** Persist just the delivery status—used to settle a scheduled send once it goes out. */
export async function updateEmailMessageStatus(id: string, status: EmailMessageStatus): Promise<void> {
  if (!id) return
  await setDoc(doc(db, COLLECTION_NAME, id), { status }, { merge: true })
}

export async function deleteEmailMessage(id: string): Promise<void> {
  if (!id) return
  await deleteDoc(doc(db, COLLECTION_NAME, id))
}

export async function setEmailMessageTrashed(id: string, trashedAt: string | null): Promise<void> {
  if (!id) return
  await updateDoc(doc(db, COLLECTION_NAME, id), { trashedAt })
}
