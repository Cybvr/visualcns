import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore"

import { db } from "./firebase"

export type AgencyStatus = "trial" | "active" | "past_due" | "suspended"

export interface Agency {
  id: string
  name: string
  status: AgencyStatus
  plan: string
  logoUrl?: string
  primaryColor?: string
  accentColor?: string
  subdomain?: string
  senderEmail?: string
  deletedAt?: Timestamp
  createdAt?: Timestamp
  updatedAt?: Timestamp
}

/** The platform's own name, logo and sender address, in platform/settings. Superadmin only. */
export async function getAgency(): Promise<Agency | null> {
  const snapshot = await getDoc(doc(db, "platform", "settings"))
  return snapshot.exists() ? ({ ...(snapshot.data() as object), id: snapshot.id } as Agency) : null
}

export async function ensureCurrentAgency(name: string): Promise<Agency> {
  const ref = doc(db, "platform", "settings")
  const existing = await getDoc(ref)
  const now = Timestamp.now()
  const data = {
    name: (typeof existing.data()?.name === "string" && existing.data()?.name.trim()) || name.trim() || "VisualCNS agency",
    status: (existing.data()?.status as AgencyStatus | undefined) || "trial",
    plan: existing.data()?.plan || "trial",
    createdAt: existing.data()?.createdAt || now,
    updatedAt: now,
  }
  await setDoc(ref, data, { merge: true })
  return { ...(existing.data() as object), ...data, id: ref.id } as Agency
}

export async function updateCurrentAgency(data: Partial<Omit<Agency, "id" | "createdAt">>): Promise<void> {
  await setDoc(doc(db, "platform", "settings"), { ...data, updatedAt: Timestamp.now() }, { merge: true })
}
