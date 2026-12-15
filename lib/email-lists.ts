import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from "firebase/firestore"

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

export async function getEmailLists(companyId: string, allCompanyLists = false): Promise<EmailContactList[]> {
  if (!companyId && !allCompanyLists) return []
  const listsQuery = allCompanyLists
    ? query(collection(db, COLLECTION_NAME))
    : query(collection(db, COLLECTION_NAME), where("companyId", "==", companyId))
  const snapshot = await getDocs(listsQuery)
  return snapshot.docs
    .map((item) => ({ ...(item.data() as Omit<EmailContactList, "id">), id: item.id }))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
}

export async function saveEmailList(list: EmailContactList): Promise<void> {
  await setDoc(doc(db, COLLECTION_NAME, list.id), { ...list }, { merge: true })
}

export async function deleteEmailList(id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION_NAME, id))
}
