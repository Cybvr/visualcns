import { FieldValue } from "firebase-admin/firestore"

import { adminServices } from "@/lib/firebase-admin"
import { isMyAi, MY_AI_KEYS, MY_AIS, type MyAi } from "@/lib/my-ai"
import { createBrain } from "@/lib/server/gaia-brain"
import { decryptSecret, encryptSecret } from "@/lib/server/platform-secrets"

/*
 * A person's own OpenAI, Claude, Gemini, DeepSeek and Muse keys, kept encrypted in userSecrets/{uid}, with
 * the one their Gaia chats run on in `using`. They follow the person to every company they
 * work at, unless that company's admin has turned them off (companySecrets.personalAiOff).
 */

const people = () => adminServices().db.collection("userSecrets")
const companies = () => adminServices().db.collection("companySecrets")

export async function readMyAi(uid: string, companyId: string) {
  const [mine, company] = await Promise.all([
    people().doc(uid).get(),
    companyId ? companies().doc(companyId).get() : null,
  ])
  const keys: Partial<Record<MyAi, string>> = {}
  for (const ai of MY_AI_KEYS) {
    const stored = mine.get(ai)
    const key = typeof stored === "string" ? decryptSecret(stored) : ""
    if (key) keys[ai] = key
  }
  const chosen = mine.get("using")
  const using: MyAi | "" = isMyAi(chosen) && keys[chosen] ? chosen : ""
  return { keys, using, allowed: company?.get("personalAiOff") !== true }
}

/** The person's own AI to run their chat on now, or null to use VisualCNS's. */
export async function myAiInUse(uid: string, companyId: string): Promise<{ ai: MyAi; key: string } | null> {
  if (!uid) return null
  const { keys, using, allowed } = await readMyAi(uid, companyId)
  const key = using && keys[using]
  return allowed && using && key ? { ai: using, key } : null
}

/** Saves a key and starts using it. */
export function saveMyAi(uid: string, ai: MyAi, key: string) {
  return people().doc(uid).set({ [ai]: encryptSecret(key), using: ai, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
}

export function startUsingMyAi(uid: string, ai: MyAi | "") {
  return people().doc(uid).set({ using: ai, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
}

/** Deletes a key. If Gaia was running on it, Gaia goes back to VisualCNS's account. */
export async function removeMyAi(uid: string, ai: MyAi) {
  const ref = people().doc(uid)
  await adminServices().db.runTransaction(async (transaction) => {
    const current = await transaction.get(ref)
    transaction.set(ref, {
      [ai]: FieldValue.delete(),
      ...(current.get("using") === ai ? { using: "" } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true })
  })
}

export function allowMyAi(companyId: string, allowed: boolean) {
  return companies().doc(companyId).set({ personalAiOff: allowed ? FieldValue.delete() : true, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
}

/** What went wrong with a person's own account, in plain words, or "" when the account isn't to blame. */
export function myAiProblem(ai: MyAi, error: unknown): string {
  const { name } = MY_AIS[ai]
  const found = (error as { status?: unknown } | null)?.status
  const status = typeof found === "number" ? found : 0
  const message = error instanceof Error ? error.message : ""
  if (status === 402 || (status >= 400 && /insufficient_quota|credit balance|no credits|out of credits|billing/i.test(message))) return `Your ${name} account is out of credit.`
  if (status === 401 || status === 403 || (status === 400 && /api key/i.test(message))) return `${name} didn't accept the key.`
  if (status === 429) return `${name} is limiting your account right now. Try again in a minute.`
  if (status === 404 || (status === 400 && /data retention/i.test(message))) return `This ${name} account can't use the AI model Gaia runs on.`
  if (status >= 500) return `${name} is having trouble right now. Try again in a minute.`
  return ""
}

/** Tries a key with a tiny real reply. Returns what's wrong in plain words, or "" when it works. */
export async function checkMyAi(ai: MyAi, key: string): Promise<string> {
  try {
    await createBrain(ai, key).check()
    return ""
  } catch (error) {
    console.error(`Checking a ${MY_AIS[ai].name} key failed`, (error as { status?: unknown } | null)?.status ?? "no status")
    return myAiProblem(ai, error) || `Couldn't check the key with ${MY_AIS[ai].name}. Try again.`
  }
}
