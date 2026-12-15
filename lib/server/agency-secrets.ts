import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"
import { FieldValue } from "firebase-admin/firestore"
import { adminServices } from "@/lib/firebase-admin"

/**
 * The Firebase key's line breaks load as literal "\\n" on Vercel but as real ones from
 * .env.local, so the same key hashes differently. Always write with the Vercel form, and
 * still read values written with the other.
 */
function masterKeys() {
  const firebaseKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n")
  const sources = [process.env.AGENCY_SECRETS_KEY, firebaseKey.replace(/\n/g, "\\n"), firebaseKey].filter((source): source is string => Boolean(source))
  return (sources.length ? sources : ["visualhq-agency-secrets"]).map((source) => createHash("sha256").update(source).digest())
}

const MASTER_KEYS = masterKeys()

function encrypt(value: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", MASTER_KEYS[0], iv)
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`
}

function decrypt(value: string) {
  const [ivValue, tagValue, encryptedValue] = value.split(".")
  if (!ivValue || !tagValue || !encryptedValue) return ""
  let failure: unknown
  for (const key of MASTER_KEYS) {
    try {
      const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivValue, "base64url"))
      decipher.setAuthTag(Buffer.from(tagValue, "base64url"))
      return Buffer.concat([decipher.update(Buffer.from(encryptedValue, "base64url")), decipher.final()]).toString("utf8")
    } catch (error) {
      failure = error
    }
  }
  throw failure
}

/** Encrypt a value for storing outside platform/secrets (e.g. a company's own OAuth token). Uses the same master key. */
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

/** The platform's own keys live in one record, platform/secrets. The first argument no longer picks a record and goes with the agency code. */
export async function getAgencySecret(_agencyId: string, name: string, fallback = "") {
  const { db } = adminServices()
  const snapshot = await db.collection("platform").doc("secrets").get()
  const stored = snapshot.data()?.[name]
  // An unreadable stored value (e.g. written under a different key) is treated as absent,
  // never a throw: a caller like hasStoredGmailConnection must not 500 the whole inbox.
  return typeof stored === "string" && stored ? decryptSecret(stored) || fallback : fallback
}

export async function setAgencySecret(_agencyId: string, name: string, value: string) {
  const { db } = adminServices()
  await db.collection("platform").doc("secrets").set({ [name]: value ? encrypt(value) : FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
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

export async function recordAgencyUsage(_agencyId: string, metric: string, amount = 1) {
  const { db } = adminServices()
  const ref = db.collection("platform").doc("usage")
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref)
    const current = snapshot.data() || {}
    transaction.set(ref, { [metric]: Number(current[metric] || 0) + amount, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
  })
}
