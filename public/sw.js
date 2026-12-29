// VisualCNS service worker. Bump CACHE when the offline shell changes so old
// caches are cleared on the next activation.
const CACHE = "visualcns-v4"
const OFFLINE_URL = "/offline"
const PRECACHE = [OFFLINE_URL, "/gaia/icon-180.png", "/gaia/icon-192.png", "/gaia/icon-512.png"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  // Development chunk URLs are reused by HMR; caching them serves stale UI.
  if (["localhost", "127.0.0.1", "[::1]"].includes(self.location.hostname)) return
  const { request } = event
  if (request.method !== "GET") return

  // The front-desk visitor tablet: keep the last good copy so it still opens
  // when the internet drops. Stored without ?key= so one copy serves every visit.
  const url = new URL(request.url)
  if (request.mode === "navigate" && /^\/[^/]+\/sign-in\/?$/.test(url.pathname)) {
    const cacheKey = url.origin + url.pathname
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(cacheKey, copy))
          }
          return response
        })
        .catch(() => caches.match(cacheKey).then((cached) => cached || caches.match(OFFLINE_URL))),
    )
    return
  }

  // Page navigations: try the network, fall back to the cached offline page so
  // the app opens something instead of the browser error when offline.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)))
    return
  }

  // Static same-origin assets: serve from cache first, then fill the cache.
  if (url.origin === self.location.origin && /\.(?:css|js|svg|png|jpg|jpeg|webp|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
            return response
          }),
      ),
    )
  }
})

// Sent by our server, so it arrives with the app closed.
self.addEventListener("push", (event) => {
  let news = null
  try { news = event.data?.json() } catch { /* Not one of ours. */ }
  if (!news?.title) return
  // The number on the app's icon. Zero stands for a plain dot.
  if (typeof news.badge === "number" && navigator.setAppBadge) event.waitUntil(navigator.setAppBadge(news.badge || undefined).catch(() => undefined))
  event.waitUntil(
    self.registration.showNotification(news.title, {
      body: news.body,
      // Android shows the app's own icon already, and puts this one on the right as a second.
      ...(/Android/i.test(navigator.userAgent) ? {} : { icon: "/gaia/icon-192.png" }), tag: `gaia-reply:${news.chatId}`,
      data: { kind: "gaia-chat", chatId: news.chatId, url: news.url },
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  // Open the chat it is about, in the app if it is open already.
  if (event.notification.data?.kind === "gaia-chat") {
    const { chatId, url } = event.notification.data
    const target = new URL(url || "/", self.location.origin)
    if (target.origin !== self.location.origin) return
    target.searchParams.set("gaia", chatId)
    event.waitUntil(
      self.clients.matchAll({ type: "window" }).then((clients) => {
        const page = clients.find((client) => new URL(client.url).pathname === target.pathname)
        if (!page) return self.clients.openWindow(target.href)
        page.postMessage({ kind: "open-chat", chatId })
        return page.focus()
      }),
    )
    return
  }
  // Gaia's reply: go back to the page that asked, as it is, or open it again.
  if (event.notification.data?.kind === "gaia-reply") {
    const chatUrl = new URL(event.notification.data.url || "/", self.location.origin)
    if (chatUrl.origin !== self.location.origin) return
    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
        const page = clients.find((client) => client.url === chatUrl.href)
        return page ? page.focus() : self.clients.openWindow(chatUrl.href)
      }),
    )
    return
  }
  const url = new URL(event.notification.data?.url || "/admin/email/inbox", self.location.origin)
  if (url.origin !== self.location.origin || url.pathname !== "/admin/email/inbox") return
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      const existing = clients.find((client) => new URL(client.url).origin === self.location.origin)
      if (existing) {
        try {
          const navigated = await existing.navigate(url.href)
          if (navigated) return navigated.focus()
        } catch { /* Open a new window if the existing client cannot navigate. */ }
      }
      return self.clients.openWindow(url.href)
    }),
  )
})
