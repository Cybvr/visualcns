"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import {
  createUserWithEmailAndPassword,
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth"
import { auth, googleProvider } from "@/lib/firebase"
import { ensureAdminBusinessOrganization } from "@/lib/business-profile"
import { getUser, upsertUserOnLogin, type AppUser, type UserRole } from "@/lib/users"
import { getOrganization, organizationRef } from "@/lib/organizations"
import { getAgency, type Agency, type AgencyStatus } from "@/lib/agencies"
import { clearCurrentAgencyId, primeCurrentAgencyId } from "@/lib/agency-scope"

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
  agency: Agency | null
  agencyStatus: AgencyStatus | null
  /** The user being viewed, when an admin is using "View as". */
  impersonatedUser: AppUser | null
  /** Admin-only: start previewing the app as `target`. */
  viewAsUser: (target: AppUser) => void
  /** Stop previewing and return to the admin's own account. */
  stopViewingAs: () => void
  signUpWithEmail: (name: string, email: string, password: string, agencyName?: string, createWorkspace?: boolean, keepSignedIn?: boolean) => Promise<void>
  signInWithEmail: (email: string, password: string, keepSignedIn?: boolean) => Promise<void>
  signInWithGoogle: (agencyName?: string, createWorkspace?: boolean, workspaceId?: string, keepSignedIn?: boolean) => Promise<void>
  createCompany: (companyName: string, details?: { website?: string }) => Promise<{ slug: string; existing: boolean; leadEventId?: string }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** Tells the agency someone just signed in. Runs in the background; sign-in never waits on it or fails for it. */
