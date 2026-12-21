"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import {
  createUserWithEmailAndPassword,
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth"
import { clearIndexedDbPersistence, doc, getDocFromCache, onSnapshot, terminate } from "firebase/firestore"
import { auth, db, googleProvider } from "@/lib/firebase"
import { ensureAdminBusinessOrganization } from "@/lib/business-profile"
import { getUser, upsertUserOnLogin, type AppUser, type UserRole } from "@/lib/users"
import { getOrganization, organizationRef } from "@/lib/organizations"

/** sessionStorage key holding the uid an admin is currently "viewing as". */
const VIEW_AS_KEY = "viewAsUid"

/**
 * Keep the server's session cookie in step with Firebase auth. The cookie lets
 * middleware know a visitor is signed in before any private page renders, so the
 * login screen never flashes on load. Failures here never block the user.
 */
async function syncSessionCookie(firebaseUser: User | null) {
  try {
    if (firebaseUser) {
      const idToken = await firebaseUser.getIdToken()
      await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      })
    } else {
      await fetch("/api/auth/session", { method: "DELETE" })
    }
  } catch (error) {
    console.warn("Could not sync session cookie", error)
  }
}

async function sendWelcomeEmailIfPending(firebaseUser: User, appUser: AppUser | null) {
  if (!appUser?.welcomeEmailPending || appUser.welcomeEmailSentAt || appUser.role !== "client" || !appUser.email) return
  try {
    const idToken = await firebaseUser.getIdToken()
    const organization = appUser.companyId ? await getOrganization(appUser.companyId).catch(() => null) : null
    const companyRef = organization ? organizationRef(organization) : (appUser.companyId || appUser.uid)
    await fetch("/api/email/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        welcome: true,
        templateId: "welcome-client-portal",
        to: appUser.email,
        cta: { text: "Open your company page", url: `/dashboard/${encodeURIComponent(companyRef)}` },
      }),
    })
  } catch (error) {
    // Welcome delivery should never prevent the user from entering the portal.
    console.warn("Welcome email could not be sent", error)
  }
}

