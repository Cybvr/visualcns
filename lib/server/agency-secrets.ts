import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"
import { FieldValue } from "firebase-admin/firestore"
import { adminServices } from "@/lib/firebase-admin"

const MASTER_KEY = createHash("sha256").update(process.env.AGENCY_SECRETS_KEY || process.env.FIREBASE_PRIVATE_KEY || "visualhq-agency-secrets").digest()

function encrypt(value: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", MASTER_KEY, iv)
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`
}

function decrypt(value: string) {
  const [ivValue, tagValue, encryptedValue] = value.split(".")
  if (!ivValue || !tagValue || !encryptedValue) return ""
  const decipher = createDecipheriv("aes-256-gcm", MASTER_KEY, Buffer.from(ivValue, "base64url"))
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"))
  return Buffer.concat([decipher.update(Buffer.from(encryptedValue, "base64url")), decipher.final()]).toString("utf8")
}

/** Encrypt a value for storing outside the agencySecrets collection (e.g. a company's own OAuth token). Uses the same master key. */
export function encryptSecret(value: string) {
  return value ? encrypt(value) : ""
}

/** Decrypt a value written by encryptSecret. Returns "" when the input is empty or unreadable. */
export function decryptSecret(value: string) {
  try {
    return value ? decrypt(value) : ""
  } catch {
    return ""
  }
}

export async function getAgencySecret(agencyId: string, name: string, fallback = "") {
  const { db } = adminServices()
  const snapshot = await db.collection("agencySecrets").doc(agencyId).get()
  const stored = snapshot.data()?.[name]
  // An unreadable stored value (e.g. written under a different key) is treated as absent,
  // never a throw: a caller like hasStoredGmailConnection must not 500 the whole inbox.
  return typeof stored === "string" && stored ? decryptSecret(stored) || fallback : fallback
}

export async function setAgencySecret(agencyId: string, name: string, value: string) {
  const { db } = adminServices()
  await db.collection("agencySecrets").doc(agencyId).set({ [name]: value ? encrypt(value) : FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
}

export async function getCompanySecret(companyId: string, name: string, fallback = "") {
  const { db } = adminServices()
  const snapshot = await db.collection("companySecrets").doc(companyId).get()
  const stored = snapshot.data()?.[name]
  return typeof stored === "string" && stored ? decryptSecret(stored) || fallback : fallback
}

export async function setCompanySecret(companyId: string, name: string, value: string) {
  const { db } = adminServices()
  await db.collection("companySecrets").doc(companyId).set({ [name]: value ? encrypt(value) : FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
}

export async function recordAgencyUsage(agencyId: string, metric: string, amount = 1) {
  const { db } = adminServices()
  const ref = db.collection("agencyUsage").doc(agencyId)
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref)
    const current = snapshot.data() || {}
    transaction.set(ref, { agencyId, [metric]: Number(current[metric] || 0) + amount, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  })
}
