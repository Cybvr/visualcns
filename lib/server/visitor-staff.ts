import type { Firestore } from "firebase-admin/firestore"

/** A company's staff (including contacts added to this company) and outstanding legacy invites. */
export async function visitorStaff(db: Firestore, agencyId: string, companyId: string) {
  const [workspacePeople, sharedPeople, invites] = await Promise.all([
    db.collection("users").where("agencyId", "==", agencyId).where("companyId", "==", companyId).get(),
    db.collection("users").where("agencyId", "==", agencyId).where("companyIds", "array-contains", companyId).get(),
    db.collection("invites").where("agencyId", "==", agencyId).where("companyId", "==", companyId).where("status", "==", "pending").get(),
  ])
  const now = Date.now()
  const people = new Map([...workspacePeople.docs, ...sharedPeople.docs].map((item) => [item.id, item]))
  const members = [...people.values()].map((item) => {
    const person = item.data()
    return { id: item.id, name: String(person.displayName || person.email || "Unnamed member"), email: String(person.email || ""), role: String(person.role || "") }
  }).filter((person) => ["client", "admin", "superadmin"].includes(person.role))
  const staff = members.filter((person) => person.role === "client")
  const pending = invites.docs
    .filter((item) => (item.data().expiresAt?.toMillis?.() ?? 0) > now)
    .map((item) => ({ id: item.id, email: String(item.data().email || "") }))
  return { members, staff, pending, seats: staff.length + pending.length }
}
