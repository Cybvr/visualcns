import {
  collection,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  arrayUnion,
  Timestamp,
  runTransaction,
  deleteField,
} from "firebase/firestore"
import { db } from "./firebase"

export type UserRole = "admin" | "client" | "superadmin"

export function userRoleLabel(role?: UserRole): string {
  if (role === "superadmin") return "Superadmin"
  if (role === "admin") return "Admin"
  return "Client"
}

export interface AppUser {
  /** Firestore document id === Firebase Auth uid */
  uid: string
  email: string
  displayName?: string
  photoURL?: string
  role?: UserRole
  /** Super admins only: where sign-in opens. "company" (default) is their own company page, "admin" the admin area. */
  landingPage?: "company" | "admin"
  company?: string
  /** The user's own dashboard URL segment, e.g. /admin/ada-obi */
  slug?: string
  /** Links a client user to their project/deliverable data. */
  companyId?: string
  /** Additional company teams this person belongs to; does not change their own workspace. */
  companyIds?: string[]
  monthlyAnalyticsCompanyIds?: string[]
  /** What they pinned in each company's menu, by company id. */
  sidebarPins?: Record<string, string[]>
  /** Whether the in-app activity feed notifications are shown. Defaults to on. */
  activityFeedEnabled?: boolean
  /** Companies whose monthly analytics report is muted in the in-app activity feed. */
  monthlyAnalyticsInAppOffCompanyIds?: string[]
  /** Gaia notification preferences: replies (off until turned on), product updates and personalized tips. */
  gaiaNotifications?: {
    replies?: { inApp?: boolean }
    updates?: { inApp?: boolean; email?: boolean }
    tips?: { inApp?: boolean; email?: boolean }
    /** New messages show as a number, or a dot when this is off. Defaults to on. */
    countsAsNumbers?: boolean
    /** No notifications between these times. Defaults to 23:00 to 08:00. */
    quietHours?: { on?: boolean; from?: string; to?: string }
  }
  phone?: string
  website?: string
  linkedIn?: string
  instagram?: string
  x?: string
  /** Set once we've seeded a client's starter tasks, so we never re-seed. */
  tasksSeeded?: boolean
  /** Set on public signup until the one-time welcome email is delivered. */
  welcomeEmailPending?: boolean
  welcomeEmailSentAt?: string
  /** What they told Gaia before signing up, until it is sent as their first message in that company. */
  gaiaStart?: { companyId: string; message: string }
  createdAt?: Timestamp
  updatedAt?: Timestamp
  // Preserve any other fields that exist on the doc so edits don't drop them
  [key: string]: unknown
}

const COLLECTION_NAME = "users"

/**
 * Words that are already dashboard sections. A user slug matching one of these
 * would sit behind the real page forever, so they're never handed out.
 */
const RESERVED_SLUGS = new Set([
  "agent",
  "overview",
  "drive",
  "email",
  "seo",
  "projects",
  "portfolio",
  "users",
  "clients",
  "companies",
  "templates",
  "invoices",
  "contracts",
  "estimates",
  "marketing",
  "manage",
  "settings",
  "account",
  "new",
])

export function slugifyUser(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
}

export async function getUserBySlug(slug: string): Promise<AppUser | null> {
  if (!slug) return null
  const snapshot = await getDocs(query(collection(db, COLLECTION_NAME), where("slug", "==", slug)))
  const first = snapshot.docs.find((item) => Boolean(item.data().role))
  if (!first) return null
  return { ...(first.data() as object), uid: first.id } as AppUser
}

/**
 * Resolve a user from a URL segment. Slugs are what the links carry; a raw uid
 * still resolves so older links, and accounts that have never signed in and so
 * have no slug yet, keep working.
 */
export async function getUserByRef(ref: string): Promise<AppUser | null> {
  if (!ref) return null
  return (await getUserBySlug(ref)) ?? (await getUser(ref))
}

/** The URL segment for a user. */
export function userRef(user: AppUser): string {
  return user.slug || user.uid
}

/**
 * Build a slug from a name or email that no other user holds. `forUid` is the
 * account claiming it, so re-saving your own slug isn't treated as a clash.
 */
export async function uniqueUserSlug(preferred: string, forUid: string): Promise<string> {
  const base = slugifyUser(preferred) || "user"
  let candidate = RESERVED_SLUGS.has(base) ? `${base}-1` : base

  for (let attempt = 2; attempt < 50; attempt += 1) {
    const taken = await getUserBySlug(candidate)
    if (!taken || taken.uid === forUid) return candidate
    candidate = `${base}-${attempt}`
  }
  // Every readable variant is spoken for, so fall back to something unique.
  return `${base}-${forUid.slice(0, 6).toLowerCase()}`
}

export async function getUsers(): Promise<AppUser[]> {
  const snapshot = await getDocs(query(collection(db, COLLECTION_NAME)))
  return snapshot.docs
    .filter((d) => Boolean(d.data().role))
    .map((d) => ({ ...(d.data() as object), uid: d.id })) as AppUser[]
}

/**
 * The account owning a workspace. Several users can share a companyId, so this
 * returns the first match, which is enough to open their record.
 */
export async function getUserByCompanyId(companyId: string): Promise<AppUser | null> {
  if (!companyId) return null
  const snapshot = await getDocs(query(collection(db, COLLECTION_NAME), where("companyId", "==", companyId)))
  const client = snapshot.docs.find((item) => item.data().role === "client")
  return client ? { ...(client.data() as object), uid: client.id } as AppUser : null
}