type AuthContextValue = {
  user: User | null
  /**
   * The Firestore user doc data consumers should read (tasks/projects are
   * scoped by `appUser.companyId`). When an admin is viewing as a client this is
   * the *target* client's doc; otherwise it's the signed-in user's own doc.
   */
  appUser: AppUser | null
  /** Role from the signed-in user's own doc — unaffected by "view as". */
  role: UserRole | null
  loading: boolean
  isAdmin: boolean
  /** True when an admin is viewing the app as another user. */
  isViewingAs: boolean
  /** True when an admin is viewing the client portal as another user. */
  isImpersonating: boolean
  /** The user being viewed, when an admin is using "View as". */
  impersonatedUser: AppUser | null
  /** Admin-only: start previewing the app as `target`. */
  viewAsUser: (target: AppUser) => void
  /** Stop previewing and return to the admin's own account. */
  stopViewingAs: () => void
  signUpWithEmail: (name: string, email: string, password: string, keepSignedIn?: boolean) => Promise<void>
  signInWithEmail: (email: string, password: string, keepSignedIn?: boolean) => Promise<void>
  signInWithGoogle: (keepSignedIn?: boolean) => Promise<void>
  createCompany: (companyName: string, details?: { website?: string; additionalCompany?: boolean }) => Promise<{ slug: string; existing: boolean; leadEventId?: string }>
  /** Signs out and opens `to` (the site's home by default) with a fresh start. */
  signOut: (to?: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** The user's own record as saved on this device from an earlier visit, if any. */
async function savedUser(uid: string): Promise<AppUser | null> {
  try {
    const snapshot = await getDocFromCache(doc(db, "users", uid))
    return snapshot.exists() ? { ...snapshot.data(), uid } as AppUser : null
  } catch {
    return null
  }
}

/** Tells VisualCNS someone just signed in. Runs in the background; sign-in never waits on it or fails for it. */
function sendLoginAlert(user: User) {
  void user.getIdToken()
    .then((idToken) => fetch("/api/auth/login-alert", { method: "POST", headers: { Authorization: `Bearer ${idToken}` } }))
    .catch(() => undefined)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  // The signed-in user's own doc. Auth/role checks always use this.
  const [realAppUser, setRealAppUser] = useState<AppUser | null>(null)
  // The doc of the user an admin is "viewing as", if any.
  const [impersonated, setImpersonated] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let run = 0
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      const current = ++run
      const stillCurrent = () => current === run
      setLoading(true)
      setUser(u)
      // Refresh (or clear) the server cookie as soon as auth resolves, so a
      // reload lands straight on the dashboard instead of flashing login.
      void syncSessionCookie(u)
      if (!u) {
        setRealAppUser(null)
        setImpersonated(null)
        setLoading(false)
        return
      }

      // Like most apps: when this device already has the user's record, show the
      // page from it at once and do the sign-in bookkeeping in the background.
      // "View as" still waits, so an admin never sees their own data first.
      const viewAsUid = typeof window !== "undefined" ? sessionStorage.getItem(VIEW_AS_KEY) : null
      const saved = await savedUser(u.uid)
      if (!stillCurrent()) return
      const showSaved = Boolean(saved?.role) && !(saved?.role === "superadmin" && viewAsUid && viewAsUid !== u.uid)
      if (showSaved) {
        setRealAppUser(saved)
        setImpersonated(null)
        setLoading(false)
      }

      try {
        const doc = await upsertUserOnLogin({
          uid: u.uid,
          email: u.email,
          displayName: u.displayName,
          photoURL: u.photoURL,
        })
        if (!stillCurrent()) return
        setRealAppUser(doc)
        void sendWelcomeEmailIfPending(u, doc)

        // Restore a "view as" selection made before navigating here. Only
        // admins can impersonate, and never themselves.
        if ((doc?.role === "superadmin") && viewAsUid && viewAsUid !== u.uid) {
          try {
            const target = await getUser(viewAsUid)
            if (!stillCurrent()) return
            const canViewTarget = (
              ((target?.role === "client" || target?.role === "admin") && Boolean(target.companyId)) ||
              target?.role === "superadmin"
            )
            if (canViewTarget) setImpersonated(target)
            else {
              sessionStorage.removeItem(VIEW_AS_KEY)
              setImpersonated(null)
            }
          } catch {
            sessionStorage.removeItem(VIEW_AS_KEY)
            setImpersonated(null)
          }
        } else {
          setImpersonated(null)
        }

        if (doc?.role === "superadmin") {
          void ensureAdminBusinessOrganization({
            id: doc.companyId || doc.uid,
            name: doc.company || doc.displayName || undefined,
            email: doc.email || undefined,
            logoUrl: doc.photoURL || undefined,
          }).catch((organizationError) => {
            console.error("Error provisioning admin organization:", organizationError)
          })
        }
      } catch (error) {
        console.error("Error provisioning user:", error)
        // A saved record keeps the page usable; the live listener corrects it once the server answers.
        if (!stillCurrent()) return
        if (!showSaved) {
          setRealAppUser(null)
          setImpersonated(null)
        }
      }
      if (stillCurrent()) setLoading(false)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    if (loading || !user) return
    return onSnapshot(doc(db, "users", user.uid), (snapshot) => {
      if (auth.currentUser?.uid !== user.uid || snapshot.metadata.fromCache) return
      setRealAppUser(snapshot.exists() ? { ...snapshot.data(), uid: user.uid } as AppUser : null)
    }, () => {
      if (auth.currentUser?.uid === user.uid) setRealAppUser(null)
    })
  }, [user, loading])

  async function signInWithGoogle(keepSignedIn = true) {
    await setPersistence(auth, keepSignedIn ? browserLocalPersistence : browserSessionPersistence)
    const authenticatedUser = (await signInWithPopup(auth, googleProvider)).user
    sendLoginAlert(authenticatedUser)
  }

  async function signInWithEmail(email: string, password: string, keepSignedIn = true) {
    await setPersistence(auth, keepSignedIn ? browserLocalPersistence : browserSessionPersistence)
    const credential = await signInWithEmailAndPassword(auth, email, password)
    sendLoginAlert(credential.user)
  }

  async function signUpWithEmail(name: string, email: string, password: string, keepSignedIn = true) {
    await setPersistence(auth, keepSignedIn ? browserLocalPersistence : browserSessionPersistence)
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    // Best effort: a failed send shouldn't block sign-up; Settings > Security can resend.
    void sendEmailVerification(credential.user).catch(() => {})
    const displayName = name.trim()

    if (displayName) {
      await updateProfile(credential.user, { displayName })
    }

    const doc = await upsertUserOnLogin({
      uid: credential.user.uid,
      email: credential.user.email,
      displayName,
      photoURL: credential.user.photoURL,
    })
    setRealAppUser(doc)
  }

  async function createCompany(companyName: string, details?: { website?: string; additionalCompany?: boolean }) {
    const current = auth.currentUser
    if (!current) throw new Error("Please sign in again.")
    const response = await fetch("/api/signup", {
      method: "POST",
      headers: { Authorization: `Bearer ${await current.getIdToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ companyName, ...details }),
    })
    const data = (await response.json().catch(() => ({}))) as { slug?: string; existing?: boolean; leadEventId?: string; error?: string }
    if (!response.ok || !data.slug) throw new Error(data.error || "We couldn't set up your company. Try again.")
    if (details?.additionalCompany) setRealAppUser(await getUser(current.uid))
    return { slug: data.slug, existing: data.existing === true, leadEventId: data.leadEventId }
  }

  async function signOut(to = "/") {
    sessionStorage.removeItem(VIEW_AS_KEY)
    setImpersonated(null)
    await firebaseSignOut(auth)
    // Drop the server cookie before leaving, so middleware doesn't treat the
    // next visit as signed in.
    await syncSessionCookie(null)
    // Remove the data saved on this device, so the next person can't see it.
    // This can fail while other tabs of the app are open; it is cleared on a later sign-out.
    try {
      await terminate(db)
      await clearIndexedDbPersistence(db)
    } catch (error) {
      console.warn("Could not clear saved data", error)
    }
    // Land on the site's home with a fresh start, so a company page (or the
    // dashboard) is never left showing after the session ends.
    window.location.replace(to)
  }

  const role = realAppUser?.role ?? null
  const isAdmin = role === "superadmin"
  const isViewingAs = isAdmin && impersonated !== null
  const isImpersonating = isViewingAs && impersonated?.role !== "superadmin"

  function viewAsUser(target: AppUser) {
    const canViewClient = (target.role === "client" || target.role === "admin") && Boolean(target.companyId)
    const canViewAdmin = target.role === "superadmin"
    if (!isAdmin || (!canViewClient && !canViewAdmin)) return
    sessionStorage.setItem(VIEW_AS_KEY, target.uid)
    setImpersonated(target)
  }

  function stopViewingAs() {
    sessionStorage.removeItem(VIEW_AS_KEY)
    setImpersonated(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        appUser: isViewingAs ? impersonated : realAppUser,
        role,
        loading,
        isAdmin,
        isViewingAs,
        isImpersonating,
        impersonatedUser: isViewingAs ? impersonated : null,
        viewAsUser,
        stopViewingAs,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        createCompany,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider")
  return ctx
}

/** Share controls can also appear on public pages without an auth provider. */
export function useOptionalAuth() {
  return useContext(AuthContext)
}
