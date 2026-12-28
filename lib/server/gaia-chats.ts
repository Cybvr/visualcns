import type { Firestore } from "firebase-admin/firestore"

/** A person's own chats in one company. */
export const companyChats = (db: Firestore, uid: string, companyId: string) =>
  db.collection("gaiaHistory").doc(uid).collection("companies").doc(companyId).collection("chats")