/** Every person who belongs to a workspace, for the company's People tab. */
export async function getUsersByCompanyId(companyId: string): Promise<AppUser[]> {
  if (!companyId) return []
  const [workspaceUsers, teamUsers] = await Promise.all([
    getDocs(query(collection(db, COLLECTION_NAME), where("companyId", "==", companyId))),
    getDocs(query(collection(db, COLLECTION_NAME), where("companyIds", "array-contains", companyId))),
  ])
  const users = new Map<string, AppUser>()
  for (const snapshot of [workspaceUsers, teamUsers]) {
    for (const item of snapshot.docs) {
      const data = item.data()
      if (!data.role) continue
      users.set(item.id, { ...data, uid: item.id } as AppUser)
    }
  }
  return [...users.values()]
}

/** Add a person to a company team without changing their own company workspace. */
export async function addUserToCompany(uid: string, companyId: string): Promise<void> {
  const id = companyId.trim()
  if (!uid || !id) return
  await updateDoc(doc(db, COLLECTION_NAME, uid), {
    companyIds: arrayUnion(id),
    updatedAt: Timestamp.now(),
  })
}

export async function getUser(uid: string): Promise<AppUser | null> {
  const snapshot = await getDoc(doc(db, COLLECTION_NAME, uid))
  if (!snapshot.exists()) return null
  return { ...(snapshot.data() as object), uid: snapshot.id } as AppUser
}

/** Create a user doc keyed by uid (uid must match the person's Firebase Auth uid). */
export async function createUser(uid: string, data: Omit<AppUser, "uid" | "createdAt" | "updatedAt">): Promise<void> {
  await setDoc(doc(db, COLLECTION_NAME, uid), {
    ...data,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  })
}

export async function updateUser(uid: string, data: Partial<Omit<AppUser, "uid" | "createdAt">>): Promise<void> {
  const safeData = { ...data }
  await updateDoc(doc(db, COLLECTION_NAME, uid), {
    ...safeData,
    updatedAt: Timestamp.now(),
  })
}

/** Takes the waiting first message for Gaia, so it is sent once however many tabs are open. */
export function claimGaiaStart(uid: string, companyId: string): Promise<string> {
  const ref = doc(db, COLLECTION_NAME, uid)
  return runTransaction(db, async (transaction) => {
    const start = (await transaction.get(ref)).data()?.gaiaStart
    if (start?.companyId !== companyId || typeof start.message !== "string") return ""
    transaction.update(ref, { gaiaStart: deleteField() })
    return start.message
  })
}

export async function deleteUser(uid: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION_NAME, uid))
}

type LoginProfile = {
  uid: string
  email: string | null
  displayName: string | null
  photoURL: string | null
}

let lastUpsert: Promise<unknown> = Promise.resolve()

/**
 * One at a time: signing up saves the profile twice at once (the sign-in listener and
 * the form), and the rules refuse the second save if it also tries to create the record.
 */
export function upsertUserOnLogin(profile: LoginProfile): Promise<AppUser | null> {
  const next = lastUpsert.catch(() => undefined).then(() => saveUserOnLogin(profile))
  lastUpsert = next
  return next
}

/**
 * Called on every sign-in. Creates the users/{uid} doc on first login and
 * refreshes the email on return visits, filling in a missing name or photo. Uses merge so
 * it NEVER overwrites `role` or any other field set elsewhere. Returns the
 * doc after the write so callers can read the current role.
 */
async function saveUserOnLogin(profile: LoginProfile): Promise<AppUser | null> {
  const ref = doc(db, COLLECTION_NAME, profile.uid)
  const existing = await getDoc(ref)
  const existingData = existing.data() || {}

  const base: Record<string, unknown> = {
    email: profile.email ?? "",
    // A name or photo the person set in Profile Settings wins; the sign-in account's only fills a gap.
    displayName: existingData.displayName || profile.displayName || "",
    photoURL: existingData.photoURL || profile.photoURL || "",
    updatedAt: Timestamp.now(),
  }
  if (!existing.exists()) {
    base.createdAt = Timestamp.now()
    base.onboardingStatus = "pending-invite"
  }
  if (existing.exists() && existingData.role === "superadmin" && !existingData.companyId) {
    base.companyId = profile.uid
  }

  // Same idea for the URL segment: new accounts get one, and older docs that
  // predate slugs are backfilled on their next login.
  if (existingData.role && !existingData.slug) {
    const preferred = profile.displayName || (profile.email ?? "").split("@")[0] || "user"
    // Self provisioning cannot query other users under the access rules.
    base.slug = `${preferred.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "user"}-${profile.uid}`
  }

  // Nothing the page depends on is being filled in, so opening the app doesn't wait for the save.
  if (existingData.role && !existing.metadata.fromCache && !base.companyId && !base.slug) {
    void setDoc(ref, base, { merge: true }).catch((error) => console.warn("Could not refresh sign-in profile metadata", error))
    return { ...existingData, ...base, uid: existing.id } as unknown as AppUser
  }

  try {
    await setDoc(ref, base, { merge: true })
  } catch (error) {
    // Returning users can open their workspace even if refreshing profile metadata fails.
    if (!existing.exists() || !existingData.role || existing.metadata.fromCache) throw error
    console.warn("Could not refresh sign-in profile metadata", error)
    return { ...existingData, uid: existing.id } as AppUser
  }

  const after = await getDoc(ref)
  return after.exists() ? ({ ...(after.data() as object), uid: after.id } as AppUser) : null
}
