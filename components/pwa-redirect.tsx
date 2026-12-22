"use client"

import { useEffect, useState, type ReactNode } from "react"
import { onAuthStateChanged, type User } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"

import { clearDevice, readDevice, saveDevice, START_PAGE } from "@/lib/device-cache"
import { auth, db } from "@/lib/firebase"
import { getOwnerOrganization, organizationRef } from "@/lib/organizations"

/**
 * Mint the server session cookie before leaving for a private route.
 *
 * The home page isn't wrapped in AuthProvider, so the cookie middleware checks
 * may be missing or stale here. If we navigate without it, middleware bounces
 * us to /login first — the login flash. Awaiting this guarantees the server
 * sees us as signed in, so it serves the dashboard straight away. A failure
 * here must never trap the user on the home page, so we navigate regardless.
 */
async function ensureSessionCookie(user: User) {
  try {
    const idToken = await user.getIdToken()
    await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    })
  } catch {
    // Ignore: better to attempt the redirect than to strand the user.
  }
}

/**
 * Keep the public home page for signed-out visitors, but send signed-in users
 * straight to the app. Installed PWAs keep the existing signed-out login flow.
 */
export function PwaRedirect({ children, to = "/login" }: { children: ReactNode; to?: string }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined") return
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      // iOS Safari exposes this instead of the display-mode media query.
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true

    // Opened here before: go straight there. That page checks the sign-in itself.
    const startPage = readDevice<string>(START_PAGE)
    if (typeof startPage === "string" && /^\/(dashboard|admin)(\/|$)/.test(startPage)) {
      window.location.replace(startPage)
      return
    }

    const open = (path: string) => {
      saveDevice(START_PAGE, path)
      window.location.replace(path)
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        getDoc(doc(db, "users", user.uid))
          .then(async (snap) => {
            const data = snap.data()
            // Make sure middleware already sees us as signed in, so it serves
            // the destination instead of bouncing through /login.
            await ensureSessionCookie(user)
            // Super admins whose chosen start page is their company dashboard go
            // straight there — no detour through the sign-in page.
            if (data?.role === "superadmin" && data?.landingPage !== "admin") {
              try {
                const organization = await getOwnerOrganization()
                open(organization ? `/dashboard/${encodeURIComponent(organizationRef(organization))}` : "/admin")
              } catch {
                window.location.replace("/admin")
              }
              return
            }
            open(data?.role === "superadmin" ? "/admin" : "/dashboard")
          })
          .catch(async () => {
            if (auth.currentUser) await ensureSessionCookie(auth.currentUser)
            window.location.replace("/admin")
          })
      }
      else if (clearDevice(), standalone) window.location.replace(to)
      else setReady(true)
    })

    return unsubscribe
  }, [to])

  if (!ready) {
    return <div className="min-h-svh bg-background [@media(display-mode:standalone)]:bg-white [@media(display-mode:standalone)]:bg-[url(/gaia/icon-192.png)] bg-center bg-no-repeat bg-size-[128px]" role="status" aria-label="Opening app" />
  }
  return children
}
