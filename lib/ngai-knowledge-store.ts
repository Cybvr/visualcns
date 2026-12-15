import { doc, getDoc, setDoc } from "firebase/firestore"

import { auth, db } from "./firebase"
import { knowledgeDocId, knowledgeText, MAX_KNOWLEDGE_LENGTH } from "./ngai-knowledge"

export async function getNgaiKnowledge(): Promise<string> {
  const snapshot = await getDoc(doc(db, "settings", knowledgeDocId()))
  return knowledgeText(snapshot.data())
}

export async function saveNgaiKnowledge(content: string): Promise<void> {
  await setDoc(doc(db, "settings", knowledgeDocId()), {
    content: content.slice(0, MAX_KNOWLEDGE_LENGTH),
    updatedBy: auth.currentUser?.uid || "",
    updatedAt: new Date().toISOString(),
  }, { merge: true })
}
