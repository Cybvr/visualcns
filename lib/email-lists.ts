import { mailCollection } from "./mailbox"
import { collection, deleteDoc, doc, getDocs, setDoc } from "firebase/firestore"

import { db } from "./firebase"

const COLLECTION_NAME = "emailLists"

export type EmailContactList = {
  id: string
  companyId: string
  createdBy: string
  name: string
  contactEmails: string[]
  updatedAt: string
}

export async function getEmailLists(companyId: string): Promise<EmailContactList[]> {
  if (!companyId) return []
  const snapshot = await getDocs(collection(db, mailCollection(companyId, COLLECTION_NAME)))
  return snapshot.docs
    .map((item) => ({ ...(item.data() as Omit<EmailContactList, "id">), id: item.id }))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
}

export async function saveEmailList(list: EmailContactList): Promise<void> {
  await setDoc(doc(db, mailCollection(list.companyId, COLLECTION_NAME), list.id), { ...list }, { merge: true })
}

export async function deleteEmailList(workspaceId: string, id: string): Promise<void> {
  await deleteDoc(doc(db, mailCollection(workspaceId, COLLECTION_NAME), id))
}
