import { doc, FieldPath, updateDoc } from "firebase/firestore"

import { db } from "@/lib/firebase"

/** Whether this browser can show notifications at all. On iPhone, only the installed app can. */
export function canNotify() {
  return typeof window !== "undefined" && window.isSecureContext && "Notification" in window
}

/** Tells the person Gaia has finished, unless they are already looking at this page. */
export async function notifyGaiaReply(conversationId: string, title: string) {
  if (!canNotify() || Notification.permission !== "granted") return
  if (document.visibilityState === "visible" && document.hasFocus()) return
  const options = {
    body: title,
    // Android shows the app's own icon already, and puts this one on the right as a second.
    ...(/Android/i.test(navigator.userAgent) ? {} : { icon: "/gaia/icon-192.png" }),
    // A newer reply in the same chat replaces the older notification.
    tag: `gaia-reply:${conversationId}`,
    data: { kind: "gaia-reply", url: window.location.href },
  }
  try {
    // Phones and installed apps only show notifications through the service worker.
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (registration?.active) {
      await registration.showNotification("Gaia replied", options)
      return
    }
    const notification = new Notification("Gaia replied", options)
    notification.onclick = () => { window.focus(); notification.close() }
  } catch { /* The browser can take permission back at any time. */ }
}

type SignedIn = { uid: string; getIdToken: () => Promise<string> }

/** Signs this browser up for notifications that arrive with the app closed. */
async function subscribe(user: SignedIn) {
  const ask = async (body: unknown) => {
    const response = await fetch("/api/push", {
      method: "POST", headers: { "content-type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error("Notifications couldn't be turned on.")
    return response.json()
  }
  const registration = await navigator.serviceWorker.ready
  const { key } = await ask({ action: "key" }) as { key: string }
  const bytes = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0))
  let subscription = await registration.pushManager.getSubscription()
  const used = subscription?.options.applicationServerKey
  if (subscription && used && String(new Uint8Array(used)) !== String(bytes)) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
  await ask({ action: "add", subscription })
}

const canPush = () => "serviceWorker" in navigator && "PushManager" in window

/** For someone who has them on already. */
export async function keepNotificationsOn(user: SignedIn) {
  if (!canNotify() || Notification.permission !== "granted" || !canPush()) return
  await subscribe(user).catch(() => undefined)
}

/** Asks the browser, then signs it up. Returns what to tell the person when it didn't work, or "". */
export async function turnOnNotifications(user: SignedIn) {
  if (!canNotify() || !canPush()) return "This browser can't show notifications. On iPhone, add VisualCNS to your Home Screen first."
  if (await Notification.requestPermission() !== "granted") return "Allow notifications for this site in your browser settings, then try again."
  try {
    await subscribe(user)
    await updateDoc(doc(db, "users", user.uid), new FieldPath("gaiaNotifications", "replies", "inApp"), true)
    return ""
  } catch {
    return "Notifications couldn't be turned on. Please try again."
  }
}