function sendLoginAlert(user: User) {
  void user.getIdToken()
    .then((idToken) => fetch("/api/auth/login-alert", { method: "POST", headers: { Authorization: `Bearer ${idToken}` } }))
    .catch(() => undefined)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  // The signed-in user's own doc. Auth/role checks always use this.
  const [realAppUser, setRealAppUser] = useState<AppUser | null>(null)
  // The doc of the user an admin is "viewing as", if any.
  const [impersonated, setImpersonated] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [agency, setAgency] = useState<Agency | null>(null)
  const [agencyStatus, setAgencyStatus] = useState<AgencyStatus | null>(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setLoading(true)
      setUser(u)
      // Refresh (or clear) the server cookie as soon as auth resolves, so a
      // reload lands straight on the dashboard instead of flashing login.
      void syncSessionCookie(u)
      if (u) {
        try {
          const doc = await upsertUserOnLogin({
            uid: u.uid,
            email: u.email,
            displayName: u.displayName,
            photoURL: u.photoURL,
          })
          primeCurrentAgencyId(u.uid, doc?.agencyId)
          setRealAppUser(doc)
          try {
            const agencyRecord = doc?.agencyId ? await getAgency(doc.agencyId) : null
            setAgency(agencyRecord)
            setAgencyStatus(agencyRecord?.status || "trial")
          } catch {
            setAgency(null)
            setAgencyStatus("trial")
          }
          void sendWelcomeEmailIfPending(u, doc)

          // Restore a "view as" selection made before navigating here. Only
          // admins can impersonate, and never themselves.
          const viewAsUid = typeof window !== "undefined" ? sessionStorage.getItem(VIEW_AS_KEY) : null
          if ((doc?.role === "admin" || doc?.role === "superadmin") && viewAsUid && viewAsUid !== u.uid) {
            try {
              const target = await getUser(viewAsUid)
              const sameAgency = doc.role === "superadmin" || target?.agencyId === doc.agencyId
              const canViewTarget = sameAgency && (
                (target?.role === "client" && Boolean(target.companyId)) ||
                ((target?.role === "admin" || target?.role === "superadmin") && Boolean(target.agencyId))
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

          if (doc?.role === "admin" || doc?.role === "superadmin") {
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
          setRealAppUser(null)
          setImpersonated(null)
          setAgency(null)
        }
      } else {
        clearCurrentAgencyId()
        setRealAppUser(null)
        setImpersonated(null)
        setAgency(null)
        setAgencyStatus(null)
      }
      setLoading(false)
    })
    return unsubscribe
  }, [])

  async function signInWithGoogle(agencyName = "", createWorkspace = false, workspaceId = "", keepSignedIn = true) {
    await setPersistence(auth, keepSignedIn ? browserLocalPersistence : browserSessionPersistence)
    const authenticatedUser = (await signInWithPopup(auth, googleProvider)).user
    sendLoginAlert(authenticatedUser)
    if (workspaceId) {
      const idToken = await authenticatedUser.getIdToken()
      const response = await fetch("/api/auth/workspaces", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      })
      const data = await response.json() as { error?: string; status?: string }
      if (!response.ok) throw new Error(data.error || "Could not join organization")
      const doc = await upsertUserOnLogin({
        uid: authenticatedUser.uid,
        email: authenticatedUser.email,
        displayName: authenticatedUser.displayName,
        photoURL: authenticatedUser.photoURL,
      })
      setRealAppUser(doc)
      setAgencyStatus((data.status as AgencyStatus | undefined) || "trial")
      return
    }
    if (createWorkspace) {
      const doc = await upsertUserOnLogin({
        uid: authenticatedUser.uid,
        email: authenticatedUser.email,
        displayName: authenticatedUser.displayName,
        photoURL: authenticatedUser.photoURL,
        agencyName,
        createWorkspace: true,
      })
      if (doc?.role === "admin" || doc?.role === "superadmin") {
        primeCurrentAgencyId(authenticatedUser.uid, doc.agencyId)
        await ensureAdminBusinessOrganization({
          id: doc.companyId || doc.uid,
          name: doc.company || agencyName || doc.displayName || undefined,
          email: doc.email || undefined,
          logoUrl: doc.photoURL || undefined,
        })
      }
      setRealAppUser(doc)
      setAgencyStatus("trial")
    }
  }

  async function signInWithEmail(email: string, password: string, keepSignedIn = true) {
    await setPersistence(auth, keepSignedIn ? browserLocalPersistence : browserSessionPersistence)
    const credential = await signInWithEmailAndPassword(auth, email, password)
    sendLoginAlert(credential.user)
  }

  async function signUpWithEmail(name: string, email: string, password: string, agencyName = "", createWorkspace = false, keepSignedIn = true) {
    await setPersistence(auth, keepSignedIn ? browserLocalPersistence : browserSessionPersistence)
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    const displayName = name.trim()

    if (displayName) {
      await updateProfile(credential.user, { displayName })
    }

    const doc = await upsertUserOnLogin({
      uid: credential.user.uid,
      email: credential.user.email,
      displayName,
      photoURL: credential.user.photoURL,
      agencyName: createWorkspace ? agencyName : undefined,
      createWorkspace,
    })
    if (createWorkspace && (doc?.role === "admin" || doc?.role === "superadmin")) {
      primeCurrentAgencyId(credential.user.uid, doc.agencyId)
      await ensureAdminBusinessOrganization({
        id: doc.companyId || doc.uid,
        name: doc.company || agencyName || displayName || undefined,
        email: doc.email || undefined,
        logoUrl: doc.photoURL || undefined,
      })
    }
    setRealAppUser(doc)
    if (createWorkspace) setAgencyStatus("trial")
  }

  async function createCompany(companyName: string, details?: { website?: string }) {
    const current = auth.currentUser
    if (!current) throw new Error("Please sign in again.")
    const response = await fetch("/api/signup", {
      method: "POST",
      headers: { Authorization: `Bearer ${await current.getIdToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ companyName, ...details }),
    })
    const data = (await response.json().catch(() => ({}))) as { slug?: string; existing?: boolean; leadEventId?: string; error?: string }
    if (!response.ok || !data.slug) throw new Error(data.error || "We couldn't set up your company. Try again.")
    return { slug: data.slug, existing: data.existing === true, leadEventId: data.leadEventId }
  }

  async function signOut() {
    sessionStorage.removeItem(VIEW_AS_KEY)
    setImpersonated(null)
    await firebaseSignOut(auth)
    // Drop the server cookie before leaving, so middleware doesn't treat the
    // next visit as signed in.
    await syncSessionCookie(null)
    // Signing out leaves whatever page is open behind: land on the site's home instead,
    // so a company page (or the dashboard) is never left showing after the session ends.
    router.replace("/")
  }

  const role = realAppUser?.role ?? null
  const isAdmin = role === "admin" || role === "superadmin"
  const isViewingAs = isAdmin && impersonated !== null
  const isImpersonating = isViewingAs && impersonated?.role === "client"

  function viewAsUser(target: AppUser) {
    const canViewClient = target.role === "client" && Boolean(target.companyId)
    const canViewAdmin = (target.role === "admin" || target.role === "superadmin") && Boolean(target.agencyId)
    if (!isAdmin || (!canViewClient && !canViewAdmin) || (role !== "superadmin" && target.agencyId !== realAppUser?.agencyId)) return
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
        agency,
        agencyStatus,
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
