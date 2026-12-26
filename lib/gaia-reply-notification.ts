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
    icon: "/gaia/icon-192.png",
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
