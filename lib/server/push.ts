import { createHash } from "node:crypto"
import { FieldValue, type Firestore } from "firebase-admin/firestore"
import { generateVAPIDKeys, sendNotification } from "web-push"

import { localTime, validTimeZone } from "@/lib/gaia-later"
import { isQuiet } from "@/lib/gaia-notify"
import { decryptSecret, encryptSecret } from "@/lib/server/platform-secrets"

/*
 * Phone and computer notifications that arrive with the app closed. Each browser that
 * allows them is a record in pushSubscriptions. Both collections are server only.
 */

const SUBSCRIPTIONS = "pushSubscriptions"
/** The browser makers' own notification services. Nothing is ever sent anywhere else. */
const SERVICES = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/

export type PushSubscriptionData = { endpoint: string; keys: { p256dh: string; auth: string } }

/** Our signing keys, made the first time they're needed. */
async function signingKeys(db: Firestore) {
  const ref = db.collection("serverPush").doc("keys")
  const saved = await db.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data() as { publicKey: string; privateKey: string } | undefined
    if (current) return current
    const made = generateVAPIDKeys()
    const next = { publicKey: made.publicKey, privateKey: encryptSecret(made.privateKey) }
    transaction.set(ref, next)
    return next
  })
  return { publicKey: saved.publicKey, privateKey: decryptSecret(saved.privateKey) }
}

export const pushPublicKey = async (db: Firestore) => (await signingKeys(db)).publicKey

export function validSubscription(value: unknown): PushSubscriptionData | null {
  const { endpoint, keys } = (value ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
  if (typeof endpoint !== "string" || endpoint.length > 1000 || typeof keys?.p256dh !== "string" || typeof keys.auth !== "string") return null
  if (keys.p256dh.length > 200 || keys.auth.length > 100) return null
  try {
    const url = new URL(endpoint)
    if (url.protocol !== "https:" || url.port || !SERVICES.test(url.hostname)) return null
  } catch {
    return null
  }
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }
}

/** One record per browser, so signing in as someone else on it moves it to them. */
export async function saveSubscription(db: Firestore, uid: string, subscription: PushSubscriptionData) {
  const id = createHash("sha256").update(subscription.endpoint).digest("hex")
  await db.collection(SUBSCRIPTIONS).doc(id).set({ uid, subscription, updatedAt: FieldValue.serverTimestamp() })
}

/** Tells someone on every browser they allowed, if they have notifications on and it isn't their quiet hours. */
export async function notify(db: Firestore, uid: string, { companyId, ...message }: { title: string; body: string; companyId: string; chatId: string; url: string }) {
  const [person, home, found] = await Promise.all([
    db.collection("users").doc(uid).get(),
    db.collection("gaiaHomes").doc(`${uid}_${companyId}`).get(),
    db.collection(SUBSCRIPTIONS).where("uid", "==", uid).get(),
  ])
  if (person.get("gaiaNotifications.replies.inApp") !== true || found.empty) return
  // The news is in the Gaia chat all the same, with a count on it. Their clock is the one their app last had.
  if (isQuiet(person.get("gaiaNotifications.quietHours"), localTime(Date.now(), validTimeZone(home.get("timeZone"))).slice(11))) return
  const unread = Number(home.get("unreadCount")) || 0
  const badge = person.get("gaiaNotifications.countsAsNumbers") === false ? 0 : unread
  const keys = await signingKeys(db)
  await Promise.all(found.docs.map(async (item) => {
    try {
      await sendNotification(item.get("subscription") as PushSubscriptionData, JSON.stringify({ ...message, ...(unread ? { badge } : {}) }), {
        vapidDetails: { subject: "https://visualcns.com", ...keys }, TTL: 86_400, urgency: "high", timeout: 10_000,
      })
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      // The browser was reset, or notifications were turned off in it.
      if (status === 404 || status === 410) await item.ref.delete()
      else console.error("Notification not sent", status ?? error)
    }
  }))
}
